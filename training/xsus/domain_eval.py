"""Frozen hard-negative retrieval and independent candidate-answer verification."""
import argparse
import collections
import hashlib
import json
import re
from pathlib import Path
import numpy as np
from scipy.stats import beta
from sklearn.feature_extraction.text import HashingVectorizer
from contextual_encoder import SEEDS,encode,load
from contextual_data import LANGS,norm
from contextual_eval import fit_binary,binary_predict,save_binary,load_binary
from domain_data import DIR,SPLITS,audit,splits,evaluation_cases,stable
from domain_fit import load_relation,relation_proba
from grounding_data import require,digest
VARIANTS=('lexical','parent','ordinary','hard','hybrid')
THRESHOLDS=(0.,.20,.35,.50,.65,.80,.90,.95,.98,.99,1.01)
MARGINS=(0.,.015,.035,.075,.15,.25)
PAIR_THRESHOLDS=THRESHOLDS
TOKEN=re.compile(r'[^\W_]+',re.UNICODE)

def load_models(path,fit):
    require(fit['schema']==1 and fit['experimental'] is True and fit['productionReady'] is False and fit['audit']==audit(),'Fit provenance')
    m={k:[load(path/f'{k}-{s}.npz',fit['models'][f'{k}-{s}']) for s in SEEDS] for k in ('parent','ordinary','hard')}
    return m,load_relation(path/'relation.npz',fit['relation'])

class Bank:
    """Immutable text feature bank. No entity IDs, relation labels or answer keys."""
    def __init__(self,texts,models,relation):
        self.texts=list(dict.fromkeys(texts));require(self.texts and all(isinstance(t,str) and 0<len(t)<=1000 for t in self.texts),'Text bounds')
        self.index={t:i for i,t in enumerate(self.texts)}
        self.lex=HashingVectorizer(n_features=32768,analyzer='char',ngram_range=(3,5),alternate_sign=False,norm='l2',lowercase=True).transform(self.texts)
        self.tokens=[frozenset(TOKEN.findall(norm(t))) for t in self.texts];self.norms=[norm(t) for t in self.texts]
        self.vec={k:[encode(m,self.texts) for m in ms] for k,ms in models.items()}
        self.rp=relation_proba(relation,self.texts)
    def ix(self,texts):return np.array([self.index[t] for t in texts],dtype=np.int32)
    def similarities(self,a,b):
        a=np.asarray(a).reshape(-1);b=np.asarray(b).reshape(-1);require(a.shape==b.shape,'Aligned feature pairs')
        lx=np.asarray(self.lex[a].multiply(self.lex[b]).sum(axis=1)).ravel()
        sem={k:np.mean([np.sum(e[a]*e[b],axis=1) for e in vs],axis=0) for k,vs in self.vec.items()}
        ta=[self.tokens[i] for i in a];tb=[self.tokens[i] for i in b];inter=np.array([len(x&y) for x,y in zip(ta,tb)],np.float32)
        j=inter/np.maximum(np.array([len(x|y) for x,y in zip(ta,tb)],np.float32),1.)
        contain=inter/np.maximum(np.array([len(x) for x in ta],np.float32),1.)
        rd=np.sum(self.rp[a]*self.rp[b],axis=1);ra=(self.rp[a].argmax(axis=1)==self.rp[b].argmax(axis=1)).astype(np.float32)
        return np.column_stack([lx,sem['parent'],sem['ordinary'],sem['hard'],rd,ra,j,contain,self.rp[a].max(axis=1),self.rp[b].max(axis=1)]).astype(np.float32)
    def exact(self,a,b):
        # Whole normalized token/phrase match: short language codes cannot
        # match arbitrary substrings inside a word.
        return np.array([bool(re.search(r'(?<!\w)'+re.escape(self.norms[i])+r'(?!\w)',self.norms[j])) for i,j in zip(a,b)],np.float32)

def proposals(c):
    pos=c['candidates'][c['target']];items=[(c['target'],c['answer'],1,'supported')]
    # Wrong answer in genuine distractor sentence; not a fabricated assertion.
    if pos['otherKey']!=c['answerKey'] and norm(pos['otherAnswer'])!=norm(c['answer']):
        items.append((c['target'],pos['otherAnswer'],0,'rivalInContext'))
    alt=[(i,x) for i,x in enumerate(c['candidates']) if i!=c['target'] and norm(x['answer'])!=norm(c['answer']) and norm(x['answer'])!=norm(pos['otherAnswer'])]
    if alt:items.append((c['target'],alt[0][1]['answer'],0,'rivalElsewhere'))
    # A true answer may still lack supporting evidence in a wrong document.
    miss=next(i for i in range(len(c['candidates'])) if i!=c['target'])
    items.append((miss,c['answer'],0,'wrongEvidence'))
    return items

