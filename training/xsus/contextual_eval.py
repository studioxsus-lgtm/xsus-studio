"""Frozen multilingual retrieval and evidence proposal verification; no generation."""
import argparse
import collections
import hashlib
import io
import json
import pathlib
import zipfile
import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from scipy.stats import beta
from contextual_data import DIR,LANGS,parallel,evidence,card,audit,norm
from contextual_encoder import SEEDS,encode,init,load
from grounding_data import require
VARIANTS=('lexical','random','parallel','scratch','adapted','hybrid')
THRESHOLDS=(0.,.20,.35,.50,.65,.80,.90,.95,.98,1.01)
MARGINS=(0.,.03,.08,.15,.25)

class Similarity:
    def __init__(self,models=(),mode='lexical'):
        self.models=models;self.mode=mode
        self.lex=HashingVectorizer(n_features=32768,analyzer='char',ngram_range=(3,5),alternate_sign=False,norm='l2',lowercase=True)
    def lexical(self,q,p):return (self.lex.transform(q)@self.lex.transform(p).T).toarray()
    def semantic(self,q,p):
        if not self.models:return self.lexical(q,p)
        return np.mean([encode(m,q)@encode(m,p).T for m in self.models],axis=0)
    def matrix(self,q,p):
        lex=self.lexical(q,p)
        if self.mode=='lexical':return lex
        sem=self.semantic(q,p)
        if self.mode=='hybrid':return .65*sem+.35*lex
        return sem
    def paired(self,q,p,kind):
        if kind=='lex':return np.asarray(self.lex.transform(q).multiply(self.lex.transform(p)).sum(axis=1)).ravel()
        if not self.models:return self.paired(q,p,'lex')
        return np.mean([np.sum(encode(m,q)*encode(m,p),axis=1) for m in self.models],axis=0)

def models_from(study,report):
    require(report['schema']==1 and report['experimental'] is True and report['productionReady'] is False and report['audit']==audit(),'Checkpoint provenance')
    models={v:[load(study/f'{v}-{s}.npz',report['models'][f'{v}-{s}']) for s in SEEDS] for v in ('parallel','adapted','scratch')}
    return {'lexical':Similarity(), 'random':Similarity([init(s) for s in SEEDS],'random'), **{v:Similarity(m,v) for v,m in models.items()},'hybrid':Similarity(models['adapted'],'hybrid')}

def retrieval_ranks(matrix,targets):
    order=np.argsort(-matrix,axis=1,kind='stable');return np.array([int(np.where(o==t)[0][0])+1 for o,t in zip(order,targets)])
def rank_stats(r):
    return dict(records=len(r),top1=int((r==1).sum()),top5=int((r<=5).sum()),mrr=float(np.mean(1/r)))
def translation(rows,engine):
    result={};allr=[]
    for a in LANGS:
      for b in LANGS:
        if a==b:continue
        r=retrieval_ranks(engine.matrix([x[a] for x in rows],[x[b] for x in rows]),np.arange(len(rows)));result[a+'->'+b]=rank_stats(r);allr.extend(r)
    return dict(total=rank_stats(np.array(allr)),pairs=result,candidatePool=len(rows))

def retrieval_queries(topics):
    # All documents in the current split are candidates. Source and target language may differ.
    rows=[]
    for i,t in enumerate(topics):
        for a in LANGS:
            c=card(t,a)
            for b in LANGS:
                for kind in ('q','paraphrase','missing'):
                    rows.append(dict(id=f'{t["id"]}:{a}:{b}:{kind}',group=t['id'],queryLanguage=a,documentLanguage=b,kind=kind,question=c[kind],target=i if kind!='missing' else None))
    return rows

