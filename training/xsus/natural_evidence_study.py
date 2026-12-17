"""Cross-fit on old training groups; calibrate, freeze and then test on Belebele."""
import argparse,collections,hashlib,json,tempfile
from pathlib import Path
import numpy as np
from grounding_data import require
from contextual_data import stable
from natural_evidence_data import prior_records,candidate_groups,benchmark,download,describe,no_exact_overlap,DIR,LANGS
from natural_evidence_model import DIM,fit_heads,batch,scores,top_score,predict
from alignment_model import SENT_DIM,train_ranker,save_head,load_head
from contrast_model import mlp_shapes
from scope_model import safe_save,safe_load
from scope_study import calibrate,report_metrics

VARIANTS=('question-only','document-lexical','local-lexical','ranker-joint','linear','contrastive','ensemble')
SEEDS=(828,1828)
def dump(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2,allow_nan=False)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def folds(records):
    require(records and all(r['split']=='train' for r in records),'Training folds only')
    fs=[[] for _ in range(3)]
    for l in LANGS:
        gs=collections.defaultdict(list)
        for p in records:
            if p['language']==l:gs[p['group']].append(p)
        weights=[0]*3
        for g,rs in sorted(gs.items(),key=lambda z:(-sum(len(p['qas']) for p in z[1]),stable(z[0]))):
            i=min(range(3),key=lambda j:(weights[j],j));fs[i].extend(rs);weights[i]+=sum(len(p['qas']) for p in rs)
    require(all(fs) and sum(map(len,fs))==len(records),'Fold inventory')
    require(all(not ({r['group'] for r in a}&{r['group'] for r in b}) for i,a in enumerate(fs) for b in fs[i+1:]),'Fold group separation')
    return fs
def fit(records,rows):
    fs=folds(records);xx=[];rr=[];info=[]
    for i,held in enumerate(fs):
        other=[p for j,f in enumerate(fs) if i!=j for p in f];hg={p['group'] for p in held};og={p['group'] for p in other}
        ranker,tr=train_ranker(other);r=[x for x in rows if x['group'] in hg];x,_,_=batch(r,ranker)
        xx.append(x);rr.extend(r);info.append(dict(heldGroups=sorted(hg),fitGroups=sorted(og),questions=len(r),sentence=tr))
        print('XSUS_NATURAL_FOLD',i,len(r),tr,flush=True)
    require(len(rr)==len(rows) and len({r['id'] for r in rr})==len(rows),'Complete train crossfit')
    m,tr=fit_heads(np.concatenate(xx),rr);m['ranker'],local=train_ranker(records)
    return m,dict(**tr,folds=info,sentence=local)
def ranked(rows,p):
    require(len(p)==4*len(rows) and np.isfinite(p).all(),'Score inventory')
    rr=[];conf=[];eligible=[]
    for j,r in enumerate(rows):
        v=p[j*4:j*4+4];top,s,margin=top_score(v);g=r['gold']
        rank=int(np.where(np.argsort(-v,kind='stable')==g)[0][0])+1 if g>=0 else None
        rr.append(dict(id=r['id'],group=r['group'],parallel=r['parallel'],language=r['language'],source=r['source'],kind=r['kind'],split=r['split'],gold=g,choice=top,rank=rank,label=int(top==g),margin=margin))
        conf.append(s);eligible.append(margin>0)
    return rr,np.asarray(conf),np.asarray(eligible,bool)
def save(d,m,tr,locks,inventory):
    idf,h=m['ranker'];dump(d/'idf.json',idf)
    heads={k:save_head(d,k,v) for k,v in [('sentence',h),('linear',m['linear'])]}
    for s,z in zip(SEEDS,m['mlps']):heads[str(s)]=safe_save(d/(str(s)+'.npz'),z)
    meta=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,trainedLanguages=list(LANGS),idf=dict(file='idf.json',terms=len(idf),sha256=sha(d/'idf.json')),heads=heads,training=tr,policies=locks,inventory=inventory)
    dump(d/'checkpoint.json',meta)
    return meta
