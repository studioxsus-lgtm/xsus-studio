"""Experimental supervised source-relative claim classification, not truth certification."""
import hashlib
import json
from pathlib import Path
import re
import tomllib
import numpy as np

from languages.grounded_data_v1021 import norm
from languages.grounded_span_v1022 import terms

LABELS=('supported','contradicted','insufficient')
DIGESTS={'en':'63c94f50cba1888ac864694a65301b95a749ad36ade0542d225fa77c0bdb1d9b','sq':'b5cefefcad41b5a55148fedf1b34bdeb968e67c624456e73241fb1506c17fd31'}
NEGATION={'en':{'not','never','no','closed'},'sq':{'nuk','jo','asnjë','mbyllur'}}
NUMBERS=re.compile(r'\b\d+(?::\d+)?\b')
LEXICAL=10


def load_data(root,language):
    manifest=tomllib.loads((root/'data/manifests/v1024-claims.toml').read_text())
    if manifest['language']!=language or manifest['sha256']!=DIGESTS[language]: raise ValueError('manifest mismatch')
    raw=(root/'data/v1024-claims.jsonl').read_bytes()
    if hashlib.sha256(raw).hexdigest()!=DIGESTS[language]: raise ValueError('dataset digest mismatch')
    parts={'train':[],'validation':[],'holdout':[]}; ids=set(); sources=set(); claims=set()
    for line in raw.decode('utf-8').splitlines():
        r=json.loads(line)
        if set(r)!={'id','split','source','claims'} or r['split'] not in parts or not r['id'].startswith(language+'24-') or r['id'] in ids or norm(r['source']) in sources or set(r['claims'])!=set(LABELS): raise ValueError('invalid source group')
        ids.add(r['id']); sources.add(norm(r['source']))
        for label in LABELS:
            claim=r['claims'][label]; key=norm(claim)
            if not key or key in claims: raise ValueError('duplicate claim')
            claims.add(key); parts[r['split']].append({'id':r['id']+'-'+label,'source':r['source'],'claim':claim,'label':label})
    if tuple(map(len,parts.values()))!=tuple(manifest[key] for key in ('training','validation','holdout')): raise ValueError('unexpected split size')
    return tuple(parts.values())


def features(model,tok,source,claim,language):
    if language not in NEGATION or not all(isinstance(s,str) and s.strip() and len(s)<=1200 for s in (source,claim)): raise ValueError('bounded text required')
    a,b=terms(source),terms(claim); an,bn=set(NUMBERS.findall(source)),set(NUMBERS.findall(claim)); overlap=len(a&b)
    x=np.array([1.,overlap/max(1,len(a)),overlap/max(1,len(b)),overlap/max(1,len(a|b)),float(bool(bn)),float(bool(an&bn)),float(bool(an and bn and not an&bn)),float(bool(a&NEGATION[language])),float(bool(b&NEGATION[language])),float(norm(claim).rstrip('.') in norm(source))])
    ids=[tok.encode(t) for t in (source,claim)]
    if any(not t or len(t)>model.context for t in ids): raise ValueError('context exceeds model limit')
    p,q=(model.forward(t)[1][2].astype(np.float64).mean(axis=0) for t in ids)
    return np.r_[x,np.abs(p-q),p*q]


def prepare(model,tok,rows,language):
    return np.stack([features(model,tok,r['source'],r['claim'],language) for r in rows]),np.array([LABELS.index(r['label']) for r in rows]),rows


def probabilities(x,w):
    z=x@w; z-=z.max(axis=1,keepdims=True); p=np.exp(z); return p/p.sum(axis=1,keepdims=True)


def evaluate(data,w):
    x,y,rows=data; p=probabilities(x,w); predicted=p.argmax(axis=1); confusion=np.zeros((3,3),dtype=int)
    for actual,guess in zip(y,predicted,strict=True): confusion[actual,guess]+=1
    per={}
    for i,label in enumerate(LABELS):
        tp=int(confusion[i,i]); precision=tp/max(1,int(confusion[:,i].sum())); recall=tp/max(1,int(confusion[i,:].sum()))
        per[label]={'precision':precision,'recall':recall,'f1':2*precision*recall/(precision+recall) if precision+recall else 0.}
    return {'cases':len(y),'correct':int((predicted==y).sum()),'accuracy':float((predicted==y).mean()),'macro_f1':sum(r['f1'] for r in per.values())/3,'per_label':per,'confusion':confusion.tolist(),'loss':float(-np.log(np.maximum(p[np.arange(len(y)),y],1e-300)).mean()),'details':[{'id':r['id'],'expected':r['label'],'predicted':LABELS[int(k)]} for r,k in zip(rows,predicted,strict=True)]}


def train(tr,val,*,lexical=False,epochs=200):
    x,y,_=tr; w=np.zeros((x.shape[1],3)); best=w.copy(); score=float('inf'); selected=0
    onehot=np.eye(3)[y]
    for epoch in range(epochs):
        grad=x.T@(probabilities(x,w)-onehot)/len(y)+.02*w
        if lexical: grad[LEXICAL:]=0
        w-=.08*grad; loss=evaluate(val,w)['loss']
        if loss<score: score=loss; best=w.copy(); selected=epoch+1
    return best,{'selected_epoch':selected,'updates':epochs,'validation_loss':score,'lexical_only':lexical}


def save(path,w,language,base_sha):
    if language not in DIGESTS or not np.isfinite(w).all(): raise ValueError('invalid head')
    with Path(path).open('x') as out: json.dump({'format':'xsus-claim-v1024','language':language,'base_checkpoint_sha256':base_sha,'labels':list(LABELS),'weights':w.tolist()},out,sort_keys=True,separators=(',',':'),allow_nan=False)


def restore(path,language,base_sha,width):
    r=json.loads(Path(path).read_text()); w=np.asarray(r['weights'],dtype=np.float64)
    if r.get('format')!='xsus-claim-v1024' or r.get('language')!=language or r.get('base_checkpoint_sha256')!=base_sha or r.get('labels')!=list(LABELS) or w.shape!=(LEXICAL+2*width,3) or not np.isfinite(w).all(): raise ValueError('incompatible head')
    return w


def verify(model,tok,w,source,claim,language):
    x=features(model,tok,source,claim,language)
    if w.shape!=(len(x),3) or not np.isfinite(w).all(): raise ValueError('incompatible weights')
    p=probabilities(x[None,:],w)[0]; label=LABELS[int(p.argmax())]
    return {'prediction':label,'requires_human_review':True,'factual_truth_verified':False,'confidence_calibrated':False,'production_authorized':False}