def proposed(topics,engine):
    rows=retrieval_queries(topics);out=[]
    for b in LANGS:
        rr=[r for r in rows if r['documentLanguage']==b];docs=[card(t,b)['passage'] for t in topics];q=[r['question'] for r in rr];scores=engine.matrix(q,docs);lex=engine.lexical(q,docs)
        for i,r in enumerate(rr):
            s=scores[i];o=np.argsort(-s,kind='stable');top=int(o[0]);margin=float(s[top]-s[o[1]]) if len(o)>1 else 0.;ls=lex[i]
            feat=[float(s[top]),margin,float(s[top]-s.mean()),float(s.std()),float(ls[top]),float(ls[top]-np.max(np.delete(ls,top))) if len(o)>1 else 0.,float(r['queryLanguage']==b),min(len(q[i]),200)/200,min(len(docs[top]),500)/500]
            out.append({**r,'selected':top,'selectedTopic':topics[top]['id'],'topScore':float(s[top]),'margin':margin,'rank':int(np.where(o==r['target'])[0][0])+1 if r['target'] is not None else None,'correct':r['target']==top,'features':feat})
    return sorted(out,key=lambda r:r['id'])

def fit_binary(features,labels):
    x=np.array(features,np.float32);y=np.array(labels,np.int32);require(len(set(y))==2 and len(x)==len(y),'Binary verifier classes')
    mean=x.mean(axis=0);scale=np.maximum(x.std(axis=0),.02);z=np.clip((x-mean)/scale,-12,12)
    model=LogisticRegression(C=.5,max_iter=500,random_state=821).fit(z,y)
    return dict(mean=mean.astype(np.float32),scale=scale.astype(np.float32),coef=model.coef_[0].astype(np.float32),bias=model.intercept_.astype(np.float32))
def binary_predict(m,features):
    x=np.array(features,np.float32);z=np.clip((x-m['mean'])/m['scale'],-12,12)@m['coef']+m['bias'][0]
    return 1/(1+np.exp(-np.clip(z,-40,40)))

def save_binary(path,m):
    np.savez_compressed(path,**m)
    return dict(file=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),features=len(m['mean']),parameters=len(m['coef'])+1)
def load_binary(path,meta):
    require(path.name==meta['file'] and 0<path.stat().st_size<=100000,'Verifier file');raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==meta['sha256'],'Verifier checksum')
    d=meta['features'];require(isinstance(d,int) and 1<=d<=256,'Verifier dimension');shapes=dict(mean=(d,),scale=(d,),coef=(d,),bias=(1,))
    with zipfile.ZipFile(io.BytesIO(raw)) as z:require(len(z.infolist())==4 and set(z.namelist())=={k+'.npy' for k in shapes} and sum(v.file_size for v in z.infolist())<100000,'Verifier archive')
    with np.load(io.BytesIO(raw),allow_pickle=False) as t:m={k:t[k] for k in shapes}
    require(all(v.shape==shapes[k] and v.dtype==np.float32 and np.isfinite(v).all() for k,v in m.items()) and np.all(m['scale']>=.019),'Verifier tensor');return m

def fit_retrieval(topics,engine):
    require(all(t.get('fitSplit')=='verifierTrain' for t in topics),'Verifier split')
    r=proposed(topics,engine);m=fit_binary([x['features'] for x in r],[int(x['correct']) for x in r]);return m,dict(records=len(r),positive=sum(x['correct'] for x in r))
def attach(rows,m):
    for r,p in zip(rows,binary_predict(m,[x['features'] for x in rows])):r['verification']=float(p)
    return rows
def selective(rows,policy):
    out=[]
    for r in rows:
        accepted=r['verification']>=policy['threshold'] and r['margin']>=policy['margin']
        out.append({k:v for k,v in {**r,'accepted':accepted}.items() if k!='features'})
    return out
