"""Experimental evidence-aligned span ranker, independent candidate verifier and
topic-level selective calibration. No source truth or production promotion.
"""
import argparse
import collections
import hashlib
import io
import json
import pathlib
import zipfile
import numpy as np
from scipy.stats import beta
from sklearn.linear_model import LogisticRegression
from grounding import (candidates,toks,norm,stem,STOPN,split_sentences,train,save,load,forward,proposal,apply,metrics,stats,SEEDS,SUPPORT,MARGIN)
from grounding_transfer import parent
from grounding_data import require
from evidence_data import DIR,build

VERIFY_GRID=(0.,.20,.35,.50,.65,.80,.90,.95,.98,1.01)
NEG=set('not no never neither without false incorrect nuk jo asnje asnjë pa gabim pas non jamais aucun aucune sans faux'.split())

def enhanced(p,q):
    c,x,h=candidates(p,q)
    sents=split_sentences(p);sw=[toks(p[a:b]) for a,b in sents]
    qwords=[w[1] for w in toks(q) if w[1] not in STOPN and len(w[1])>1];qs=set(stem(w) for w in qwords)
    words=[{stem(w[1]) for w in ws} for ws in sw]
    weights={w:1.+np.log((len(sw)+1)/(1+sum(w in a for a in words))) for w in qs}
    denom=max(1.,sum(weights.values()))
    cov=[sum(weights[w] for w in qs&wset)/denom for wset in words]
    sentence_tokens=[[w[1] for w in ws] for ws in sw]
    lookup=[{(a+w[2],a+w[3]):i for i,w in enumerate(ws)} for (a,b),ws in zip(sents,sw)]
    starts=[{a:i for (a,b),i in k.items()} for k in lookup];ends=[{b:i for (a,b),i in k.items()} for k in lookup]
    cache={};keys={}
    for i,r in enumerate(c[1:],1):
        si=r['sentence'];a=starts[si][r['start']];b=ends[si][r['end']];w=sentence_tokens[si];v=tuple(w[a:b+1]);remaining=tuple(w[:a])+('@',)+tuple(w[b+1:]);key=remaining if len(remaining)>=4 else None
        if key is not None:keys.setdefault(key,set()).add((si,v))
        cache[i]=(si,a,b,w,v,key)
    extra=np.zeros((len(c),24),np.float32);conflicts=np.zeros(len(c),bool)
    extra[0,0]=max(cov);extra[0,1]=min(cov);extra[0,2]=float(np.mean(cov));extra[0,3]=sum(k>=.5 for k in cov)/max(1,len(cov))
    for i,r in enumerate(c[1:],1):
        si,a,b,w,v,key=cache[i];context=set(stem(t) for t in w[:a]+w[b+1:]);local=set(stem(t) for t in w[max(0,a-5):a]+w[b+1:b+6]);match=qs&context
        different=bool(key and any(j!=si and v!=v2 for j,v2 in keys[key]));conflicts[i]=different
        before=w[a-1] if a else '';after=w[b+1] if b+1<len(w) else ''
        d=[abs(j-a) if j<a else abs(j-b) for j,t in enumerate(w) if stem(t) in qs and not a<=j<=b]
        ww=sum(weights[t] for t in match)/denom
        max_other=max((z for j,z in enumerate(cov) if j!=si),default=0.)
        extra[i]=[cov[si],max(cov),cov[si]-max_other,ww,sum(weights[t] for t in qs&local)/denom,
                  len(match)/max(1,len(qs)),min(d,default=len(w))/max(1,len(w)),sum(t in qwords for t in v)/len(v),float(different),
                  float(any(t in NEG for t in w)),float(any(t in NEG for t in qwords)),float(any(t in NEG for t in w[max(0,a-4):a])),
                  float(before in ('is','are','was','were','est','sont','eshte','jane','quhet','called','named','appele','appelee')),
                  float(before in ('by','par','nga','prej','de','du','des')),float(before in ('in','on','at','en','ne','me','më','a','au')),
                  float(any(t.isdigit() for t in v)),float(all(len(t)>1 for t in v)),len(v)/5,
                  float(a==0),float(b+1==len(w)),float(after in STOPN),float(before in STOPN),len(set(v))/len(v),sum(t in STOPN for t in v)/len(v)]
    return c,np.concatenate([x,extra],axis=1),h,conflicts

