"""Learned text alignment for controlled multilingual evidence cards.

Text-only scores cannot authenticate provenance. Explicit entity markers are
observable text, not gold record labels. The structured verifier is separate.
"""
import collections,re,math
import numpy as np
from scipy import sparse
from sklearn.linear_model import LogisticRegression
from grounding_data import require
from alignment_model import fit_head,score,content
from contrast_model import fit_contrast_mlp,contrast_score
from relation_model import rel_matrix,rel_probs,vectors,weighted,HASH
from relation_cards import card_lines
from proof_data import FIELDS,safe_key
MARK=re.compile(r'\[([^\[\]\r\n]{1,60})\]')
DIM=43
def marker(s):
    k=MARK.findall(s)
    return k[0] if len(k)==1 and safe_key(k[0]) else None
def strip_marker(s):return MARK.sub(' ',s)
def field_text(r):
    if r['kind']=='query':return strip_marker(r['text'])
    ls=card_lines(r['text']);require(len(ls)==1,'Field source line');return strip_marker(ls[0][2])
def fit_relation(rows):
    require(rows and all(r['split']=='train' for r in rows),'Training split')
    y=np.array([FIELDS.index(r['field']) for r in rows],int);require(set(y)==set(range(len(FIELDS))),'Field classes')
    t=[field_text(r) for r in rows];m=LogisticRegression(C=2.5,max_iter=400,class_weight='balanced',random_state=827).fit(rel_matrix(t),y)
    require(np.array_equal(m.classes_,np.arange(len(FIELDS))),'Class order')
    return dict(coef=m.coef_.astype(np.float32),bias=m.intercept_.astype(np.float32))
def field_shapes():return dict(coef=(len(FIELDS),HASH*2),bias=(len(FIELDS),))
def fit_idf(rows):
    require(rows and all(r['split']=='train' for r in rows),'IDF training split')
    d=collections.Counter()
    for r in rows:d.update(set(content(field_text(r))))
    return {k:float(math.log((len(rows)+1)/(v+1))+1) for k,v in sorted(d.items())}
def valid_text(q,p,a):
    return isinstance(q,str) and 1<=len(q)<=500 and bool(q.strip()) and isinstance(p,str) and len(p)<=3000 and isinstance(a,str) and 1<=len(a)<=95 and bool(a.strip())