def open_model(d):
    m=json.loads((d/'checkpoint.json').read_text())
    require(m['schema']==1 and m['experimental'] is True and m['productionReady'] is False and m['sourceTruthVerified'] is False and m['trainedLanguages']==list(LANGS),'Experimental checkpoint')
    f=d/'idf.json';require(m['idf']['file']=='idf.json' and f.stat().st_size<2_000_000 and sha(f)==m['idf']['sha256'],'IDF integrity')
    idf=json.loads(f.read_text());require(len(idf)==m['idf']['terms'] and 0<len(idf)<=100000 and all(isinstance(k,str) and 0<len(k)<2001 and type(v) in (float,int) and np.isfinite(v) and 1<=v<=30 for k,v in idf.items()),'IDF values')
    h=m['heads'];z=dict(ranker=(idf,load_head(d,'sentence',h['sentence'],SENT_DIM)),linear=load_head(d,'linear',h['linear'],DIM),mlps=[safe_load(d/(str(s)+'.npz'),h[str(s)],mlp_shapes(DIM)) for s in SEEDS])
    require(all(np.all(x['scale']>=.019) for x in z['mlps']),'MLP scale')
    locks=m['policies'];require(set(locks)==set(VARIANTS) and all(type(v[k]) in (float,int) and 0<=v[k]<=1.01 for v in locks.values() for k in ('strict','diagnostic')),'Policy bounds')
    return z,locks
def ranking(rr):
    a=[r for r in rr if r['gold']>=0];n=len(a);correct=sum(r['label'] for r in a)
    return dict(answerable=n,correct=correct,forcedAccuracy=correct/n if n else None,mrr=sum(1/r['rank'] for r in a)/n if n else None,ties=sum(r['margin']==0 for r in a))
def parallel(rr):
    gs=collections.defaultdict(list)
    for r in rr:
        if r['parallel'] is not None:gs[r['parallel']].append(r)
    if not gs:return None
    require(all({x['language'] for x in v}==set(LANGS) and len(v)==3 for v in gs.values()),'Parallel inventory')
    return dict(questions=len(gs),sameChoice=sum(len({r['choice'] for r in v})==1 for v in gs.values()),allCorrect=sum(all(r['label'] for r in v) for v in gs.values()))
def evaluate(rows,ss,ev,locks,mode):
    result={};pred={}
    for v,p in ss.items():
        rr,conf,eligible=ranked(rows,p);lock=locks[v]
        met=report_metrics(rr,conf,eligible,'label',lock,['language'])
        met['ranking']=ranking(rr);met['parallel']=parallel(rr)
        for l in met['byLanguage']:met['byLanguage'][l]['ranking']=ranking([r for r in rr if r['language']==l])
        records=[];local=[0,0,0,0]
        for j,(r,a,s,e) in enumerate(zip(rows,rr,conf,eligible)):
            h=ev[j][a['choice']];start,end=h['start'],h['end']
            require(r['passage'][start:end]==h['text'] and 0<=start<end<=len(r['passage']),'Evidence offset contract')
            strict=bool(e and s>=lock['strict'])
            if r['source'] in ('squad','piaf') and r['gold']>=0:
                hit=any(start<=z['start'] and z['start']+len(z['text'])<=end for z in r['goldSpans']);local[0]+=1;local[1]+=hit;local[2]+=a['label'];local[3]+=hit and a['label']
            records.append(dict(**a,score=float(s),eligible=bool(e),strict=strict,evidence=dict(start=start,end=end,localScore=h['localScore']) if v in ('linear','contrastive','ensemble','ranker-joint') else None))
        met['modelWindowGoldSpanContainment']=dict(answerable=local[0],contains=local[1],correctOption=local[2],correctOptionAndContains=local[3]) if local[0] and v in ('linear','contrastive','ensemble','ranker-joint') else None
        result[v]=met;pred[v]=records
        print('XSUS_NATURAL_RESULT',json.dumps(dict(split=mode,variant=v,ranking=met['ranking'],strict=met['strict'],parallel=met['parallel'])),flush=True)
    return result,pred
