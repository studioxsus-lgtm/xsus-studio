"""Small independent multilingual contextual sentence encoder, NumPy CPU.
Hashed subword embedding -> bidirectional local context projection -> learned
attention pooling -> unit-normalized vector. No pretrained external weights.
"""
import hashlib
import io
import json
import re
import unicodedata
import zipfile
import numpy as np
from grounding_data import require
VOCAB=4096
DIM=32
LENGTH=40
SUB=5
TEMP=.12
SEEDS=(17,41)
KEYS=('embedding','context','bias','attention')
SHAPES=dict(embedding=(VOCAB,DIM),context=(3*DIM,DIM),bias=(DIM,),attention=(DIM,))
TOKEN=re.compile(r"[^\W_]+(?:['’\-][^\W_]+)*|[^\w\s]",re.UNICODE)

def hashid(s):return 1+int.from_bytes(hashlib.blake2b(s.encode(),digest_size=8).digest(),'little')%(VOCAB-1)
def tokenize(text):
    require(isinstance(text,str) and 0<len(text)<=5000,'Text bounds')
    words=TOKEN.findall(unicodedata.normalize('NFKC',text).casefold())
    require(words,'No tokens')
    a=np.zeros((LENGTH,SUB),np.int32)
    for i,w in enumerate(words[:LENGTH]):
        s='^'+w+'$';grams=[s[j:j+3] for j in range(max(1,len(s)-2))]
        feats=['w:'+w,'p:'+w[:3],'s:'+w[-3:],'g:'+grams[len(grams)//2],'g:'+grams[0]+'|'+grams[-1]]
        a[i]=[hashid(t) for t in feats]
    return a
def tensor(texts):return np.stack([tokenize(t) for t in texts])

def init(seed):
    rng=np.random.default_rng(seed)
    m=dict(embedding=rng.normal(0,.12,SHAPES['embedding']).astype(np.float32),context=rng.normal(0,.10,SHAPES['context']).astype(np.float32),bias=np.zeros(DIM,np.float32),attention=rng.normal(0,.06,DIM).astype(np.float32))
    m['embedding'][0]=0
    return m

def forward(m,ids,cache=False):
    require(ids.ndim==3 and ids.shape[1:]==(LENGTH,SUB),'Token tensor shape')
    mask=ids[:,:,0]!=0
    require(mask.any(axis=1).all(),'Empty sequence')
    e=m['embedding'][ids].mean(axis=2);e*=mask[:,:,None]
    zero=np.zeros_like(e[:,:1]);left=np.concatenate([zero,e[:,:-1]],axis=1);right=np.concatenate([e[:,1:],zero],axis=1);x=np.concatenate([left,e,right],axis=2)
    h=np.tanh(x@m['context']+m['bias']);logit=h@m['attention'];logit=np.where(mask,logit,-1e9);a=np.exp(logit-logit.max(axis=1,keepdims=True))*mask;a/=a.sum(axis=1,keepdims=True)
    p=(a[:,:,None]*h).sum(axis=1);n=np.maximum(np.linalg.norm(p,axis=1,keepdims=True),1e-8);z=p/n
    return (z,(ids,mask,x,h,a,n,z)) if cache else z

def backward(m,cache,dz):
    ids,mask,x,h,a,n,z=cache
    dp=(dz-z*(dz*z).sum(axis=1,keepdims=True))/n
    da=(h*dp[:,None,:]).sum(axis=2);dl=a*(da-(da*a).sum(axis=1,keepdims=True))
    dh=a[:,:,None]*dp[:,None,:]+dl[:,:,None]*m['attention'];dpre=dh*(1-h*h)
    g=dict(context=x.reshape(-1,3*DIM).T@dpre.reshape(-1,DIM),bias=dpre.sum(axis=(0,1)),attention=(h*dl[:,:,None]).sum(axis=(0,1)),embedding=np.zeros_like(m['embedding']))
    dx=dpre@m['context'].T;de=dx[:,:,DIM:2*DIM].copy();de[:,:-1]+=dx[:,1:,:DIM];de[:,1:]+=dx[:,:-1,2*DIM:];de*=mask[:,:,None]
    np.add.at(g['embedding'],ids.reshape(-1),np.broadcast_to(de[:,:,None,:]/SUB,(*ids.shape,DIM)).reshape(-1,DIM));g['embedding'][0]=0
    return g

def contrast(z1,z2):
    # Symmetric in-batch InfoNCE, one member per group per side.
    n=len(z1);require(n>=2 and len(z2)==n,'Contrastive batch')
    logits=z1@z2.T/TEMP
    a=np.exp(logits-logits.max(axis=1,keepdims=True));a/=a.sum(axis=1,keepdims=True)
    b=np.exp(logits-logits.max(axis=0,keepdims=True));b/=b.sum(axis=0,keepdims=True)
    loss=float(-.5*(np.log(np.maximum(a.diagonal(),1e-20)).mean()+np.log(np.maximum(b.diagonal(),1e-20)).mean()))
    d=(a+b)/(2*n);d[np.arange(n),np.arange(n)]-=1/n
    return loss,(d@z2)/TEMP,(d.T@z1)/TEMP

class Adam:
    def __init__(self,m,rate):
        self.rate=rate;self.m={k:np.zeros_like(v) for k,v in m.items()};self.v={k:np.zeros_like(v) for k,v in m.items()};self.step=0
    def update(self,p,g):
        self.step+=1
        norm=np.sqrt(sum(float((v*v).sum()) for v in g.values()));scale=min(1.,5/max(norm,1e-8))
        for k in KEYS:
            x=g[k]*scale;self.m[k]=.9*self.m[k]+.1*x;self.v[k]=.999*self.v[k]+.001*x*x
            p[k]-=self.rate*(self.m[k]/(1-.9**self.step))/(np.sqrt(self.v[k]/(1-.999**self.step))+1e-8)
        p['embedding'][0]=0

def train_parallel(m,rows,seed,epochs=12,batch=24):
    require(rows and all(r.get('split')=='parallelTrain' for r in rows) and 1<=epochs<=20,'Parallel fit restricted')
    arr=np.stack([tensor([r[l] for r in rows]) for l in ('en','sq','fr')]);rng=np.random.default_rng(seed);opt=Adam(m,.002);history=[]
    for epoch in range(epochs):
        order=rng.permutation(len(rows));loss=[]
        for i in range(0,len(order),batch):
            ix=order[i:i+batch];n=len(ix)
            if n<2:continue
            ids=arr[:,ix].reshape(3*n,LENGTH,SUB);z,c=forward(m,ids,True);zz=z.reshape(3,n,DIM);gg=np.zeros_like(zz);total=0.
            for a,b in ((0,1),(0,2),(1,2)):
                l,g1,g2=contrast(zz[a],zz[b]);total+=l/3;gg[a]+=g1/3;gg[b]+=g2/3
            opt.update(m,backward(m,c,gg.reshape(-1,DIM)));loss.append(total)
        history.append(float(np.mean(loss)))
    return dict(epochs=epochs,steps=opt.step,initialLoss=history[0],lastLoss=history[-1],history=history,examples=len(rows))

def train_evidence(m,topics,seed,epochs=36,batch=16):
    from contextual_data import card
    require(topics and all(t.get('fitSplit')=='evidenceTrain' for t in topics) and 1<=epochs<=50,'Evidence fit restricted')
    # One topic per batch item; language and direct/paraphrase views rotate.
    langs=('en','sq','fr');qs=np.stack([np.stack([tensor([card(t,l)[v] for v in ('q','paraphrase')]) for l in langs]) for t in topics]);ps=np.stack([tensor([card(t,l)['passage'] for l in langs]) for t in topics]);rng=np.random.default_rng(seed+100);opt=Adam(m,.001);history=[]
    for ep in range(epochs):
        order=rng.permutation(len(topics));loss=[]
        for i in range(0,len(order),batch):
            ix=order[i:i+batch];n=len(ix)
            if n<2:continue
            ql=rng.integers(0,3,size=n);pl=rng.integers(0,3,size=n);view=rng.integers(0,2,size=n);ids=np.concatenate([qs[ix,ql,view],ps[ix,pl]])
            z,c=forward(m,ids,True);l,g1,g2=contrast(z[:n],z[n:]);opt.update(m,backward(m,c,np.concatenate([g1,g2])));loss.append(l)
        history.append(float(np.mean(loss)))
    return dict(epochs=epochs,steps=opt.step,initialLoss=history[0],lastLoss=history[-1],history=history,topics=len(topics))

def encode(m,texts,batch=64):
    x=tensor(texts);return np.concatenate([forward(m,x[i:i+batch]) for i in range(0,len(x),batch)])

def save(path,m):
    require(set(m)==set(KEYS) and all(v.shape==SHAPES[k] and v.dtype==np.float32 and np.isfinite(v).all() for k,v in m.items()),'Invalid model')
    np.savez_compressed(path,**m)
    return dict(file=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),parameters=sum(v.size for v in m.values()))
def load(path,meta):
    require(path.name==meta['file'] and 0<path.stat().st_size<=2_000_000,'Invalid model file')
    raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==meta['sha256'],'Model checksum')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:require(len(z.infolist())==len(KEYS) and set(z.namelist())=={k+'.npy' for k in KEYS} and sum(v.file_size for v in z.infolist())<2_000_000,'Invalid model archive')
    with np.load(io.BytesIO(raw),allow_pickle=False) as t:m={k:t[k] for k in KEYS}
    require(all(v.shape==SHAPES[k] and v.dtype==np.float32 and np.isfinite(v).all() for k,v in m.items()) and np.all(m['embedding'][0]==0),'Invalid tensors')
    return m
