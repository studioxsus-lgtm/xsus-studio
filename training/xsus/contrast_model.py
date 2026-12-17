"""Train-only same-passage human contrastive answerability heads (CPU).
The answerability feature boundary excludes candidate answers and gold offsets.
"""
import collections,math,re
import numpy as np
from scipy import sparse
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from grounding_data import require
from alignment_model import FeatureBank,content,tokens,grams,trigrams,types,shape,score,ratio,match,Q_DIM
from scope_model import sigmoid,safe_save,safe_load,linear_shapes

HASH=8192
HIDDEN=32
EXTRA_DIM=37
DIM=Q_DIM+EXTRA_DIM
NEG=set("not no never neither none without n't pas jamais aucun nuk asnjë pa".split())
SUPER=set("first last most least largest smallest earliest latest highest lowest longest shortest best worst only premier dernier plus moins i parë fundit vetëm".split())
def stem(t):
    # Transparent light English normalisation; not a multilingual parser.
    if len(t)>5 and t.endswith('ies'):return t[:-3]+'y'
    for s in ('ing','ed','es','s'):
        if len(t)-len(s)>=4 and t.endswith(s):return t[:-len(s)]
    return t

def soft_sets(q,s,idf):
    a=content(q);b=content(s);qa=set(a);sb=set(b);stems={stem(t) for t in sb}
    soft={t for t in qa if stem(t) in stems}
    missing=qa-soft
    weight=lambda x:idf.get(x,1.)
    total=sum(weight(t) for t in qa)
    return [ratio(sum(weight(t) for t in soft),total),ratio(len(soft),len(qa)),ratio(sum(weight(t) for t in missing),total),min(len(missing),20)/20,float(bool(missing))],missing,soft

def proper(t):
    ws=re.findall(r'[^\W_]+',t,re.UNICODE)
    return {w.casefold() for i,w in enumerate(ws) if i>0 and w[0].isupper() and len(w)>1}
def numeric(t):return set(re.findall(r'\b\d+(?:[.,]\d+)?\b',t))
def signal(q,s,idf):
    ss,_,_=soft_sets(q,s,idf);a=set(content(q));b=set(content(s));qn=numeric(q);sn=numeric(s);qp=proper(q);sp=proper(s)
    qt=types(q);sh=shape(s);qr=set(tokens(q));sr=set(tokens(s))
    f=[*ss,match(grams(content(q)),grams(content(s))),match(trigrams(q),trigrams(s)),
       float(bool(qn)),ratio(len(qn&sn),len(qn)),float(bool(qn-sn)),
       ratio(len(qp&sp),len(qp)),float(bool(qp-sp)),float(bool(qp)),
       float(bool(qr&NEG)),float(bool(sr&NEG)),float(bool((qr&NEG) and not (sr&NEG))),
       float(bool(qr&SUPER)),float(bool(sr&SUPER)),float(bool(qr&SUPER and not sr&SUPER)),
       qt[0]*max(sh[0],sh[1]),qt[1]*sh[2],qt[2]*sh[2],qt[3]*sh[0]]
    require(len(f)==23,'Evidence signal dimensions')
    return np.asarray(f,np.float32)
class ContrastBank:
    def __init__(self,ranker):
        self.base=FeatureBank(ranker);self.idf=ranker[0];self.cache={}
    def features(self,q,p):
        key=(q,p)
        if key in self.cache:return self.cache[key]
        seg,x,scores,qf=self.base.query(q,p);ss=[t for _,_,t in seg]
        # Top sentence by learned weak localisation score, not gold.
        ix=int(np.argmax(scores));best=ss[ix]
        d=signal(q,p,self.idf);top=signal(q,best,self.idf)
        # 23 top features + selected 8 document-wide fields + 6
        # sentence agreement fields, plus the 21 VIII.24 query features.
        allsig=np.stack([signal(q,s,self.idf) for s in ss])
        combined=np.concatenate([qf,top,d[[0,1,2,3,7,9,10,11]],np.array([
            float(allsig[:,0].max()),float(allsig[:,0].mean()),float(allsig[:,0].max()-top[0]),
            float(allsig[:,10].max()),float(allsig[:,19:23].sum(axis=1).max()),float(x[ix,0])],np.float32)])
        require(combined.shape==(DIM,) and np.isfinite(combined).all(),'Rich answerability features')
        _,missing,matched=soft_sets(q,best,self.idf)
        # Relative residual tokens are text evidence; no candidate fields.
        result=combined,dict(question=q,residual=' '.join(sorted(missing)),matched=' '.join(sorted(matched)),sentence=best)
        self.cache[key]=result;return result
    def batch(self,rows):
        f=[];texts=[]
        for r in rows:
            x,t=self.features(r['question'],r['passage']);f.append(x);texts.append(t)
        return np.asarray(f,np.float32),texts

def sparse_matrix(texts,context):
    ch=HashingVectorizer(analyzer='char',ngram_range=(3,5),n_features=HASH,alternate_sign=False,norm='l2',dtype=np.float32)
    wd=HashingVectorizer(analyzer='word',ngram_range=(1,2),n_features=HASH,alternate_sign=False,norm='l2',dtype=np.float32,token_pattern=r'(?u)\b\w+\b')
    q=[x['question'] for x in texts];m=[ch.transform(q),wd.transform(q)]
    if context:
        m.extend([wd.transform([x['residual'] for x in texts]),wd.transform([x['matched'] for x in texts]),ch.transform([x['sentence'] for x in texts])])
    return sparse.hstack(m,format='csr',dtype=np.float32)
