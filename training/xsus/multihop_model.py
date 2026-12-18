"""Research-only leaf ranker and multi-premise inference-step verifier."""
import copy
import numpy as np
from grounding_data import require
from contextual_data import norm,stable
from alignment_model import content,fit_head,score
from multilingual_semantic_model import hashtext,encode
from multihop_data import graph
LEAF_DIM=14
STEP_DIM=24
class Bank:
    def __init__(self,encoder,texts):
        self.texts=list(dict.fromkeys(texts));self.lookup={t:i for i,t in enumerate(self.texts)}
        self.lex=hashtext(self.texts);self.sem=encode(encoder,self.texts,['en']*len(self.texts))
        self.l=np.asarray((self.lex@self.lex.T).toarray(),np.float32)
        self.s=np.clip(self.sem@self.sem.T,0,1)
        self.words=[set(content(t)) for t in self.texts]
    def ix(self,t):return self.lookup[t]
    def similarity(self,a,b):return float(.7*self.l[self.ix(a),self.ix(b)]+.3*self.s[self.ix(a),self.ix(b)])
def bank_for(m,r):
    return Bank(m,[r['question'],r['hypothesis'],*r['facts'].values(),*[s['claim'] for s in r['steps']]])
def ratio(a,b):return len(a&b)/max(1,len(a))
def leaf_features(bank,question,hypothesis,texts):
    idx=[bank.ix(t) for t in texts];h=bank.ix(hypothesis);q=bank.ix(question)
    L=bank.l;S=bank.s;hl=L[h,idx];hs=S[h,idx];ql=L[q,idx];qs=S[q,idx]
    rel=.65*hl+.35*hs
    links=.65*L[np.ix_(idx,idx)]+.35*S[np.ix_(idx,idx)]
    np.fill_diagonal(links,0)
    bridge=links*rel[None,:]
    words=[bank.words[i] for i in idx];hw=bank.words[h];qw=bank.words[q]
    f=np.column_stack([hl,hs,ql,qs,rel,bridge.max(axis=1),bridge.mean(axis=1),links.max(axis=1),
        [ratio(hw,w) for w in words],[ratio(w,hw) for w in words],[ratio(qw,w) for w in words],[ratio(w,qw) for w in words],
        [len(w)/60 for w in words],.7*rel+.3*bridge.max(axis=1)]).astype(np.float32)
    require(f.shape==(len(texts),LEAF_DIM) and np.isfinite(f).all(),'Leaf features')
    return f,rel
def step_features(bank,premises,claim):
    require(1<=len(premises)<=8,'Step arity')
    ix=[bank.ix(t) for t in premises];j=bank.ix(claim);l=bank.l[j,ix];s=bank.s[j,ix]
    cw=bank.words[j];pw=[bank.words[k] for k in ix];union=set.union(*pw)
    # Similarity of combined premises and conclusion, and bridge consistency.
    avg=bank.sem[ix].mean(axis=0);sem=float(bank.sem[j]@avg/max(np.linalg.norm(avg),1e-8))
    ls=bank.lex[ix].sum(axis=0);from scipy.sparse import csr_matrix
    ls=csr_matrix(ls);lex=float((ls@bank.lex[j].T).toarray()[0,0]/max(np.sqrt(ls.multiply(ls).sum()),1e-8))
    if len(ix)>1:
        a,b=np.triu_indices(len(ix),1);lp=bank.l[np.array(ix)[a],np.array(ix)[b]];sp=bank.s[np.array(ix)[a],np.array(ix)[b]]
        bridge=[lp.max(),lp.mean(),lp.min(),sp.max(),sp.mean(),sp.min()]
        contributions=[ratio(cw,w-set.union(*(pw[k] for k in range(len(pw)) if k!=i))) for i,w in enumerate(pw)]
    else:bridge=[0.]*6;contributions=[ratio(cw,pw[0])]
    cover=ratio(cw,union);precision=ratio(union,cw)
    neg={'not','never','no','cannot','without'}
    # Token coverage is not entailment. No gold/IDs/position in features.
    f=np.array([l.max(),l.mean(),l.min(),s.max(),s.mean(),s.min(),lex,sem,cover,precision,
        max(ratio(cw,w) for w in pw),min(ratio(cw,w) for w in pw),max(contributions),min(contributions),
        *bridge,len(ix)/8,len(cw)/60,float(bool(cw&neg)==bool(union&neg)),float(any(norm(t)==norm(claim) for t in premises))],np.float32)
    require(f.shape==(STEP_DIM,) and np.isfinite(f).all(),'Step features')
    return f,float(.45*cover+.35*lex+.20*max(0.,sem))
def distractors(r):return sorted(set(r['facts'])-set(r['leaves']))
def substitute(bank,r,premises,claim,idx):
    # Deterministic closest distractor to the original premise. Neither
    # a fabricated external source nor independently annotated contradiction.
    other=[r['facts'][k] for k in distractors(r) if r['facts'][k] not in premises and norm(r['facts'][k])!=norm(claim)]
    if not other:return None
    d=max(other,key=lambda t:(bank.similarity(premises[idx],t),stable(t)))
    return tuple(d if i==idx else t for i,t in enumerate(premises))
