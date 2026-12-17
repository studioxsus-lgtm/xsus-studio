"""Independent text-only catalog scope and extractive claim diagnostics."""
import hashlib,io,zipfile,re
from pathlib import Path
import numpy as np
from scipy import sparse
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from contextual_encoder import encode
from contextual_data import norm
from domain_fit import relation_proba
from grounding_data import require
from scope_data import whole,TOKEN
NGRAMS=8192
LEX_DIM=18
FEATURE_DIM=33
HIDDEN=24
POLICIES=(0.,.20,.35,.50,.60,.70,.80,.85,.90,.93,.95,.97,.98,.99,.995,1.01)

def sigmoid(z):return 1/(1+np.exp(-np.clip(z,-40,40)))
def safe_save(path,m):
    require(m and all(isinstance(v,np.ndarray) and v.dtype==np.float32 and np.isfinite(v).all() for v in m.values()),'Invalid checkpoint tensors')
    np.savez_compressed(path,**m)
    return dict(file=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),shapes={k:list(v.shape) for k,v in m.items()},parameters=sum(v.size for v in m.values()))
def safe_load(path,meta,shapes):
    require(path.name==meta['file'] and 0<path.stat().st_size<=2_000_000 and meta['shapes']=={k:list(v) for k,v in shapes.items()},'Checkpoint bounds')
    raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==meta['sha256'],'Checkpoint checksum')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        require(len(z.infolist())==len(shapes) and set(z.namelist())=={k+'.npy' for k in shapes} and sum(v.file_size for v in z.infolist())<2_000_000,'Checkpoint archive')
    with np.load(io.BytesIO(raw),allow_pickle=False) as t:m={k:t[k] for k in shapes}
    require(all(v.shape==shapes[k] and v.dtype==np.float32 and np.isfinite(v).all() for k,v in m.items()),'Checkpoint shapes and dtypes')
    return m

def gate_matrix(rows,relation,hybrid):
    qs=[r['question'] for r in rows];ds=[r['document'] for r in rows]
    require(qs and all(0<len(q)<=500 for q in qs) and all(0<len(d)<=2000 for d in ds),'Gate text bounds')
    vector=HashingVectorizer(n_features=NGRAMS,analyzer='char',ngram_range=(3,5),alternate_sign=False,norm='l2',lowercase=True)
    q=vector.transform(qs);d=vector.transform(ds)
    qp=relation_proba(relation,qs);dp=relation_proba(relation,ds);confidence=qp.max(axis=1)
    if not hybrid:return sparse.hstack([q,d],format='csr'),confidence
    ent=lambda p:-np.sum(p*np.log(np.maximum(p,1e-8)),axis=1)
    extra=np.column_stack([qp,dp,(qp*dp).sum(axis=1),ent(qp),ent(dp),[float(r['language']==r['documentLanguage']) for r in rows]])
    return sparse.hstack([q,d,sparse.csr_matrix(extra)],format='csr'),confidence

def fit_gate(x,y):
    model=LogisticRegression(C=3.,max_iter=400,class_weight='balanced',random_state=823).fit(x,y)
    return dict(coef=model.coef_[0].astype(np.float32),bias=model.intercept_.astype(np.float32))
def gate_predict(model,x):return sigmoid(np.asarray(x@model['coef']+model['bias'][0]).ravel())
def gate_shapes(hybrid):return dict(coef=(2*NGRAMS+(16 if hybrid else 0),),bias=(1,))

def windows(text):
    """Sentence-preserving overlapping 26-word windows; no gold offsets."""
    require(isinstance(text,str) and 0<len(text)<=2000 and text.strip(),'Passage text bounds')
    out=[]
    for s in re.split(r'(?<=[.!?])\s+',text.strip()):
        words=s.split()
        if not words:continue
        if len(words)<=26:out.append(s)
        else:
            for i in range(0,len(words),16):
                out.append(' '.join(words[i:i+26]))
                if i+26>=len(words):break
    return list(dict.fromkeys(out))[:64]

class TextBank:
    def __init__(self,texts,models):
        self.texts=list(dict.fromkeys(texts));require(self.texts and all(isinstance(t,str) and 0<len(t)<=2000 for t in self.texts),'Feature text bounds')
        self.ids={t:i for i,t in enumerate(self.texts)}
        self.lex=HashingVectorizer(n_features=32768,analyzer='char',ngram_range=(3,5),alternate_sign=False,norm='l2',lowercase=True).transform(self.texts)
        self.vec={k:[encode(m,self.texts) for m in ev] for k,ev in models.items()}
    def ix(self,texts):return np.array([self.ids[t] for t in texts],dtype=np.int32)
    def sim(self,a,b):
        l=np.asarray(self.lex[a].multiply(self.lex[b]).sum(axis=1)).ravel()
        return l,{k:np.mean([np.sum(v[a]*v[b],axis=1) for v in vs],axis=0) for k,vs in self.vec.items()}

