"""Fit VIII.29 from pinned sources, lock calibration and evaluate reserved groups."""
import argparse,collections,hashlib,json,tempfile
from pathlib import Path
import numpy as np
from grounding_data import require
from contextual_data import norm
from multilingual_semantic_data import DIR,manifest,load,download,describe
from multilingual_semantic_model import (LANGS,LEX_DIM,DIM,RT_SEEDS,fit_semantic,fit_qa,translation_queries,translation_scores,qa_scores,predict,sem_shapes)
from natural_evidence_data import prior_records,candidate_groups
from natural_evidence_model import top_score
from alignment_model import save_head,load_head
from contrast_model import mlp_shapes
from scope_model import safe_save,safe_load
from scope_study import calibrate,report_metrics

TV=('lexical','latent','aligned')
QV=('question-only','joint-lexical','joint-semantic','learned-lexical','learned-semantic','contrastive','ensemble')
def dump(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2,allow_nan=False)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def prior():
    parts=prior_records()
    return {k:candidate_groups(v,k) for k,v in parts.items()}
def partition(rows,mode):return [r for r in rows if r['split']==mode]
def compare_sources(old,qasc):
    # Independent prior QA vs new QASC, not merely group naming.
    old_q={(r['language'],norm(r['question'])) for r in old};old_p={(r['language'],norm(r['passage'])) for r in old}
    require(not any((r['language'],norm(r['question'])) in old_q or (r['language'],norm(r['passage'])) in old_p for r in qasc),'Exact prior/new QA overlap')
def ranked(rows,values):
    if np.ndim(values)==2:values=np.concatenate(values)
    require(len(values)==sum(len(r['options']) for r in rows) and np.isfinite(values).all(),'Predictions inventory')
    rr=[];conf=[];eligible=[];i=0
    for r in rows:
        n=len(r['options']);p=values[i:i+n];top,s,margin=top_score(p);g=r['gold'];i+=n
        rank=int(np.where(np.argsort(-p,kind='stable')==g)[0][0])+1 if g>=0 else None
        rr.append(dict(id=r['id'],group=r['group'],split=r['split'],language=r['language'],source=r['source'],kind=r.get('kind',r.get('official','qasc')),targetLanguage=r.get('targetLanguage','none'),gold=g,choice=top,rank=rank,label=int(top==g),margin=margin,choices=n))
        conf.append(s);eligible.append(margin>0)
    return rr,np.asarray(conf),np.asarray(eligible,bool)
def locks(rows,ss):
    require(rows and all(r["split"]=="calibration" for r in rows),"Calibration split only")
    out={}
    for v,p in ss.items():
        rr,conf,elig=ranked(rows,p);out[v]=calibrate(rr,conf,elig,'label')
    return out
def ranking(rr):
    a=[r for r in rr if r['gold']>=0];n=len(a);c=sum(r['label'] for r in a)
    return dict(answerable=n,correct=c,forcedAccuracy=c/n if n else None,mrr=sum(1/r['rank'] for r in a)/n if n else None,top3=sum(r['rank']<=3 for r in a)/n if n else None,randomExpectation=sum(1/r['choices'] for r in a)/n if n else None,ties=sum(r['margin']==0 for r in a))
def evaluate(rows,ss,locks,part,ev=None):
    out={};pred={}
    for v,p in ss.items():
        rr,conf,elig=ranked(rows,p);pol=locks[v]
        met=report_metrics(rr,conf,elig,'label',pol,['language','kind','targetLanguage'])
        met['ranking']=ranking(rr)
        for k in ('language','kind','targetLanguage'):
            for z in met['by'+k.capitalize()]:met['by'+k.capitalize()][z]['ranking']=ranking([r for r in rr if r[k]==z])
        pr=[]
        for j,(r,s,e) in enumerate(zip(rr,conf,elig)):
            span=ev[j][r['choice']] if ev is not None else None
            if span:require(0<=span['start']<span['end']<=len(rows[j]['passage']),'Evidence bounds')
            pr.append(dict(**r,score=float(s),eligible=bool(e),strict=bool(e and s>=pol['strict']),diagnostic=bool(e and s>=pol['diagnostic']),evidenceSpan=span))
        out[v]=met;pred[v]=pr
        print('XSUS_MULTILINGUAL_RESULT',json.dumps(dict(split=part,variant=v,ranking=met['ranking'],strict={k:met['strict'][k] for k in ('correctAccepted','wrongAccepted','accepted')},languages={k:z['ranking'] for k,z in met['byLanguage'].items()})),flush=True)
    return out,pred
def save(d,m,h,pol,tr,inv):
    meta=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,languages=list(LANGS),sem=safe_save(d/'encoder.npz',m),heads={k:save_head(d,k,h[k]) for k in ('lexical','semantic')},training=tr,inventory=inv,policies=pol,provenanceSha256=sha(DIR/'provenance.json'))
    for seed,mm in zip(RT_SEEDS,h['mlps']):meta['heads'][str(seed)]=safe_save(d/(str(seed)+'.npz'),mm)
    dump(d/'checkpoint.json',meta);return meta
