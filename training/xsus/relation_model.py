"""Text-only relation classifier and local candidate-to-evidence binding."""
import collections,re,math
import numpy as np
from scipy import sparse
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from grounding_data import require
from alignment_model import content,fit_head,score
from contrast_model import fit_contrast_mlp,contrast_score,mlp_shapes
from scope_model import safe_save,safe_load,linear_shapes
from relation_cards import RELATIONS,card_lines
HASH=8192
DIM=30

def vectors(texts):
    c=HashingVectorizer(analyzer='char',ngram_range=(3,5),n_features=HASH,alternate_sign=False,norm='l2',dtype=np.float32).transform(texts)
    w=HashingVectorizer(analyzer='word',ngram_range=(1,2),n_features=HASH,alternate_sign=False,norm='l2',dtype=np.float32,token_pattern=r'(?u)\b\w+\b').transform(texts)
    return c,w
def rel_matrix(texts):
    c,w=vectors(texts);return sparse.hstack([c,w],format='csr',dtype=np.float32)
def rel_text(r):
    if r['kind']=='query':return r['text']
    lines=card_lines(r['text']);require(len(lines)==1,'Single evidence line');return lines[0][2]
def fit_relation(rows):
    require(rows and all(r['split']=='train' for r in rows),'Relation fit split')
    texts=[rel_text(r) for r in rows];y=np.asarray([RELATIONS.index(r['relation']) for r in rows],int)
    require(set(y)==set(range(len(RELATIONS))),'Relation classes')
    model=LogisticRegression(C=3.,max_iter=400,class_weight='balanced',random_state=826).fit(rel_matrix(texts),y)
    require(np.array_equal(model.classes_,np.arange(len(RELATIONS))),'Class order')
    return dict(coef=model.coef_.astype(np.float32),bias=model.intercept_.astype(np.float32))
def rel_shapes():return dict(coef=(len(RELATIONS),HASH*2),bias=(len(RELATIONS),))
def rel_probs(model,x):
    z=np.asarray(x@model['coef'].T+model['bias']);z-=z.max(axis=1,keepdims=True)
    e=np.exp(z);return e/e.sum(axis=1,keepdims=True)
def idf_fit(rows):
    require(rows and all(r['split']=='train' for r in rows),'IDF fit split')
    d=collections.Counter()
    for r in rows:d.update(set(content(rel_text(r))))
    n=len(rows);return {k:float(math.log((n+1)/(v+1))+1) for k,v in sorted(d.items())}
def weighted(q,s,idf):
    a=set(content(q));b=set(content(s));w=lambda x:idf.get(x,1.)
    return sum(w(x) for x in a&b)/max(1.,sum(w(x) for x in a))

class CardBank:
    def __init__(self,rows,relation,idf):
        self.rows=rows;self.idf=idf;self.cache={};docs={}
        texts=[]
        for r in rows:
            require(isinstance(r['question'],str) and 0<len(r['question'])<=500 and r['question'].strip() and isinstance(r['answer'],str) and 0<len(r['answer'])<=95,'Text input bounds')
            p=r['passage']
            if p not in docs:docs[p]=card_lines(p)
            texts.append(r['question']);texts.extend(t[2] for t in docs[p])
        self.docs=docs;self.texts=list(dict.fromkeys(texts));self.ids={t:i for i,t in enumerate(self.texts)}
        self.c,self.w=vectors(self.texts);self.pr=rel_probs(relation,sparse.hstack([self.c,self.w],format='csr'))
    def info(self,q,p):
        key=(q,p)
        if key in self.cache:return self.cache[key]
        ss=self.docs[p];qi=self.ids[q];qp=self.pr[qi]
        if not ss:
            z=None;self.cache[key]=z;return z
        ii=np.array([self.ids[s[2]] for s in ss],int);qi_arr=np.full(len(ii),qi,int)
        char=np.asarray(self.c[qi_arr].multiply(self.c[ii]).sum(axis=1)).ravel()
        word=np.asarray(self.w[qi_arr].multiply(self.w[ii]).sum(axis=1)).ravel()
        wt=np.asarray([weighted(q,s[2],self.idf) for s in ss],np.float32)
        rp=self.pr[ii];agreement=rp@qp;lex=.45*char+.25*word+.30*wt;both=.65*lex+.35*agreement
        hard=(rp.argmax(axis=1)==qp.argmax()).astype(np.float32)
        result=(ss,qp,rp,lex,agreement,both,wt,hard);self.cache[key]=result;return result
    def features(self,r):
        q,p,a=r['question'],r['passage'],r['answer'];v=self.info(q,p)
        if v is None:return np.zeros(DIM,np.float32),False,0.,0.
        ss,qp,rp,lex,agree,both,wt,hard=v;mask=np.asarray([s[1]==a for s in ss],bool);n=len(ss)
        def stat(x):
            best=float(x.max());anchor=float(x[mask].max()) if mask.any() else 0.
            return [best,anchor,best-anchor,float((x>anchor+1e-7).mean())]
        f=[float(mask.any()),float(mask.mean()),min(n,12)/12,min(len(a),95)/95,
           *stat(lex),*stat(agree),*stat(both),*stat(wt),*stat(hard),
           float(qp.max()),float(-np.sum(qp*np.log(np.maximum(qp,1e-8)))),
           float(rp[mask].max()) if mask.any() else 0.,float(lex.mean()),float(agree.mean()),float(both.mean())]
        require(len(f)==DIM,'Card feature dimension')
        # Lexical and learned-relation heuristics use relative score to the
        # best evidence line, not arbitrary occurrence anywhere in a card.
        baseline=stat(lex)[1]/max(.0001,stat(lex)[0]);heuristic=stat(both)[1]/max(.0001,stat(both)[0])
        return np.asarray(f,np.float32),bool(mask.any()),float(baseline),float(heuristic)
    def batch(self):
        x=[self.features(r) for r in self.rows]
        return np.array([a[0] for a in x],np.float32),np.array([a[1] for a in x],bool),np.array([a[2] for a in x],np.float32),np.array([a[3] for a in x],np.float32)

def fit_heads(x,y,pairs):
    linear=fit_head(x,y);ms=[];tr={}
    for seed in (826,1826):
        m,trace=fit_contrast_mlp(x,y,pairs,seed=seed,epochs=140);ms.append(m);tr[str(seed)]=trace
    return linear,ms,tr
def head_scores(model,x,eligible,lex,heur):
    m=np.mean([contrast_score(z,x) for z in model['mlps']],axis=0)
    return {'span-only':eligible.astype(np.float32),'lexical-anchor':lex,'relation-heuristic':heur,'linear-binding':score(model['linear'],x),'contrastive-binding':m}