def proof_variants(bank,r):
    """Fixed corruption recipes; positive source proof kept separately."""
    gold=r['steps'];out={'source':copy.deepcopy(gold)}
    # Replace one source leaf in one inference with a similar distractor.
    locations=[(i,j,k) for i,s in enumerate(gold) for j,k in enumerate(s['premises']) if k in r['facts']]
    i,j,k=min(locations,key=lambda t:stable(r['id']+str(t)))
    ds=[d for d in distractors(r) if d not in gold[i]['premises']]
    if ds:
        d=max(ds,key=lambda v:(bank.similarity(r['facts'][k],r['facts'][v]),stable(v)))
        a=copy.deepcopy(gold);a[i]['premises'][j]=d;out['leaf-swap']=a
    internal=[i for i,s in enumerate(gold) if s['target']!='hypothesis']
    if internal and ds:
        i=min(internal,key=lambda i:stable(r['id']+str(i)))
        d=max(ds,key=lambda v:(bank.similarity(gold[i]['claim'],r['facts'][v]),stable(v)))
        a=copy.deepcopy(gold);a[i]['claim']=r['facts'][d];out['bridge-swap']=a
    loc=[(i,j) for i,s in enumerate(gold) if len(s['premises'])>1 for j,k in enumerate(s['premises']) if k in r['facts']]
    if loc:
        i,j=min(loc,key=lambda t:stable(r['id']+str(t)));a=copy.deepcopy(gold);a[i]['premises'].pop(j);out['missing-premise']=a
    # Structural controls: unavailable intermediate and missing final node.
    a=copy.deepcopy(gold);a[0]['premises'][0]=a[0]['target'];out['cycle']=a
    out['no-root']=copy.deepcopy(gold[:-1])
    return out
def examples(bank,r):
    g=graph(r['facts'],r['steps'],r['hypothesis']);require(g is not None,'Source proof graph')
    for j,(p,c) in enumerate(g['values']):
        yield p,c,1,'annotated-step'
        i=int(stable(r['id']+str(j))[:8],16)%len(p)
        n=substitute(bank,r,p,c,i)
        if n is not None:yield n,c,0,'premise-swap'
        other=[r['facts'][k] for k in distractors(r) if norm(r['facts'][k])!=norm(c) and r['facts'][k] not in p]
        if other:
            z=max(other,key=lambda t:(bank.similarity(c,t),stable(t)));yield p,z,0,'claim-swap'
        if len(p)>1:yield tuple(t for k,t in enumerate(p) if k!=i),c,0,'missing-premise'
def fit(encoder,rows):
    require(rows and all(r['split']=='train' for r in rows),'Fit restricted to train')
    lx=[];ly=[];sx=[];sy=[];kinds={}
    for r in rows:
        b=bank_for(encoder,r);ids=sorted(r['facts']);f,_=leaf_features(b,r['question'],r['hypothesis'],[r['facts'][i] for i in ids])
        lx.extend(f);ly.extend(int(i in r['leaves']) for i in ids)
        for p,c,y,k in examples(b,r):
            v,_=step_features(b,p,c);sx.append(v);sy.append(y);kinds[k]=kinds.get(k,0)+1
    return dict(leaf=fit_head(np.asarray(lx),np.array(ly)),step=fit_head(np.asarray(sx),np.array(sy))),dict(records=len(rows),leafRows=len(ly),positiveLeaves=sum(ly),stepRows=len(sy),positiveSteps=sum(sy),stepKinds=kinds)
def proof_eval(encoder,facts,hypothesis,steps,head):
    g=graph(facts,steps,hypothesis)
    if g is None:return dict(structure=False,score=0.,baseline=0.,depth=0,steps=0)
    # Construct only from the proposed proof and supplied facts; no gold
    # intermediates, annotations or expected answer are supplied separately.
    bank=Bank(encoder,[hypothesis,*facts.values(),*[s['claim'] for s in steps]])
    feats=[];base=[]
    for p,c in g['values']:
        f,b=step_features(bank,p,c);feats.append(f);base.append(b)
    scores=score(head,np.asarray(feats))
    # Every step matters; the weakest score gates the proposed tree.
    return dict(structure=True,score=float(scores.min()),baseline=float(min(base)),depth=g['depth'],steps=len(scores))

def review_proof(encoder,head,facts,hypothesis,steps,threshold):
    """External candidate only. No truth certification or generation."""
    require(type(threshold) in (float,int) and np.isfinite(threshold) and threshold>0,'Locked threshold')
    result=proof_eval(encoder,facts,hypothesis,steps,head)
    reviewed=bool(result['structure'] and result['score']>=threshold)
    return dict(**result,decision='review-only' if reviewed else 'abstain',
                productionReady=False,sourceTruthVerified=False,generatedAnswer=None)