def shuffled(rows):
    by=collections.defaultdict(list)
    for r in rows:by[r['language']].append(r)
    out={}
    for rs in by.values():
        rs=sorted(rs,key=lambda r:r['id'])
        for i,r in enumerate(rs):
            j=1
            while rs[(i+j)%len(rs)]['group']==r['group']:j+=1;require(j<len(rs),'Distinct shuffle groups')
            p=rs[(i+j)%len(rs)];out[r['id']]={**r,'passage':p['passage']}
    return [out[r['id']] for r in rows]
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=Path,required=True);a.add_argument('--benchmark-root',type=Path);a.add_argument('--download',action='store_true');args=a.parse_args();require(bool(args.benchmark_root)^args.download,'Explicit benchmark source')
    d=args.output;d.mkdir(parents=True,exist_ok=False);prior=prior_records()
    rows={k:candidate_groups(v,k) for k,v in prior.items()}
    inventory={k:dict(questions=len(v),answerable=sum(r['gold']>=0 for r in v),byLanguage=dict(collections.Counter(r['language'] for r in v)),groups=len({r['group'] for r in v})) for k,v in rows.items()}
    print('XSUS_NATURAL_INVENTORY',json.dumps(inventory),flush=True)
    m,tr=fit(prior['train'],rows['train'])
    cal=rows['calibration'];cs,ce=scores(m,cal)
    locks={}
    for v,p in cs.items():
        rr,conf,elig=ranked(cal,p);locks[v]=calibrate(rr,conf,elig,'label')
    dump(d/'locked-policies.json',locks)
    print('XSUS_NATURAL_LOCK',json.dumps({v:{k:p[k] for k in ('strict','diagnostic')} for v,p in locks.items()}),flush=True)
    meta=save(d,m,tr,locks,inventory);m,locks=open_model(d)
    reopened,_=scores(m,cal[:8]);require(all(np.allclose(p,cs[v][:32],atol=1e-6) for v,p in reopened.items()),'Checkpoint parity')
    # No benchmark load, labels or features before all training/gates are frozen.
    if args.download:
        with tempfile.TemporaryDirectory() as t:root=Path(t);download(root);test=benchmark(root)
    else:test=benchmark(args.benchmark_root)
    no_exact_overlap(rows['train']+cal,test)
    report=dict(checkpoint=meta,benchmark=describe(test),results={},diagnostics={},notes='Weak constructed candidate negatives on prior data, authored Albanian syntactic roles. Human multiple-choice benchmark test-only subset, not official full score. No gold evidence offsets on Belebele. Scores not calibrated probabilities. No production authorization.')
    preds={}
    def part(mode,rs,ss,ev):report['results'][mode],preds[mode]=evaluate(rs,ss,ev,locks,mode)
    part('calibration',cal,cs,ce)
    legacy=rows['challenge'];ps,pe=scores(m,legacy);part('legacy-regression',legacy,ps,pe)
    ts,te=scores(m,test);part('benchmark',test,ts,te)
    sh=shuffled(test);bs,be=scores(m,sh);part('shuffled-passage-diagnostic',sh,bs,be)
    require(np.array_equal(bs['question-only'],ts['question-only']),'Question-only ablation independence')
    blank=[predict(m,locks['ensemble'],r['question'],'',r['options'],r['language']) for r in test]
    require(all(r['decision']=='abstain' and r['score'] is None for r in blank),'Missing passage guard')
    report['diagnostics']=dict(benchmarkBlankAbstained=len(blank),checkpointParity=True,exactNormalizedOverlap=False,shuffledChoiceChanges={v:sum(a['choice']!=b['choice'] for a,b in zip(preds['benchmark'][v],preds['shuffled-passage-diagnostic'][v])) for v in VARIANTS})
    r=test[0];runtime=predict(m,locks['ensemble'],r['question'],r['passage'],r['options'],r['language']);require(runtime['generatedAnswer'] is None and not runtime['productionReady'] and not runtime['sourceTruthVerified'],'Runtime guard')
    # Never retain benchmark option or passage text, even in runtime sample.
    runtime['evidenceCandidate']=None;span=runtime['evidenceSpan'];runtime['evidenceSpan']={k:v for k,v in span.items() if k!='text'} if span else None
    dump(d/'runtime.json',runtime);dump(d/'summary.json',report);dump(d/'predictions.json',preds)
    print('XSUS_NATURAL_STUDY_COMPLETE',flush=True)
if __name__=='__main__':main()
