"""Cross-fit human answerability, train contrastive heads, lock calibration,
compare frozen VIII.24 and new baselines, preserve checkpoint evidence.
"""
import argparse,collections,hashlib,json
from pathlib import Path
import numpy as np
from grounding_data import require
from alignment_data import group_folds,splits as old_splits,make_rows,audit as old_audit
from alignment_model import train_ranker,fit_head,score,load_head,save_head,FeatureBank,Q_DIM
from alignment_study import fit_train as old_fit,calibrate_all as old_calibrate,save as old_save,open_model as old_open
from contrast_data import DIR,load,describe,question_rows,pairs
from contrast_model import DIM,ContrastBank,sparse_matrix,sparse_fit,sparse_score,sparse_shapes,fit_contrast_mlp,contrast_score,mlp_shapes
from scope_data import claim_rows
from scope_model import safe_save,safe_load
from scope_study import calibrate,report_metrics,prediction_records

VARIANTS=('previous-v824','human-point-base','rich-point','question-only','sparse-contrast','pair-mlp','contrast-ensemble')
CLAIMS=('previous-joint','new-joint')
SEEDS=(825,1825)
def dump(path,d):path.write_text(json.dumps(d,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def labels(rows):return np.array([r['label'] for r in rows],np.int32)
def rank_metrics(rows,p):
    pp=pairs(rows);hard=[q for q in pp if q[2]>=.33]
    def metrics(ix):
        w=sum(float(p[a]>p[b])+.5*float(p[a]==p[b]) for a,b,_ in ix)
        by=collections.defaultdict(list)
        for a,b,_ in ix:by[rows[a]['paragraph']].append(float(p[a]>p[b])+.5*float(p[a]==p[b]))
        return dict(pairs=len(ix),winsWithHalfTies=w,accuracy=w/len(ix) if ix else None,macroParagraph=float(np.mean([np.mean(v) for v in by.values()])) if by else None,paragraphs=len(by))
    return dict(all=metrics(pp),hard=metrics(hard))

def fit(records):
    folds=group_folds(records);vectors=[];texts=[];rows=[];foldinfo=[]
    for i,hold in enumerate(folds):
        train=[p for j,f in enumerate(folds) if i!=j for p in f]
        require(not ({p['group'] for p in train}&{p['group'] for p in hold}),'Article crossfit')
        ranker,tr=train_ranker(train);r=question_rows(hold);f,t=ContrastBank(ranker).batch(r)
        vectors.append(f);texts.extend(t);rows.extend(r)
        foldinfo.append(dict(heldGroups=sorted({p['group'] for p in hold}),fitGroups=sorted({p['group'] for p in train}),records=len(r),sentence=tr))
    X=np.concatenate(vectors);y=labels(rows);pairlist=pairs(rows)
    require(len(rows)==len(X)==len(texts) and all(r['split']=='train' for r in rows),'Fit data split')
    require(all(rows[a]['paragraph']==rows[b]['paragraph'] and rows[a]['label']==1 and rows[b]['label']==0 for a,b,_ in pairlist),'Only human same-passage pairs')
    m=dict(base=fit_head(X[:,:Q_DIM],y),rich=fit_head(X,y),qonly=sparse_fit(sparse_matrix(texts,False),y),sparse=sparse_fit(sparse_matrix(texts,True),y,pairlist),mlps=[])
    traces={}
    for seed in SEEDS:
        model,tr=fit_contrast_mlp(X,y,pairlist,seed=seed);m['mlps'].append(model);traces[str(seed)]=tr
        print('XSUS_CONTRAST_MLP '+json.dumps(dict(seed=seed,initial=tr['initial'],last=tr['last'],steps=tr['steps'],parameters=tr['parameters'])),flush=True)
    m['ranker'],local=train_ranker(records)
    return m,dict(records=len(y),positive=int(y.sum()),negative=int((y==0).sum()),pairs=len(pairlist),hardPairs=sum(x[2]>=.33 for x in pairlist),sentence=local,folds=foldinfo,traces=traces)

def qa_scores(m,previous,rows):
    bank=ContrastBank(m['ranker']);x,t=bank.batch(rows)
    old=score(previous['qa'],FeatureBank(previous['ranker']).qfeatures(rows))
    base=score(m['base'],x[:,:Q_DIM]);rich=score(m['rich'],x)
    qo=sparse_score(m['qonly'],sparse_matrix(t,False));sp=sparse_score(m['sparse'],sparse_matrix(t,True));mlp=np.mean([contrast_score(z,x) for z in m['mlps']],axis=0)
    return dict(zip(VARIANTS,(old,base,rich,qo,sp,mlp,.5*mlp+.5*sp)))

def claim_scores(m,previous,records,mode):
    rows=claim_rows(records,mode);bank=FeatureBank(previous['ranker']);x,e=bank.cfeatures(rows)
    ap=score(previous['alignment'],x);rp=score(previous['pair'],x);aug=.75*ap+.25*rp
    oldqa=score(previous['qa'],bank.qfeatures(rows));newqa=qa_scores(m,previous,rows)['contrast-ensemble']
    return rows,dict(zip(CLAIMS,(np.minimum(aug,oldqa),np.minimum(aug,newqa)))),e

def strict_lock(rows,p,e):
    lock=calibrate(rows,p,e,'label')
    y=labels(rows);p=np.asarray(p);e=np.asarray(e,bool)
    neg=p[(y==0)&e];maxneg=float(neg.max()) if len(neg) else 0.
    # A more conservative fixed margin. Never relax the discrete strict rule.
    robust=min(1.01,max(lock['strict'],maxneg+.015))
    lock['clusterConservative']=robust;lock['maximumEligibleNegative']=maxneg
    return lock

def metric(rows,p,e,lock,ranking=False):
    r=report_metrics(rows,p,e,'label',lock,['kind','source','language'])
    # Same metrics for stricter margin; all decisions frozen on calibration.
    rob=report_metrics(rows,p,e,'label',dict(strict=lock['clusterConservative'],diagnostic=lock['clusterConservative']),['kind','source','language'])
    r['clusterConservative']=rob['strict']
    if ranking:r['samePassageRanking']=rank_metrics(rows,p)
    return r
def concise(r):
    def a(z):return {k:z[k] for k in ('correctAccepted','wrongAccepted','positiveCoverage','negativeAcceptance','acceptedGroups','errorGroups')}
    out=dict(records=r['records'],positive=r['positive'],negative=r['negative'],auc=r['auc'],raw=a(r['rawAtHalf']),strict=a(r['strict']),diagnostic=a(r['diagnostic']),clusterConservative=a(r['clusterConservative']))
    if 'samePassageRanking' in r:out['samePassageRanking']=r['samePassageRanking']
    return out

def evaluate(rows,scores,e,locks,mode,task,ranking=False):
    out={};pred={}
    for v,p in scores.items():
        lock=locks[v];r=metric(rows,p,e,lock,ranking)
        out[v]=r;pred[v]=prediction_records(rows,p,e,'label',lock)
        print('XSUS_CONTRAST_RESULT '+json.dumps(dict(split=mode,task=task,variant=v,**concise(r)),allow_nan=False),flush=True)
    return out,pred

def save(directory,m,training,locks,source):
    idf,ranker=m['ranker'];dump(directory/'idf.json',idf)
    heads={k:save_head(directory,k,z) for k,z in [('sentence',ranker),('point-base',m['base']),('point-rich',m['rich'])]}
    heads['qonly']=safe_save(directory/'qonly.npz',m['qonly']);heads['sparse']=safe_save(directory/'sparse.npz',m['sparse'])
    for seed,z in zip(SEEDS,m['mlps']):heads['pair-'+str(seed)]=safe_save(directory/('pair-'+str(seed)+'.npz'),z)
    meta=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,trainedLanguage='en',idf=dict(file='idf.json',terms=len(idf),sha256=sha(directory/'idf.json')),heads=heads,training=training,policies=locks,source=source)
    dump(directory/'checkpoint.json',meta);return meta
def open_model(directory):
    meta=json.loads((directory/'checkpoint.json').read_text())
    require(meta['schema']==1 and meta['experimental'] is True and meta['productionReady'] is False and meta['sourceTruthVerified'] is False and meta['trainedLanguage']=='en','Experimental checkpoint')
    f=directory/'idf.json';require(f.stat().st_size<2_000_000 and sha(f)==meta['idf']['sha256'] and meta['idf']['file']=='idf.json','IDF checksum')
    idf=json.loads(f.read_text());require(len(idf)==meta['idf']['terms'] and 0<len(idf)<=100000 and all(isinstance(k,str) and 0<len(k)<2001 and type(v) in (float,int) and np.isfinite(v) and 1<=v<=30 for k,v in idf.items()),'IDF values')
    h=meta['heads'];m=dict(ranker=(idf,load_head(directory,'sentence',h['sentence'],19)),base=load_head(directory,'point-base',h['point-base'],Q_DIM),rich=load_head(directory,'point-rich',h['point-rich'],DIM),qonly=safe_load(directory/'qonly.npz',h['qonly'],sparse_shapes(False)),sparse=safe_load(directory/'sparse.npz',h['sparse'],sparse_shapes(True)),mlps=[safe_load(directory/('pair-'+str(seed)+'.npz'),h['pair-'+str(seed)],mlp_shapes()) for seed in SEEDS])
    require(all(np.all(x['scale']>=.019) for x in m['mlps']),'MLP scale')
    locks=meta['policies']
    require(set(locks)=={'qa','claim'} and set(locks['qa'])==set(VARIANTS) and set(locks['claim'])==set(CLAIMS),'Policy variants')
    require(all(type(l[t]) in (float,int) and 0<=l[t]<=1.01 for part in locks.values() for l in part.values() for t in ('strict','diagnostic','clusterConservative')),'Policy thresholds')
    return m,locks

def predict(state,question,passage,language='en'):
    m,locks,previous=state;require(isinstance(question,str) and question.strip() and len(question)<=500 and isinstance(passage,str) and passage.strip() and len(passage)<=2000,'Runtime text bounds')
    result=dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,score=None,decision='abstain',reason='language-not-trained')
    if language!='en':return result
    row=dict(question=question,passage=passage);p=float(qa_scores(m,previous,[row])['contrast-ensemble'][0]);result['score']=p
    # Conservative calibration on English only; no answer generation.
    result['decision']='review-only' if p>=locks['qa']['contrast-ensemble']['clusterConservative'] else 'abstain'
    result['reason']='experimental-English-answerability'
    return result

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=Path,required=True);args=a.parse_args();d=args.output;d.mkdir(parents=True,exist_ok=False)
    parts=load();source=dict(provenanceSha256=sha(DIR/'provenance.json'),counts=describe(parts),files={f.name:sha(f) for f in sorted((DIR/'natural').glob('*.jsonl'))})
    # Recreate prior VIII.24 from its own original train/calibration only;
    # previously inspected old challenge is not used for either fit.
    old=old_splits();previous,ptr=old_fit(old['train']);plocks,_=old_calibrate(previous,old['calibration'])
    parent=d/'previous-v824';parent.mkdir();old_save(parent,previous,ptr,plocks,old_audit(old));previous,_=old_open(parent)
    m,tr=fit(parts['train'])
    print('XSUS_CONTRAST_FIT '+json.dumps({k:v for k,v in tr.items() if k not in ('folds','traces')}),flush=True)
    # Lock all policies on fresh source article calibration before scoring
    # any new challenge or previously inspected regression examples.
    qr=question_rows(parts['calibration']);qp=qa_scores(m,previous,qr);qe=np.ones(len(qr),bool)
    cr,cp,ce=claim_scores(m,previous,parts['calibration'],'calibration')
    locks=dict(qa={v:strict_lock(qr,p,qe) for v,p in qp.items()},claim={v:strict_lock(cr,p,ce) for v,p in cp.items()})
    dump(d/'locked-policies.json',locks)
    print('XSUS_CONTRAST_LOCK '+json.dumps({k:{v:{n:l[n] for n in ('strict','diagnostic','clusterConservative')} for v,l in ls.items()} for k,ls in locks.items()}),flush=True)
    meta=save(d,m,tr,locks,source);m,locks=open_model(d)
    report=dict(checkpoint=meta,results={},notes='English human answerability only, same-passage pairs. Old VIII.24 re-fit on prior train and separate new calibration for comparison. Rich heads and baseline use identical new train groups, crossfit. Strict and margin thresholds calibration only; no production guarantee. Previous FR/SQ and EN/FR challenge are known regression, FR constructed lack of answer and SQ authored labels. New source groups from same SQuAD dataset release family; not independent annotator population. Scores not calibrated probabilities.')
    preds={}
    def part(mode,qr,qp,qe,cr=None,cp=None,ce=None,ranking=False):
        report['results'][mode]={};preds[mode]={}
        report['results'][mode]['qa'],preds[mode]['qa']=evaluate(qr,qp,qe,locks['qa'],mode,'qa',ranking)
        if cr is not None:report['results'][mode]['claim'],preds[mode]['claim']=evaluate(cr,cp,ce,locks['claim'],mode,'claim')
    part('calibration',qr,qp,qe,cr,cp,ce,True)
    qr=question_rows(parts['challenge']);qp=qa_scores(m,previous,qr);qe=np.ones(len(qr),bool);cr,cp,ce=claim_scores(m,previous,parts['challenge'],'challenge')
    part('challenge',qr,qp,qe,cr,cp,ce,True)
    # Prior multilingual challenges are diagnostic transfer only.
    for k in ('challenge','freshChallenge','sqChallenge'):
        qr,_=make_rows(old[k],k);p=qa_scores(m,previous,qr);e=np.ones(len(qr),bool)
        part('regression:'+k,qr,p,e)
    rt=predict((m,locks,previous),qr[0]['question'],qr[0]['passage'],'sq');require(rt['score'] is None and rt['decision']=='abstain','Unsupported language guard')
    en=question_rows(parts['challenge'])[0];actual=predict((m,locks,previous),en['question'],en['passage'],'en')
    expected=float(qa_scores(m,previous,[en])['contrast-ensemble'][0]);require(abs(actual['score']-expected)<1e-5,'Runtime parity')
    require(actual['generatedAnswer'] is None and not actual['sourceTruthVerified'] and not actual['productionReady'],'Experimental guard')
    dump(d/'runtime.json',dict(english=actual,albanian=rt));dump(d/'summary.json',report);dump(d/'predictions.json',preds)
    print('XSUS_CONTRAST_STUDY_COMPLETE',flush=True)
if __name__=='__main__':main()