class ProofBank:
    def __init__(self,rows,relation,idf):
        self.rows=rows;self.idf=idf;self.cache={};docs={};texts=[]
        for r in rows:
            q,p,a=r['question'],r['passage'],r['answer'];require(valid_text(q,p,a),'Text bounds')
            if p not in docs:docs[p]=card_lines(p)
            texts.append(strip_marker(q));texts.extend(strip_marker(s[2]) for s in docs[p])
        self.docs=docs;self.texts=list(dict.fromkeys(texts));self.ids={t:i for i,t in enumerate(self.texts)}
        self.c,self.w=vectors(self.texts);self.pr=rel_probs(relation,sparse.hstack([self.c,self.w],format='csr'))
    def info(self,q,p):
        key=(q,p)
        if key in self.cache:return self.cache[key]
        ss=self.docs[p];mk=marker(q)
        if not ss or not mk or any(marker(s[2]) is None for s in ss):
            self.cache[key]=None;return None
        nq=strip_marker(q);qi=self.ids[nq];qp=self.pr[qi];ss_clean=[strip_marker(s[2]) for s in ss]
        ii=np.array([self.ids[s] for s in ss_clean],int);qix=np.full(len(ii),qi,int);sp=self.pr[ii]
        ch=np.asarray(self.c[qix].multiply(self.c[ii]).sum(axis=1)).ravel()
        wd=np.asarray(self.w[qix].multiply(self.w[ii]).sum(axis=1)).ravel()
        wt=np.array([weighted(nq,s,self.idf) for s in ss_clean],np.float32)
        lexical=.50*ch+.20*wd+.30*wt;agreement=sp@qp
        same=np.array([marker(s[2])==mk for s in ss],bool);hard=(sp.argmax(axis=1)==qp.argmax())&same
        # Both endpoints are text-derived: exact subject marker and learned
        # field distribution. Low confidence or multiple possible matching
        # target lines are never treated as proof.
        combined=np.where(same,.65*agreement+.35*lexical,0.).astype(np.float32)
        v=(ss,qp,sp,lexical,agreement,same,hard,combined,wt);self.cache[key]=v;return v
    def features(self,r):
        q,p,a=r['question'],r['passage'],r['answer'];v=self.info(q,p)
        if v is None:return np.zeros(DIM,np.float32),False,False,0.,0.
        ss,qp,sp,lex,ag,same,hard,combined,wt=v;mask=np.array([s[1]==a for s in ss],bool);local=mask&same;anchor=mask&hard
        def mx(t,m):return float(t[m].max()) if m.any() else 0.
        def stat(t):
            best=mx(t,same);value=mx(t,local)
            return [best,value,best-value,float((same&(t>value+1e-7)).sum())/max(1,int(same.sum()))]
        s=int(same.sum());h=int(hard.sum());ls=int(local.sum());matching=int(anchor.sum())
        best=mx(combined,same);selected=mx(combined,local);other=mx(combined,same&~local)
        lexical_keyed=mx(lex,local)/max(.0001,mx(lex,same))
        heuristic=selected/max(.0001,best)
        f=[float(mask.any()),float(local.any()),float(anchor.any()),len(ss)/12,s/12,h/12,ls/12,matching/12,float(h==1),float(h>1),float(s==0),float(ls==0),min(len(a),95)/95,
           *stat(lex),*stat(ag),*stat(combined),*stat(wt),
           float(qp.max()),float(-np.sum(qp*np.log(np.maximum(qp,1e-8)))),mx(sp.max(axis=1),local),mx(sp.max(axis=1),same),
           best,selected,other,best-other,selected-other,lexical_keyed,heuristic,float(mask.mean()),float(local.mean()),float(anchor.mean())]
        require(len(f)==DIM,'Feature dimension')
        # Text eligibility: one predicted target-field line, exact identifier,
        # literal candidate on that line. This cannot authenticate a source.
        return np.asarray(f,np.float32),bool(mask.any()),bool(h==1 and matching==1),float(lexical_keyed),float(heuristic)
    def batch(self):
        rr=[self.features(r) for r in self.rows];return np.array([a[0] for a in rr],np.float32),np.array([a[1] for a in rr],bool),np.array([a[2] for a in rr],bool),np.array([a[3] for a in rr],np.float32),np.array([a[4] for a in rr],np.float32)
def fit_heads(x,y,pairs):
    require(x.shape[1]==DIM,'Fit feature dimension');linear=fit_head(x,y);mlps=[];trace={}
    for seed in (827,1827):
        m,t=fit_contrast_mlp(x,y,pairs,seed=seed,epochs=140);mlps.append(m);trace[str(seed)]=t
    return linear,mlps,trace
def scores(m,rows):
    x,e,hard,lex,h=ProofBank(rows,m['relation'],m['idf']).batch()
    lin=score(m['linear'],x);mlp=np.mean([contrast_score(z,x) for z in m['mlps']],axis=0)
    return {'span-only':(e.astype(np.float32),e),'keyed-lexical':(lex,e),'keyed-field':(h,e),'linear':(lin,e),'contrastive':(mlp,e),'guarded-contrastive':(mlp,hard)},hard
def predict(model,policy,question,passage,candidate):
    if not valid_text(question,passage,candidate):return dict(experimental=True,productionReady=False,sourceTruthVerified=False,snapshotRecordVerified=False,decision='abstain',reason='text-bounds',score=None,generatedAnswer=None,evidenceCandidate=None)
    ps,_=scores(model,[dict(question=question,passage=passage,answer=candidate)]);p,e=ps['guarded-contrastive'];s=float(p[0]);ok=bool(e[0] and s>=policy['strict'])
    return dict(experimental=True,productionReady=False,sourceTruthVerified=False,snapshotRecordVerified=False,decision='review-only' if ok else 'abstain',reason='text-alignment-only' if ok else 'insufficient-text-alignment',score=s,generatedAnswer=None,evidenceCandidate=candidate if ok else None)