def prepare(rows,fit=False):
    if fit:require(all(r['split']=='rankTrain' for r in rows),'Rank fit split restricted')
    out=[];rng=np.random.default_rng(820)
    for r in rows:
        c,x,h,conf=enhanced(r['passage'],r['question']);gold=[i for i,v in enumerate(c) if r['start']==v['start'] and r['end']==v['end']];target=gold[0] if gold else -1
        if fit and target<0:continue
        if fit:
            top=np.argsort(-(h[1:]+x[1:,105]*2))[:48]+1;pool=np.setdiff1d(np.arange(1,len(c)),top);pick=rng.choice(pool,min(18,len(pool)),replace=False);indices=np.unique(np.r_[0,top,pick,target]);target=int(np.where(indices==target)[0][0]);c=[c[i] for i in indices];x=x[indices];h=h[indices];conf=conf[indices]
        out.append(dict(id=r['id'],candidates=c,x=x,heur=h,conflicts=conf,target=target,fitAllowed=fit))
    return out

def distribution(models,x):
    scores=[]
    for m in models:
        s=forward(x,m)[0];p=np.exp(s-s.max());scores.append(p/p.sum())
    return np.stack(scores)

def rank(models,prepared):
    out=[]
    for r in prepared:
        votes=distribution(models,r['x']);mean=votes.mean(axis=0);top=int(mean.argmax());cand=r['candidates'][top];runner=float(np.max(np.delete(mean,top)));v=votes[:,top]
        # Independent verifier sees contextual features, ranker ensemble diagnostics, and evidence rival flag.
        feat=np.r_[r['x'][top],float(mean[top]),float(mean[top])-runner,float(v.min()),float(v.max()),float(v.std()),float(np.mean(votes.argmax(axis=1)==top)),float(mean[0]),np.log1p(len(mean))/10].astype(np.float32)
        out.append(dict(id=r['id'],**cand,confidence=float(mean[top]),margin=float(mean[top])-runner,agreement=bool(np.all(votes.argmax(axis=1)==top)),structuralConflict=bool(r['conflicts'][top]),feature=feat))
    return out

def fit_verifier(rows,props):
    require(rows and all(r['split']=='verifyTrain' for r in rows) and len(rows)==len(props) and all(r['id']==p['id'] for r,p in zip(rows,props)),'Verifier fit split restricted')
    pairs=[(p['feature'],int(r['answer'] is not None and r['start']==p['start'] and r['end']==p['end'])) for r,p in zip(rows,props) if p['answer'] is not None]
    x=np.stack([a for a,y in pairs]);y=np.array([y for a,y in pairs]);require(len(set(y))==2,'Verifier requires positives and negatives')
    mean=x.mean(axis=0);scale=np.maximum(x.std(axis=0),.05);z=np.clip((x-mean)/scale,-12,12)
    model=LogisticRegression(C=.3,max_iter=500,random_state=820).fit(z,y)
    m=dict(mean=mean.astype(np.float32),scale=scale.astype(np.float32),coef=model.coef_[0].astype(np.float32),bias=model.intercept_.astype(np.float32))
    return m,dict(examples=len(y),positive=int(y.sum()),negative=int(len(y)-y.sum()),parameters=len(m['coef'])+1)
def verifier_scores(m,props):
    z=np.stack([p['feature'] for p in props]);s=np.clip((z-m['mean'])/m['scale'],-12,12)@m['coef']+m['bias'][0]
    return 1/(1+np.exp(-np.clip(s,-40,40)))

def save_verifier(path,m,meta):
    np.savez_compressed(path,**m)
    return {**meta,'file':path.name,'features':len(m['mean']),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
def load_verifier(path,meta):
    require(path.name=='verifier.npz' and meta['file']==path.name and 0<path.stat().st_size<200000,'Verifier identity')
    raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==meta['sha256'],'Verifier checksum')
    d=meta['features'];require(isinstance(d,int) and 1<=d<=256,'Verifier dimension')
    shapes={'mean':(d,),'scale':(d,),'coef':(d,),'bias':(1,)}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:require(len(z.infolist())==4 and set(z.namelist())=={k+'.npy' for k in shapes} and sum(f.file_size for f in z.infolist())<200000,'Verifier invalid archive')
    with np.load(io.BytesIO(raw),allow_pickle=False) as t:m={k:t[k] for k in shapes}
    require(all(v.dtype==np.float32 and v.shape==shapes[k] and np.isfinite(v).all() for k,v in m.items()) and np.all(m['scale']>=.049),'Verifier invalid tensors');return m