def case_texts(cases):
    for c in cases:
        yield c['question']
        for d in c['candidates']:
            yield from d['sentences']
        for _,answer,_,_ in proposals(c):yield answer

def pair_bank(cases,models,relation,bank=None):
    if bank is None:bank=Bank(case_texts(cases),models,relation)
    n=len(cases);k=len(cases[0]['candidates']);require(all(len(c['candidates'])==k and all(len(d['sentences'])==2 for d in c['candidates']) for c in cases),'Evaluation candidate shape')
    q=bank.ix([c['question'] for c in cases]);s=bank.ix([s for c in cases for d in c['candidates'] for s in d['sentences']]).reshape(n,k,2)
    fs=bank.similarities(np.repeat(q,k*2),s.reshape(-1)).reshape(n,k,2,-1)
    return bank,q,s,fs

def partition_verifier(rows):
    require(all(t['split']=='verifier' for t in rows),'Verifier split only')
    groups=collections.defaultdict(list)
    for t in rows:groups[t['group']].append(t)
    a=[];b=[];count=collections.Counter()
    for g,rs in sorted(groups.items(),key=lambda x:(-len(x[1]),stable('ranker:'+x[0]))):
        dest=a if count[(rs[0]['domain'],'a')]<=count[(rs[0]['domain'],'b')] else b
        dest.extend(rs);count[(rs[0]['domain'],'a' if dest is a else 'b')]+=len(rs)
    require(a and b and {t['domain'] for t in a}=={t['domain'] for t in b},'Ranker/verifier partition')
    return a,b

def fit_ranker(cases,features):
    # Sentence support labels are used only as training targets.
    require(cases and all(c['split']=='verifier' for c in cases),'Ranker development split only')
    y=np.zeros(features.shape[:3],np.int32)
    for i,c in enumerate(cases):
        j=c['target'];d=c['candidates'][j];y[i,j,d['sentences'].index(d['primary'])]=1
    return fit_binary(features.reshape(-1,features.shape[-1]),y.reshape(-1))

def sentence_scores(fs,variant,ranker):
    if variant=='hybrid':return binary_predict(ranker,fs.reshape(-1,fs.shape[-1])).reshape(fs.shape[:3])
    return fs[:,:,:,VARIANTS.index(variant)]

def retrieval_rows(cases,fs,ss):
    n,k,_=ss.shape;ds=ss.max(axis=2);bi=ss.argmax(axis=2);out=[]
    for i,c in enumerate(cases):
        for missing in (False,True):
            available=[j for j in range(k) if not(missing and j==c['target'])]
            ordered=sorted(available,key=lambda j:(-float(ds[i,j]),j));j=ordered[0];j2=ordered[1];best=int(bi[i,j]);s=float(ds[i,j]);margin=s-float(ds[i,j2])
            values=ds[i,available];feature=[s,margin,float(values.mean()),float(values.std()),float(ss[i,j,1-best]),*map(float,fs[i,j,best]),float(c['ql']==c['dl'])]
            out.append(dict(id=c['id']+(':missing' if missing else ':present'),split=c['split'],group=c['group'],entity=c['entity'],domain=c['domain'],relation=c['relation'],direction=c['ql']+'->'+c['dl'],missing=missing,selected=c['candidates'][j]['id'],target=None if missing else c['candidates'][c['target']]['id'],correct=not missing and j==c['target'],rank=None if missing else ordered.index(c['target'])+1,score=s,margin=margin,features=feature))
    return out