def metrics(rows):
    ans=sum(r['target'] is not None for r in rows);correct=sum(r['accepted'] and r['correct'] for r in rows);wrong=sum(r['accepted'] and not r['correct'] for r in rows);abst=sum(not r['accepted'] and r['target'] is None for r in rows);false=sum(not r['accepted'] and r['target'] is not None for r in rows);groups={r['group'] for r in rows if r['accepted']};error={r['group'] for r in rows if r['accepted'] and not r['correct']}
    n=len(groups);e=len(error);upper=float(beta.ppf(.95,e+1,n-e)) if n and e<n else 1.
    return dict(records=len(rows),answerable=ans,correctEvidence=correct,wrongEvidence=wrong,correctAbstentions=abst,falseAbstentions=false,accepted=correct+wrong,acceptedTopics=n,errorTopics=e,diagnosticUpper95=upper)
def calibrate(topics,engine,m):
    require(all(t['split']=='calibration' and t.get('fitSplit') is None for t in topics),'Calibration restricted')
    rows=attach(proposed(topics,engine),m);grid=[]
    for t in THRESHOLDS:
      for margin in MARGINS:
        p=dict(threshold=t,margin=margin);grid.append({**p,**metrics(selective(rows,p))})
    best=max((r for r in grid if r['wrongEvidence']==0),key=lambda x:(x['correctEvidence'],x['threshold'],x['margin']))
    return {k:best[k] for k in ('threshold','margin')},grid
def retrieval_report(rows,policy):
    positives=[r for r in rows if r['target'] is not None];ranks=np.array([r['rank'] for r in positives]);selected=selective(rows,policy);pairs=collections.defaultdict(dict)
    for r in selected:
        if r['kind'] in ('q','paraphrase'):pairs[(r['group'],r['queryLanguage'],r['documentLanguage'])][r['kind']]=bool(r['accepted'] and r['correct'])
    return dict(raw=rank_stats(ranks),sameLanguage=rank_stats(np.array([r['rank'] for r in positives if r['queryLanguage']==r['documentLanguage']])),crossLanguage=rank_stats(np.array([r['rank'] for r in positives if r['queryLanguage']!=r['documentLanguage']])),selective=metrics(selected),byDirection={a+'->'+b:dict(raw=rank_stats(np.array([r['rank'] for r in positives if r['queryLanguage']==a and r['documentLanguage']==b])),selective=metrics([r for r in selected if r['queryLanguage']==a and r['documentLanguage']==b])) for a in LANGS for b in LANGS},paired=dict(pairs=len(pairs),bothAcceptedCorrect=sum(all(v.values()) for v in pairs.values())))

def pair_rows(topics):
    result=[]
    for i,t in enumerate(topics):
        for a in LANGS:
            c=card(t,a);rival=c['rival'] or card(topics[(i+1)%len(topics)],a)['answer']
            if norm(rival)==norm(c['answer']):rival=card(topics[(i+2)%len(topics)],a)['answer']
            require(norm(rival)!=norm(c['answer']),'Pair rival equals gold')
            for b in LANGS:
                doc=card(t,b)['passage']
                for label,answer in [(1,c['answer']),(0,rival)]:
                    result.append(dict(id=f'{t["id"]}:{a}:{b}:{label}',group=t['id'],queryLanguage=a,documentLanguage=b,question=c['q'],answer=answer,document=doc,label=label,rivalInText=bool(label==0 and a==b and norm(answer) in norm(doc))))
    return result

def pair_features(rows,engine):
    q=[r['question'] for r in rows];ans=[r['answer'] for r in rows];d=[r['document'] for r in rows];hyp=[a+' '+b for a,b in zip(q,ans)]
    # These are proposed candidate answers, not hidden gold labels.
    return np.column_stack([engine.paired(hyp,d,'sem'),engine.paired(q,d,'sem'),engine.paired(ans,d,'sem'),engine.paired(hyp,d,'lex'),engine.paired(q,d,'lex'),engine.paired(ans,d,'lex'),[float(norm(a) in norm(b)) for a,b in zip(ans,d)],[float(r['queryLanguage']==r['documentLanguage']) for r in rows]]).astype(np.float32)
def fit_pair(topics,engine):
    require(all(t.get('fitSplit')=='verifierTrain' for t in topics),'Pair verifier split')
    rows=pair_rows(topics);return fit_binary(pair_features(rows,engine),[r['label'] for r in rows])