def clean(p):
    return {k:v for k,v in p.items() if k!='feature'}
def decide(props,pol,mode):
    out=[]
    for p in props:
        r=clean(p);reason=None
        if p['answer'] is not None:
            if not p['agreement'] or p['confidence']<pol['support'] or p['margin']<pol['margin']:reason='rank-below-policy'
            elif mode=='verified' and p['structuralConflict']:reason='structural-rival'
            elif mode=='verified' and p['verification']<pol['verification']:reason='verifier-below-policy'
        if reason:r.update(answer=None,start=None,end=None,sentence=None,reason=reason)
        else:r['reason']='model-abstention' if r['answer'] is None else 'source-span'
        out.append(r)
    return out

def risk(rows,pred):
    accepted={r['group'] for r,p in zip(rows,pred) if p['answer'] is not None}
    errors={r['group'] for r,p in zip(rows,pred) if p['answer'] is not None and (r['start'],r['end'])!=(p['start'],p['end'])}
    n=len(accepted);e=len(errors)
    # Diagnostic one-sided exact interval; even 0 errors on six topics cannot establish low risk.
    upper=float(beta.ppf(.95,e+1,n-e)) if n and e<n else 1.
    return dict(acceptedTopics=n,errorTopics=e,upper95=upper,independenceAssumption='topic groups may still be correlated; diagnostic only')

def score(rows,pred):
    # Require correct literal location, not merely a coincidental identical answer string.
    normalized=[]
    for r,p in zip(rows,pred):
        require(r['id']==p['id'],'Row mismatch')
        if p['answer'] is not None and (r['start'],r['end'])!=(p['start'],p['end']) and r['answer']==p['answer']:normalized.append({**p,'answer':'<wrong-location>'})
        else:normalized.append(p)
    return metrics(rows,normalized)
def calibrate(rows,props,mode):
    require(rows and all(r['split']=='calibration' and r['id'].startswith('v10-calibration-') for r in rows),'Fresh calibration only')
    grid=[]
    for s in SUPPORT:
      for m in MARGIN:
       for v in (VERIFY_GRID if mode=='verified' else (0.,)):
        pol=dict(support=s,margin=m,verification=v);pred=decide(props,pol,mode);grid.append({**pol,**score(rows,pred)})
    best=max((r for r in grid if r['wrongAnswers']==0),key=lambda p:(p['correctAnswers'],p['support'],p['margin'],p['verification']))
    return {k:best[k] for k in ('support','margin','verification')},grid