def sparse_dims(context):return HASH*(5 if context else 2)
def sparse_fit(x,y,pairlist=None):
    if pairlist:
        a=np.array([p[0] for p in pairlist],int);b=np.array([p[1] for p in pairlist],int)
        dx=x[a]-x[b];w=np.array([1.+p[2] for p in pairlist],np.float32)
        # Symmetric pairwise examples plus unary supervision. Normalize total
        # pair weight to the number of unary examples.
        w*=len(y)/(2*w.sum())
        z=sparse.vstack([x,dx,-dx],format='csr');yy=np.concatenate([y,np.ones(len(a)),np.zeros(len(b))]);weights=np.concatenate([np.ones(len(y)),w,w])
    else:z=x;yy=y;weights=np.ones(len(y))
    m=LogisticRegression(C=2.,max_iter=500,random_state=825).fit(z,yy,sample_weight=weights)
    return dict(coef=m.coef_[0].astype(np.float32),bias=m.intercept_.astype(np.float32))
def sparse_score(m,x):return sigmoid(np.asarray(x@m['coef']+m['bias'][0]).ravel())
def sparse_shapes(context):return dict(coef=(sparse_dims(context),),bias=(1,))

def mlp_shapes(n=DIM):return dict(mean=(n,),scale=(n,),w1=(n,HIDDEN),b1=(HIDDEN,),w2=(HIDDEN,),b2=(1,))
def initialise(x,seed):
    rng=np.random.default_rng(seed);n=x.shape[1]
    return dict(mean=x.mean(axis=0).astype(np.float32),scale=np.maximum(x.std(axis=0),.02).astype(np.float32),w1=rng.normal(0,.14,(n,HIDDEN)).astype(np.float32),b1=np.zeros(HIDDEN,np.float32),w2=rng.normal(0,.14,HIDDEN).astype(np.float32),b2=np.zeros(1,np.float32))
def forward(m,x):
    z=np.clip((x-m['mean'])/m['scale'],-12,12);h=np.tanh(z@m['w1']+m['b1']);v=h@m['w2']+m['b2'][0]
    return z,h,v
def pairwise_loss_grad(m,x,y,pairlist,strength=1.):
    z,h,v=forward(m,x);y=np.asarray(y,np.float32)
    require(len(x)==len(y) and len(pairlist)>0,'Contrastive rows')
    a=np.asarray([p[0] for p in pairlist],np.int32);b=np.asarray([p[1] for p in pairlist],np.int32)
    w=np.asarray([1.+p[2] for p in pairlist],np.float32);w/=w.sum()
    # Actual joint objective: unary logistic NLL and same-passage pairwise
    # logistic NLL on shared logits. Float-safe stable softplus.
    unary=float(np.mean(np.logaddexp(0.,v)-y*v));diff=v[a]-v[b]
    pair=float(np.sum(w*np.logaddexp(0.,-diff)));d=(sigmoid(v)-y)/len(y)
    delta=strength*w*(sigmoid(diff)-1.)
    np.add.at(d,a,delta);np.add.at(d,b,-delta)
    dh=d[:,None]*m['w2'][None,:]*(1-h*h)
    g=dict(w1=z.T@dh,b1=dh.sum(axis=0),w2=h.T@d,b2=np.array([d.sum()],np.float32))
    return unary+strength*pair,(unary,pair),g
def fit_contrast_mlp(x,y,pairlist,seed=825,epochs=180):
    x=np.asarray(x,np.float32);y=np.asarray(y,np.float32)
    require(x.ndim==2 and len(x)==len(y) and set(y)=={0.,1.} and 1<=epochs<=300,'Contrastive fit data')
    require(all(0<=a<len(y) and 0<=b<len(y) and y[a]==1 and y[b]==0 and 0<=sim<=1 for a,b,sim in pairlist),'Pair label contract')
    m=initialise(x,seed);keys=('w1','b1','w2','b2');mm={k:np.zeros_like(m[k]) for k in keys};vv={k:np.zeros_like(m[k]) for k in keys};history=[]
    for step in range(1,epochs+1):
        loss,(u,p),g=pairwise_loss_grad(m,x,y,pairlist)
        require(np.isfinite(loss) and all(np.isfinite(v).all() for v in g.values()),'Non-finite gradients')
        for k in keys:
            # Small L2 penalty; fixed training-only number of steps.
            grad=g[k]+(.00005*m[k] if k in ('w1','w2') else 0)
            mm[k]=.9*mm[k]+.1*grad;vv[k]=.999*vv[k]+.001*grad**2
            m[k]-=.003*(mm[k]/(1-.9**step))/(np.sqrt(vv[k]/(1-.999**step))+1e-8)
        history.append(dict(total=loss,unary=u,pair=p))
    return m,dict(seed=seed,epochs=epochs,steps=epochs,parameters=sum(m[k].size for k in keys),initial=history[0],last=history[-1],history=history)
def contrast_score(m,x):return sigmoid(forward(m,x)[2])