def pair_report(topics,engine,m):
    rows=pair_rows(topics);scores=binary_predict(m,pair_features(rows,engine));det=[]
    for r,p in zip(rows,scores):det.append({**r,'score':float(p),'predicted':int(p>=.5)})
    def s(rs):
        return dict(records=len(rs),correct=sum(r['predicted']==r['label'] for r in rs),supported=sum(r['label'] for r in rs),trueSupported=sum(r['label']==1 and r['predicted']==1 for r in rs),falseSupported=sum(r['label']==0 and r['predicted']==1 for r in rs))
    return dict(total=s(det),sameLanguage=s([r for r in det if r['queryLanguage']==r['documentLanguage']]),crossLanguage=s([r for r in det if r['queryLanguage']!=r['documentLanguage']]),sameLanguageRivalInText=s([r for r in det if r['rivalInText']])),det

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--fit',type=pathlib.Path,required=True);a.add_argument('--output',type=pathlib.Path,required=True);args=a.parse_args();a0=audit();require(a0==json.loads((DIR/'audit.json').read_text()),'Pinned audit');args.output.mkdir(parents=True,exist_ok=False)
    fit=json.loads((args.fit/'fit.json').read_text());engines=models_from(args.fit,fit);p,_=parallel();e=evidence();vr=[{**t,'fitSplit':'verifierTrain'} for t in e['verifierTrain']];report=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,audit=a0,fit=fit,variants={});locked={};details={}
    # Fit and lock every model-specific policy before any challenge query is scored.
    for name in VARIANTS:
        eng=engines[name];vm,meta=fit_retrieval(vr,eng);pm=fit_pair(vr,eng);vmeta=save_binary(args.output/f'{name}-retrieval.npz',vm);pmeta=save_binary(args.output/f'{name}-pair.npz',pm);vm=load_binary(args.output/vmeta['file'],vmeta);pm=load_binary(args.output/pmeta['file'],pmeta)
        pol,grid=calibrate(e['evidenceCalibration'],eng,vm);cal=metrics(selective(attach(proposed(e['evidenceCalibration'],eng),vm),pol))
        report['variants'][name]=dict(verifierTrain=meta,retrievalVerifier=vmeta,pairVerifier=pmeta,policy=pol,calibration=cal,grid=grid)
        locked[name]=(vm,pm,pol);print('XSUS_CONTEXTUAL_LOCK '+json.dumps({'variant':name,'policy':pol,'calibration':cal}),flush=True)
    for name in VARIANTS:
        eng=engines[name];vm,pm,pol=locked[name];r=attach(proposed(e['evidenceChallenge'],eng),vm);rr=retrieval_report(r,pol);pr,pd=pair_report(e['evidenceChallenge'],eng,pm)
        v=report['variants'][name];v['parallelChallenge']=translation(p['parallelChallenge'],eng);v['evidenceChallenge']=rr;v['answerProposalChallenge']=pr
        details[name]=dict(retrieval=selective(r,pol),answerProposal=pd)
        print('XSUS_CONTEXTUAL_RESULT '+json.dumps({'variant':name,'parallel':v['parallelChallenge']['total'],'evidence':rr['raw'],'cross':rr['crossLanguage'],'selective':rr['selective'],'pair':pr['total']}),flush=True)
    report['notes']='Learned contextual representation, not a generative LLM or factual answer span predictor. Original translation namespaces held out. Evidence challenge topics held out; candidate sets small. Strict zero-wrong calibration locks abstention policy, never guarantees reliability. Pair task verifies supplied answer proposals against annotation; incorrect alternatives can be in the passage but are not general semantic contradictions. Topic risk bounds diagnostic only due correlated views. No human audit of factual questions.'
    (args.output/'summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');(args.output/'predictions.json').write_text(json.dumps(details,indent=2,ensure_ascii=False)+'\n');print('XSUS_CONTEXTUAL_COMPLETE',flush=True)
if __name__=='__main__':main()