def summarize(rows,pred):
    result={'total':score(rows,pred),'topicRisk':risk(rows,pred)}
    for k in ('language','task'):
        result[k]={v:score([r for r in rows if r[k]==v],[p for r,p in zip(rows,pred) if r[k]==v]) for v in sorted({r[k] for r in rows})}
    result['native']=score([r for r in rows if r['language']==r['originalLanguage']],[p for r,p in zip(rows,pred) if r['language']==r['originalLanguage']])
    view=collections.defaultdict(dict)
    for r,p in zip(rows,pred):
        if r['task'] in ('direct','paraphrase','distractor-shift'):view[(r['group'],r['language'])][r['task']]=r['answer'] is not None and r['answer']==p['answer'] and r['start']==p['start'] and r['end']==p['end']
    result['paired']={'pairs':len(view),'directAndParaphrase':sum(v.get('direct') and v.get('paraphrase') for v in view.values()),'allThree':sum(all(v.values()) for v in view.values())}
    return result

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--parent-first',type=pathlib.Path,required=True);a.add_argument('--parent-transfer',type=pathlib.Path,required=True);a.add_argument('--output',type=pathlib.Path,required=True);args=a.parse_args()
    from grounding_predict import open_study
    from grounding import prepare as old_prepare
    parts,audit=build();require(audit==json.loads((DIR/'audit.json').read_text()),'Pinned audit mismatch');args.output.mkdir(parents=True,exist_ok=False)
    frozen,fpol=open_study(args.parent_first,'first','mlp');adapt,apol=open_study(args.parent_transfer,'transfer','sourceAdapted')
    trrows=parts['rankTrain'];tr=prepare(trrows,True);# Weight source rows rather than claiming extra independent examples.
    byid={r['id']:r for r in trrows};weighted=tr+[r for r in tr if byid[r['id']]['kind']=='development-source']*3
    report=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,audit=audit,rankUsable=len(tr),rankWeighted=len(weighted),sourceWeight=4,variants={},candidateCoverage={})
    fit=[train(weighted,'mlp',s) for s in SEEDS];metadata=[save(args.output/f'mlp-{m["seed"]}.npz',m,t) for m,t in fit];models=[load(args.output/m['file'],m) for m in metadata];report['rankModels']=metadata
    print('XSUS_EVIDENCE_RANK_TRAINED '+json.dumps({'models':metadata}),flush=True)
    vp=prepare(parts['verifyTrain']);vprops=rank(models,vp);vm,vmeta=fit_verifier(parts['verifyTrain'],vprops);report['verifier']=save_verifier(args.output/'verifier.npz',vm,vmeta);vm=load_verifier(args.output/'verifier.npz',report['verifier']);print('XSUS_EVIDENCE_VERIFIER_TRAINED '+json.dumps(report['verifier']),flush=True)
    cal=prepare(parts['calibration']);cp=rank(models,cal)
    for p,v in zip(cp,verifier_scores(vm,cp)):p['verification']=float(v)
    policies={}
    for mode in ('rankOnly','verified'):
        pol,grid=calibrate(parts['calibration'],cp,mode);policies[mode]=pol;report['variants'][mode]=dict(policy=pol,calibration=score(parts['calibration'],decide(cp,pol,mode)),grid=grid)
        print('XSUS_EVIDENCE_POLICY_LOCK '+json.dumps({'mode':mode,'policy':pol,'calibration':report['variants'][mode]['calibration']}),flush=True)
    # Challenge data first enters model scoring AFTER policy locking.
    challenge=parts['challenge'];ch=prepare(challenge);pr=rank(models,ch)
    for p,v in zip(pr,verifier_scores(vm,pr)):p['verification']=float(v)
    report['candidateCoverage']={k:dict(answerable=sum(r['answer'] is not None for r in parts[k]),available=sum(r['answer'] is not None and x['target']>=0 for r,x in zip(parts[k],p))) for k,p in [('calibration',cal),('challenge',ch)]}
    details={}
    for mode,pol in policies.items():
        pred=decide(pr,pol,mode);details[mode]=pred;report['variants'][mode]['challenge']=summarize(challenge,pred)
    for mode,ms,pol in [('frozenV819',frozen,fpol),('adaptedV819',adapt,apol)]:
        cp0=apply(proposal(ms,old_prepare(parts['calibration'])),pol);pred=apply(proposal(ms,old_prepare(challenge)),pol)
        details[mode]=pred;report['variants'][mode]=dict(policy=pol,calibration=score(parts['calibration'],cp0),challenge=summarize(challenge,pred))
    # Unfiltered diagnostic, not a deployable policy.
    raw=[clean(p) for p in pr];report['rawRankDiagnostic']=summarize(challenge,raw)
    report['notes']='Experimental extractive model only. Ranker and verifier trained on disjoint prior development groups. Calibration selects zero wrong non-null outputs, not a guarantee. Source excerpts and edited translations are short; challenge includes synthetic conflicts and removed evidence. Structural rival guard is not semantic entailment; source text truth is not established.'
    for k,v in report['variants'].items():print('XSUS_EVIDENCE_RESULT '+json.dumps({'mode':k,**v['challenge']['total'],'topicRisk':v['challenge']['topicRisk'],'pairs':v['challenge']['paired']}),flush=True)
    (args.output/'summary.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');(args.output/'predictions.json').write_text(json.dumps(details,ensure_ascii=False,indent=2)+'\n');print('XSUS_EVIDENCE_COMPLETE',flush=True)
if __name__=='__main__':main()