def open_model(d):
    meta=json.loads((d/'checkpoint.json').read_text())
    require(meta['schema']==1 and meta['experimental'] is True and meta['productionReady'] is False and meta['sourceTruthVerified'] is False and meta['languages']==list(LANGS) and meta['provenanceSha256']==sha(DIR/'provenance.json'),'Experimental checkpoint')
    m=safe_load(d/'encoder.npz',meta['sem'],sem_shapes())
    h=meta['heads'];z=dict(lexical=load_head(d,'lexical',h['lexical'],LEX_DIM),semantic=load_head(d,'semantic',h['semantic'],DIM),mlps=[safe_load(d/(str(s)+'.npz'),h[str(s)],mlp_shapes(DIM)) for s in RT_SEEDS])
    require(all(np.all(mm['scale']>=.019) for mm in z['mlps']),'Head scale')
    pol=meta['policies'];require(set(pol)=={'translation','qa'} and set(pol['translation'])==set(TV) and set(pol['qa'])==set(QV),'Policies')
    require(all(type(l[k]) in (int,float) and 0<=l[k]<=1.01 for part in pol.values() for l in part.values() for k in ('strict','diagnostic')),'Policy bounds')
    return m,z,pol
def main():
    a=argparse.ArgumentParser();a.add_argument('--output',type=Path,required=True);a.add_argument('--root',type=Path);a.add_argument('--download',action='store_true');args=a.parse_args();require(bool(args.root)^args.download,'Select source')
    d=args.output;d.mkdir(parents=True,exist_ok=False)
    if args.download:
        with tempfile.TemporaryDirectory() as t:root=Path(t);download(root,manifest());data=load(root)
    else:data=load(args.root)
    old=prior();tt=data['translation'];qs=data['qasc'];compare_sources([x for rs in old.values() for x in rs],qs)
    train=partition(qs,'train')+old['train'];cal=partition(qs,'calibration')+old['calibration'];links=partition(tt,'train')
    inv=dict(newSources={k:describe(v) for k,v in data.items()},prior={k:len(v) for k,v in old.items()},qaTrain=dict(questions=len(train),newQasc=len(partition(qs,'train')),prior=len(old['train']),languages=dict(collections.Counter(r['language'] for r in train))),qaCalibration=len(cal))
    print('XSUS_MULTILINGUAL_INVENTORY',json.dumps(inv),flush=True)
    m,st=fit_semantic(links,train);print('XSUS_MULTILINGUAL_ENCODER',json.dumps(st),flush=True)
    h,qt=fit_qa(m,train);print('XSUS_MULTILINGUAL_FIT',json.dumps({k:v for k,v in qt.items() if k!='traces'}),flush=True)
    tc=translation_queries(partition(tt,'calibration'),'calibration');tp=translation_scores(m,tc)
    cp,ce=qa_scores(m,h,cal);pol=dict(translation=locks(tc,tp),qa=locks(cal,cp))
    dump(d/'locked-policies.json',pol);print('XSUS_MULTILINGUAL_LOCK',json.dumps({k:{v:{i:l[i] for i in ('strict','diagnostic')} for v,l in z.items()} for k,z in pol.items()}),flush=True)
    meta=save(d,m,h,pol,dict(semantic=st,qa=qt),inv);m,h,pol=open_model(d)
    zz,_=qa_scores(m,h,cal[:5]);n=sum(len(x['options']) for x in cal[:5]);require(all(np.allclose(p,cp[v][:n],atol=2e-6) for v,p in zz.items()),'Reload parity')
    report=dict(checkpoint=meta,results={},diagnostics={},notes='QASC evidence facts supplied by source annotations; distractors and answer labels from QASC, prior choices weak constructed. Tatoeba positive translation links from OPUS; retrieval distractors constructed from other groups, not independently verified negatives. Selected subsets not official benchmark scores. No Belebele usage. Albanian QA supervision prior authored roles only; Tatoeba is translation alignment, not QA. No production authorization.')
    pr={}
    def part(k,r,s,p,e=None):report['results'][k],pr[k]=evaluate(r,s,p,k,e)
    part('translation-calibration',tc,tp,pol['translation'])
    test=translation_queries(partition(tt,'challenge'),'challenge');ts=translation_scores(m,test);part('translation-challenge',test,ts,pol['translation'])
    part('qa-calibration',cal,cp,pol['qa'],ce)
    for k,r in [('qasc-reserved-train',[r for r in qs if r['split']=='challenge' and r['official']=='train']),('qasc-official-validation',[r for r in qs if r['official']=='validation']),('prior-regression',old['challenge'])]:
        ss,ev=qa_scores(m,h,r);part(k,r,ss,pol['qa'],ev)
    # Gold fact passages shuffled after the lock; diagnostic only, labels
    # refer to original question, not newly verified impossible answers.
    r=[r for r in qs if r['official']=='validation'];sh=[]
    for i,x in enumerate(r):
        j=1
        while r[(i+j)%len(r)]['group']==x['group']:j+=1;require(j<len(r),'Distinct fact group')
        sh.append({**x,'passage':r[(i+j)%len(r)]['passage']})
    p,e=qa_scores(m,h,sh);part('qasc-shuffled-evidence',sh,p,pol['qa'],e)
    require(all(x['decision']=='abstain' and x['score'] is None for x in [predict(m,h,pol['qa']['ensemble'],v['question'],'',v['options'],v['language']) for v in r]),'Missing evidence guard')
    report['diagnostics']=dict(checkpointParity=True,crossSourceExactQuestionOrPassageOverlap=False,blankPassageAbstentions=len(r),shuffledChoiceChanges=sum(a['choice']!=b['choice'] for a,b in zip(pr['qasc-official-validation']['ensemble'],pr['qasc-shuffled-evidence']['ensemble'])))
    # Offset/indices only; no source text in checkpoint prediction files.
    dump(d/'summary.json',report);dump(d/'predictions.json',pr)
    print('XSUS_MULTILINGUAL_STUDY_COMPLETE',flush=True)
if __name__=='__main__':main()