def claim_features(rows,models):
    """Features use only question, proposed answer, passage. Never answer IDs,
    annotations, offsets, split or source. Fixed encoder weights are offline."""
    require(rows and all(isinstance(r[k],str) and 0<len(r[k])<=lim and r[k].strip() for r in rows for k,lim in [('question',500),('answer',150),('passage',2000)]),'Claim text bounds')
    wc={};alltext=[]
    for r in rows:
        p=r['passage'];ws=wc.setdefault(p,windows(p));alltext.extend([r['question'],r['answer'],r['question']+' '+r['answer'],*ws])
    bank=TextBank(alltext,models);wi=[];qi=[];ai=[];hi=[];ranges=[];anchors=[];spans=[]
    for r in rows:
        ws=wc[r['passage']];require(ws,'Passage windows')
        start=len(wi);wi.extend(bank.ix(ws));qi.extend([bank.ids[r['question']]]*len(ws));ai.extend([bank.ids[r['answer']]]*len(ws));hi.extend([bank.ids[r['question']+' '+r['answer']]]*len(ws))
        ranges.append((start,len(wi)));anchors.append(np.array([whole(r['answer'],w) for w in ws],bool));spans.append(whole(r['answer'],r['passage']))
    wi=np.array(wi,np.int32);qi=np.array(qi,np.int32);ai=np.array(ai,np.int32);hi=np.array(hi,np.int32)
    lq,sq=bank.sim(qi,wi);la,sa=bank.sim(ai,wi);lh,sh=bank.sim(hi,wi)
    aq,_=bank.sim(bank.ix([r['question'] for r in rows]),bank.ix([r['answer'] for r in rows]))
    out=[]
    def anchorstat(v,mask):
        best=float(v.max());av=float(v[mask].max()) if mask.any() else 0.;rank=float((v>av+1e-7).sum())/len(v)
        return best,av,best-av,rank
    for i,r in enumerate(rows):
        start,end=ranges[i];sl=slice(start,end);mask=anchors[i];n=end-start;q=lq[sl];a=la[sl];hyp=lh[sl]
        t=TOKEN.findall(norm(r['answer']));question=TOKEN.findall(norm(r['question']))
        qtop,qa,qgap,qrank=anchorstat(q,mask);htop,ha,hgap,hrank=anchorstat(hyp,mask)
        f=[float(spans[i]),float(mask.any()),float(mask.sum()/n),float(aq[i]),min(len(t),25)/25,min(len(question),80)/80,min(len(TOKEN.findall(r['passage'])),400)/400,float(whole(r['answer'],r['question'])),qtop,qa,qgap,qrank,htop,ha,hgap,hrank,float(a.max()),float(q.mean())]
        for kind in ('parent','hard'):
            sv=sq[kind][sl];ah=sh[kind][sl];b,c,g,rank=anchorstat(sv,mask);u,v,w,_=anchorstat(ah,mask)
            f.extend([b,c,g,rank,u,v,w])
        f.append(float(sa['hard'][sl].max()))
        require(len(f)==FEATURE_DIM,'Feature dimension')
        out.append(f)
    return np.array(out,np.float32),np.array(spans,bool)

def fit_linear(x,y):
    from contextual_eval import fit_binary
    return fit_binary(x,y)
def linear_predict(m,x):
    from contextual_eval import binary_predict
    return binary_predict(m,x)
def linear_shapes(n):return dict(mean=(n,),scale=(n,),coef=(n,),bias=(1,))
def mlp_shapes(n=FEATURE_DIM):return dict(mean=(n,),scale=(n,),w1=(n,HIDDEN),b1=(HIDDEN,),w2=(HIDDEN,),b2=(1,))
def mlp_init(x,seed=823):
    rng=np.random.default_rng(seed);n=x.shape[1]
    return dict(mean=x.mean(axis=0).astype(np.float32),scale=np.maximum(x.std(axis=0),.02).astype(np.float32),w1=rng.normal(0,.15,(n,HIDDEN)).astype(np.float32),b1=np.zeros(HIDDEN,np.float32),w2=rng.normal(0,.12,HIDDEN).astype(np.float32),b2=np.zeros(1,np.float32))
def mlp_forward(m,x):
    z=np.clip((x-m['mean'])/m['scale'],-12,12);h=np.tanh(z@m['w1']+m['b1']);p=sigmoid(h@m['w2']+m['b2'][0]);return z,h,p
def mlp_loss_grad(m,x,y,weights):
    z,h,p=mlp_forward(m,x);weights=np.asarray(weights,np.float32);y=np.asarray(y,np.float32);w=weights/weights.sum();p=np.clip(p,1e-7,1-1e-7)
    loss=float(-np.sum(w*(y*np.log(p)+(1-y)*np.log(1-p))));d=(p-y)*w;dh=d[:,None]*m['w2'][None,:]*(1-h*h)
    g=dict(w1=z.T@dh,b1=dh.sum(axis=0),w2=h.T@d,b2=np.array([d.sum()],np.float32));return loss,g
def fit_mlp(x,y,seed=823,epochs=80,batch=64):
    x=np.array(x,np.float32);y=np.array(y,np.float32);require(len(x)==len(y) and len(set(y))==2 and 1<=epochs<=200,'MLP fit data')
    m=mlp_init(x,seed);keys=('w1','b1','w2','b2');mm={k:np.zeros_like(m[k]) for k in keys};vv={k:np.zeros_like(m[k]) for k in keys};rng=np.random.default_rng(seed);steps=0;history=[]
    weights=np.where(y==1,len(y)/(2*y.sum()),len(y)/(2*(len(y)-y.sum()))).astype(np.float32)
    for ep in range(epochs):
        order=rng.permutation(len(y));loss=[]
        for i in range(0,len(y),batch):
            ix=order[i:i+batch];l,g=mlp_loss_grad(m,x[ix],y[ix],weights[ix]);steps+=1;loss.append(l)
            for k in keys:
                mm[k]=.9*mm[k]+.1*g[k];vv[k]=.999*vv[k]+.001*g[k]*g[k]
                m[k]-=.0015*(mm[k]/(1-.9**steps))/(np.sqrt(vv[k]/(1-.999**steps))+1e-8)
        history.append(float(np.mean(loss)))
    return m,dict(seed=seed,epochs=epochs,steps=steps,initialLoss=history[0],lastLoss=history[-1],history=history,parameters=sum(m[k].size for k in keys))
def mlp_predict(m,x):return mlp_forward(m,x)[2]