def pair_features(cases,bank,sindices,fs,ss):
    # Only question, proposed answer, language match and sentence features
    # are consumed. Labels/answerKeys are used outside this function for eval.
    meta=[];ai=[];di=[];qf=[];sf=[];same=[]
    for i,c in enumerate(cases):
        for j,answer,y,kind in proposals(c):
            best=int(ss[i,j].argmax());other=1-best
            ai.extend([bank.index[answer]]*2);di.extend([int(sindices[i,j,best]),int(sindices[i,j,other])])
            qf.append([*map(float,fs[i,j,best]),*map(float,fs[i,j,other])]);sf.append([float(ss[i,j,best]),float(ss[i,j,other])]);same.append(float(c['ql']==c['dl']))
            meta.append(dict(id=c['id']+':'+kind,split=c['split'],group=c['group'],domain=c['domain'],direction=c['ql']+'->'+c['dl'],kind=kind,label=y,answer=answer,document=c['candidates'][j]['id']))
    sim=bank.similarities(ai,di).reshape(len(meta),2,-1);exact=bank.exact(ai,di).reshape(len(meta),2)
    features=np.column_stack([np.asarray(qf),np.asarray(sf),sim[:,0],sim[:,1],exact,np.asarray(same)]).astype(np.float32)
    return meta,features

def accepted_rows(rows,vm,policy):
    probs=binary_predict(vm,[x['features'] for x in rows]);out=[]
    for x,p in zip(rows,probs):out.append({**{k:v for k,v in x.items() if k!='features'},'probability':float(p),'accepted':bool(p>=policy['threshold'] and x['margin']>=policy['margin'])})
    return out
def uncertainty(rows,accepted_key='accepted',wrong=lambda x:not x['correct']):
    groups={x['group'] for x in rows if x[accepted_key]};errors={x['group'] for x in rows if x[accepted_key] and wrong(x)};n=len(groups);e=len(errors)
    return dict(acceptedGroups=n,errorGroups=e,diagnosticUpper95=float(beta.ppf(.95,e+1,n-e)) if n and e<n else 1.)
def retrieval_metrics(rows):
    p=[x for x in rows if not x['missing']];missing=[x for x in rows if x['missing']]
    return dict(records=len(rows),answerable=len(p),unsupported=len(missing),top1=sum(x['rank']==1 for x in p),top3=sum(x['rank']<=3 for x in p),mrr=float(np.mean([1/x['rank'] for x in p])),correctAccepted=sum(x['accepted'] and x['correct'] for x in rows),wrongAccepted=sum(x['accepted'] and not x['correct'] for x in rows),falseAbstentions=sum(not x['accepted'] for x in p),correctAbstentions=sum(not x['accepted'] for x in missing),**uncertainty(rows))
def calibrate(rows,vm):
    require(rows and all(x['split']=='calibration' for x in rows),'Calibration split only')
    prob=binary_predict(vm,[x['features'] for x in rows]);correct=np.array([x['correct'] for x in rows]);m=np.array([x['margin'] for x in rows]);grid=[]
    for t in THRESHOLDS:
        for margin in MARGINS:
            ok=(prob>=t)&(m>=margin);grid.append(dict(threshold=t,margin=margin,correct=int((ok&correct).sum()),wrong=int((ok&~correct).sum())))
    best=max((r for r in grid if r['wrong']==0),key=lambda r:(r['correct'],r['threshold'],r['margin']))
    return {k:best[k] for k in ('threshold','margin')},grid
def pair_out(meta,x,vm,threshold):
    p=binary_predict(vm,x)
    return [{**r,'probability':float(v),'accepted':bool(v>=threshold)} for r,v in zip(meta,p)]
def pair_metrics(rows):
    pos=[r for r in rows if r['label']==1];neg=[r for r in rows if r['label']==0];rivals=[r for r in neg if r['kind']=='rivalInContext']
    return dict(records=len(rows),supported=len(pos),unsupported=len(neg),correctAccepted=sum(r['accepted'] for r in pos),wrongAccepted=sum(r['accepted'] for r in neg),falseAbstentions=sum(not r['accepted'] for r in pos),rivalInContext=len(rivals),rivalFalseAccepted=sum(r['accepted'] for r in rivals),rawCorrectAtHalf=sum((r['probability']>=.5)==bool(r['label']) for r in rows),**uncertainty(rows,wrong=lambda r:r['label']==0))
def calibrate_pair(meta,x,vm):
    require(meta and all(r['split']=='calibration' for r in meta),'Claim calibration split only')
    p=binary_predict(vm,x);y=np.array([r['label'] for r in meta],bool);grid=[]
    for t in PAIR_THRESHOLDS:
        pred=p>=t;grid.append(dict(threshold=t,correct=int((pred&y).sum()),wrong=int((pred&~y).sum())))
    best=max((r for r in grid if r['wrong']==0),key=lambda r:(r['correct'],r['threshold']))
    return best['threshold'],grid

