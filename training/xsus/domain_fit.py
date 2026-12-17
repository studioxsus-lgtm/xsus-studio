"""Domain-aligned retrieval training, one positive and three factual distractors."""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from contextual_encoder import SEEDS,DIM,LENGTH,SUB,TEMP,Adam,forward,backward,contrast,tensor,save,load,train_parallel,init
from contextual_data import audit as parent_audit,parallel
from domain_data import DIR,LANGS,audit,splits,facts,factid,question,passage,Pools
from grounding_data import require
REL_CLASSES=('currency','languageCode','likelyScript','likelyTerritory','macroregion','subregion')
RFEATURES=8192

def relation_vectorizer():
    return HashingVectorizer(n_features=RFEATURES,analyzer='char',ngram_range=(2,4),alternate_sign=False,norm='l2',lowercase=True)
def train_relation(rows):
    require(rows and all(t['split']=='train' for t in rows),'Relation fit restricted to train')
    texts=[];labels=[]
    for t,r in facts(rows):
        for l in LANGS:
            for v in (0,1):
                texts.extend([question(t,r,l,v),passage(t,r,l,v)]);labels.extend([REL_CLASSES.index(r)]*2)
    model=LogisticRegression(C=4.,max_iter=250,random_state=822).fit(relation_vectorizer().transform(texts),labels)
    require(np.array_equal(model.classes_,np.arange(len(REL_CLASSES))),'Relation classes missing')
    return dict(coef=model.coef_.astype(np.float32),bias=model.intercept_.astype(np.float32)),len(texts)
def relation_proba(m,texts):
    z=np.asarray(relation_vectorizer().transform(texts)@m['coef'].T+m['bias']);z-=z.max(axis=1,keepdims=True)
    p=np.exp(z);return p/p.sum(axis=1,keepdims=True)
def save_relation(path,m):
    require(m['coef'].shape==(len(REL_CLASSES),RFEATURES) and m['bias'].shape==(len(REL_CLASSES),),'Relation shapes')
    np.savez_compressed(path,**m)
    return dict(file=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),parameters=sum(v.size for v in m.values()),classes=list(REL_CLASSES))
def load_relation(path,meta):
    import io,zipfile
    require(path.name==meta['file'] and 0<path.stat().st_size<500_000,'Relation file bounds');raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()==meta['sha256'] and meta['classes']==list(REL_CLASSES),'Relation provenance')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        require(len(z.infolist())==2 and set(z.namelist())=={'coef.npy','bias.npy'} and sum(x.file_size for x in z.infolist())<500_000,'Relation archive')
    with np.load(io.BytesIO(raw),allow_pickle=False) as t:m={k:t[k] for k in ('coef','bias')}
    require(m['coef'].shape==(len(REL_CLASSES),RFEATURES) and m['bias'].shape==(len(REL_CLASSES),) and all(v.dtype==np.float32 and np.isfinite(v).all() for v in m.values()),'Relation tensors')
    return m

def grouped_contrast(q,docs):
    """Row softmax positive at slot 0, genuine irrelevant documents otherwise."""
    require(q.ndim==2 and docs.ndim==3 and docs.shape[0]==len(q) and docs.shape[2]==q.shape[1] and docs.shape[1]>=2,'Group contrast shape')
    z=np.einsum('nd,nkd->nk',q,docs)/TEMP
    p=np.exp(z-z.max(axis=1,keepdims=True));p/=p.sum(axis=1,keepdims=True)
    loss=float(-np.log(np.maximum(p[:,0],1e-20)).mean());p[:,0]-=1;p/=len(q)*TEMP
    return loss,np.einsum('nk,nkd->nd',p,docs),p[:,:,None]*q[:,None,:]