def grouped(rows,func,field):
    keys=sorted({r[field] for r in rows});return {k:func([r for r in rows if r[field]==k]) for k in keys}

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--fit',type=Path,required=True);a.add_argument('--output',type=Path,required=True);args=a.parse_args()
    require(audit()==json.loads((DIR/'audit.json').read_text()),'Pinned audit');args.output.mkdir(parents=True,exist_ok=False)
    fit=json.loads((args.fit/'fit.json').read_text());models,relation=load_models(args.fit,fit);parts=splits();rankrows,verrows=partition_verifier(parts['verifier'])
    report=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,audit=audit(),fit=fit,rankerSplit=dict(entities=len(rankrows),groups=len({t['group'] for t in rankrows}),sha256=digest(rankrows)),verifierSplit=dict(entities=len(verrows),groups=len({t['group'] for t in verrows}),sha256=digest(verrows)),variants={})
    rcs=list(evaluation_cases(rankrows,'verifier'));_,_,_,rfs=pair_bank(rcs,models,relation);ranker=fit_ranker(rcs,rfs);report['ranker']=save_binary(args.output/'ranker.npz',ranker)
    vcs=list(evaluation_cases(verrows,'verifier'));vb,vq,vs,vfs=pair_bank(vcs,models,relation)
    ccs=list(evaluation_cases(parts['calibration'],'calibration'));cb,cq,cs,cfs=pair_bank(ccs,models,relation)
    locked={}
    for variant in VARIANTS:
        vss=sentence_scores(vfs,variant,ranker);vr=retrieval_rows(vcs,vfs,vss);vm=fit_binary([x['features'] for x in vr],[int(x['correct']) for x in vr]);vp,vx=pair_features(vcs,vb,vs,vfs,vss);pm=fit_binary(vx,[r['label'] for r in vp])
        vmmeta=save_binary(args.output/f'{variant}-retrieval.npz',vm);pmmeta=save_binary(args.output/f'{variant}-claim.npz',pm)
        css=sentence_scores(cfs,variant,ranker);cr=retrieval_rows(ccs,cfs,css);policy,grid=calibrate(cr,vm);cp,cx=pair_features(ccs,cb,cs,cfs,css);pt,pgrid=calibrate_pair(cp,cx,pm)
        report['variants'][variant]=dict(retrievalVerifier=vmmeta,claimVerifier=pmmeta,policy=policy,claimThreshold=pt,calibration=retrieval_metrics(accepted_rows(cr,vm,policy)),claimCalibration=pair_metrics(pair_out(cp,cx,pm,pt)),grid=grid,claimGrid=pgrid)
        locked[variant]=(vm,pm,policy,pt);print('XSUS_DOMAIN_LOCK '+json.dumps(dict(variant=variant,policy=policy,claimThreshold=pt,calibration=report['variants'][variant]['calibration'])),flush=True)
    for split in ('challenge','sourceChallenge'):
        cases=list(evaluation_cases(parts[split],split));bank,q,s,fs=pair_bank(cases,models,relation)
        detail={}
        for variant in VARIANTS:
            vm,pm,policy,pt=locked[variant];ss=sentence_scores(fs,variant,ranker);rr=accepted_rows(retrieval_rows(cases,fs,ss),vm,policy);pp,px=pair_features(cases,bank,s,fs,ss);pr=pair_out(pp,px,pm,pt)
            v=report['variants'][variant];v[split]=dict(retrieval=retrieval_metrics(rr),retrievalByDirection=grouped(rr,retrieval_metrics,'direction'),retrievalByDomain=grouped(rr,retrieval_metrics,'domain'),claim=pair_metrics(pr),claimByDirection=grouped(pr,pair_metrics,'direction'))
            detail[variant]=dict(retrieval=rr,claims=pr);print('XSUS_DOMAIN_CHALLENGE '+json.dumps(dict(split=split,variant=variant,retrieval=v[split]['retrieval'],claim=v[split]['claim'])),flush=True)
        (args.output/f'{split}-predictions.json').write_text(json.dumps(detail,ensure_ascii=False,separators=(',',':'))+'\n')
    report['notes']='All policies locked before both challenges. Four genuine candidate documents per case, three after removing supporting evidence. Two true source-snapshot sentences per document. Claims refer to evidence support, never to general factual truth. Source challenge introduces unseen city relations and unreviewed translation templates; no promotion.'
    (args.output/'summary.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print('XSUS_DOMAIN_EVAL_COMPLETE',flush=True)
if __name__=='__main__':main()