def train_domain(m,rows,seed,hard,epochs=5,batch=24):
    require(rows and all(t['split']=='train' for t in rows) and 1<=epochs<=12 and 2<=batch<=64,'Domain fit restricted')
    fs=facts(rows);pool=Pools(rows);ids={factid(t,r):i for i,(t,r) in enumerate(fs)}
    qs=np.stack([tensor([question(t,r,l,v) for l in LANGS for v in (0,1)]).reshape(3,2,LENGTH,SUB) for t,r in fs])
    ps=np.stack([tensor([passage(t,r,l,v) for l in LANGS for v in (0,1)]).reshape(3,2,LENGTH,SUB) for t,r in fs])
    opt=Adam(m,.0014);rng=np.random.default_rng(seed+822);history=[];groups=0
    for ep in range(epochs):
        loss=[];order=rng.permutation(len(fs))
        for start in range(0,len(order),batch):
            ix=order[start:start+batch];n=len(ix)
            if n<2:continue
            ql=rng.integers(0,3,n);dl=rng.integers(0,3,n);v=rng.integers(0,2,n)
            mat=np.array([[i,*[ids[factid(*x)] for x in pool.distractors(*fs[i],f'{ep}:{factid(*fs[i])}')]] for i in ix]) if hard else ix[:,None]
            k=mat.shape[1]
            di=ps[mat,dl[:,None],(1-v)[:,None]].reshape(n*k,LENGTH,SUB)
            z,c=forward(m,np.concatenate([qs[ix,ql,v],di]),True)
            q=z[:n];docs=z[n:].reshape(n,k,DIM);l,dq,dp=contrast(q,docs[:,0]);dg=np.zeros_like(docs);dg[:,0]=dp
            if hard:
                h,gq,gp=grouped_contrast(q,docs);l=.5*l+.5*h;dq=.5*dq+.5*gq;dg=.5*dg+.5*gp
            opt.update(m,backward(m,c,np.concatenate([dq,dg.reshape(n*k,DIM)])));loss.append(l);groups+=n
        history.append(float(np.mean(loss)))
        print('XSUS_DOMAIN_EPOCH '+json.dumps(dict(seed=seed,hard=hard,epoch=ep+1,loss=history[-1],steps=opt.step)),flush=True)
    return dict(epochs=epochs,steps=opt.step,initialLoss=history[0],lastLoss=history[-1],history=history,facts=len(fs),entities=len(rows),groupVisits=groups,distractorsPerGroup=3 if hard else 0)

def parent_models(path):
    if path:
        raw=json.loads((path/'fit.json').read_text());require(raw['audit']==parent_audit() and raw['experimental'] is True and raw['productionReady'] is False,'Parent audit')
        return {s:load(path/f'parallel-{s}.npz',raw['models'][f'parallel-{s}']) for s in SEEDS}
    p,_=parallel();tr=[{**r,'split':'parallelTrain'} for r in p['parallelTrain']];models={}
    for s in SEEDS:
        m=init(s);res=train_parallel(m,tr,s);print('XSUS_DOMAIN_PARENT '+json.dumps(dict(seed=s,**res)),flush=True);models[s]=m
    return models

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=Path,required=True);a.add_argument('--parent',type=Path);args=a.parse_args()
    a0=audit();require(a0==json.loads((DIR/'audit.json').read_text()),'Pinned domain corpus');args.output.mkdir(parents=True,exist_ok=False)
    rows=splits()['train'];models=parent_models(args.parent)
    report=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,audit=a0,parentAudit=parent_audit(),models={})
    rm,count=train_relation(rows);report['relation']={**save_relation(args.output/'relation.npz',rm),'trainTexts':count}
    for seed,m in models.items():
        name=f'parent-{seed}';report['models'][name]={**save(args.output/(name+'.npz'),m),'seed':seed}
        for hard in (False,True):
            n='hard' if hard else 'ordinary';copy={k:v.copy() for k,v in m.items()};res=train_domain(copy,rows,seed,hard);key=f'{n}-{seed}';report['models'][key]={**save(args.output/(key+'.npz'),copy),'seed':seed,'training':res}
    (args.output/'fit.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');print('XSUS_DOMAIN_FIT_COMPLETE',flush=True)
if __name__=='__main__':main()
