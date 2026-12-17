"""Own CPU multilingual latent alignment and text-only multi-option ranking.
Training: human translation links, annotated QASC choices, prior weak choices.
No external pretrained model or generation API.
"""
import collections,math,re
import numpy as np
from scipy import sparse
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.decomposition import TruncatedSVD
from sklearn.preprocessing import normalize
from grounding_data import require
from contextual_data import norm,stable
from alignment_model import segments,fit_head,score,linear_shapes
from natural_evidence_model import sig,sim,weighted,top_score
from contrast_model import fit_contrast_mlp,contrast_score,mlp_shapes
LANGS=('en','fr','sq')
HASH=2048
LATENT=80
INPUT=HASH*2
LEX_BASE=22
SEM_BASE=14
LEX_DIM=LEX_BASE*3
DIM=(LEX_BASE+SEM_BASE)*3
RT_SEEDS=(829,1829)
def hashtext(texts):
    char=HashingVectorizer(n_features=HASH,analyzer='char_wb',ngram_range=(3,5),alternate_sign=False,norm='l2',dtype=np.float32)
    word=HashingVectorizer(n_features=HASH,analyzer='word',ngram_range=(1,2),token_pattern=r'(?u)\b\w+\b',alternate_sign=False,norm='l2',dtype=np.float32)
    return normalize(sparse.hstack([char.transform(texts),word.transform(texts)],format='csr'),copy=False)
def unit(x):
    return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-8)
def sem_shapes():return dict(components=(LATENT,INPUT),maps=(3,LATENT,LATENT))
def fit_semantic(links,qa):
    require(links and qa and all(r['split']=='train' for r in links+qa),'Semantic fit restricted to train')
    l=hashtext([r['left'] for r in links]);r=hashtext([r['right'] for r in links])
    # Fit joint vector space on aggregate translated sentence pairs and only
    # training question/evidence texts. No question gold or distractor label.
    texts=list(dict.fromkeys(t for x in qa for t in (x['question'],x['passage'])))
    docs=hashtext(texts);both=normalize(l+r)
    matrix=sparse.vstack([both,docs],format='csr')
    svd=TruncatedSVD(n_components=LATENT,n_iter=8,random_state=829)
    svd.fit(matrix);c=svd.components_.astype(np.float32)
    a=unit(np.asarray(l@c.T,dtype=np.float32));b=unit(np.asarray(r@c.T,dtype=np.float32))
    y=unit(a+b);maps=[];tr={}
    for lang in LANGS:
        il=[i for i,x in enumerate(links) if x['leftLanguage']==lang];ir=[i for i,x in enumerate(links) if x['rightLanguage']==lang]
        x=np.concatenate([a[il],b[ir]]);t=np.concatenate([y[il],y[ir]])
        require(len(x)>=20,'Adequate translation fit language')
        # Ridge toward identity, learned separately for each language.
        ridge=.35*np.eye(LATENT,dtype=np.float32)
        m=np.linalg.solve(x.T@x+ridge,x.T@t+ridge).astype(np.float32);maps.append(m)
        tr[lang]=dict(sentences=len(x),mseBefore=float(np.mean((x-t)**2)),mseAfter=float(np.mean((x@m-t)**2)))
    z=dict(components=c,maps=np.stack(maps))
    return z,dict(translationLinks=len(links),unlabeledTexts=len(texts),latent=LATENT,explainedVariance=float(svd.explained_variance_ratio_.sum()),languageAlignment=tr,parameters=sum(t.size for t in z.values()))
def encode(m,texts,langs,aligned=True):
    require(len(texts)==len(langs) and all(l in LANGS for l in langs),'Text languages')
    x=unit(np.asarray(hashtext(texts)@m['components'].T,dtype=np.float32))
    if aligned:
        z=x.copy()
        for i,l in enumerate(LANGS):
            ix=np.array([j for j,v in enumerate(langs) if v==l],int)
            if len(ix):z[ix]=x[ix]@m['maps'][i]
        x=unit(z)
    require(np.isfinite(x).all(),'Semantic inference')
    return x
def translation_queries(rows,mode,k=10):
    require(rows and all(r['split']==mode for r in rows) and 3<=k<=20,'Translation partition')
    pools=collections.defaultdict(list)
    for r in rows:
        for side in ('left','right'):
            pools[r[side+'Language']].append((r['group'],r[side],r['id']+':'+side))
    out=[]
    for r in rows:
        for a,b in [('left','right'),('right','left')]:
            source=r[a];correct=r[b];targetLang=r[b+'Language'];key=r['id']+':'+a
            pool=pools[targetLang]
            # Deterministic target sampling without replacement from other
            # connected groups. These are constructed retrieval distractors,
            # not human labels of non-equivalence.
            start=int(stable(key)[:12],16)%len(pool)
            step=1+int(stable(key+':step')[:8],16)%(max(1,len(pool)-1));step=next((v for v in range(step,len(pool)+1) if math.gcd(v,len(pool))==1),1)
            picked=[correct];used={norm(correct)}
            for j in range(len(pool)):
                g,t,_=pool[(start+j*step)%len(pool)];v=norm(t)
                if g!=r['group'] and v not in used:picked.append(t);used.add(v)
                if len(picked)==k:break
            if len(picked)!=k:continue
            opts=sorted(picked,key=lambda t:stable(key+':'+t));out.append(dict(id=key,group=r['group'],split=mode,language=r[a+'Language'],targetLanguage=targetLang,source='tatoeba-opus',kind=r['pair'],question=source,options=opts,gold=opts.index(correct)))
    require(out,'Retrieval query inventory');return out
def translation_scores(m,rows):
    texts=[];langs=[]
    for r in rows:texts.extend([r['question'],*r['options']]);langs.extend([r['language']]+[r['targetLanguage']]*len(r['options']))
    require(all(len(r['options'])==len(rows[0]['options']) for r in rows),'Uniform retrieval choices');n=len(rows[0]['options'])+1
    # Deduplicate translations to compute each latent vector once.
    keys=list(dict.fromkeys(zip(langs,texts)));lookup={x:i for i,x in enumerate(keys)};ix=np.array([lookup[x] for x in zip(langs,texts)],int)
    tt=[x[1] for x in keys];ll=[x[0] for x in keys]
    raw=encode(m,tt,ll,False)[ix].reshape(len(rows),n,LATENT);aligned=encode(m,tt,ll,True)[ix].reshape(len(rows),n,LATENT)
    x=hashtext(tt)[ix]
    z=[]
    for j in range(len(rows)):z.append(np.asarray(x[j*n+1:(j+1)*n].multiply(x[j*n]).sum(axis=1)).ravel())
    def cos(x):return np.clip((np.einsum('bi,bji->bj',x[:,0],x[:,1:])+1)/2,0,1)
    return {'lexical':np.asarray(z),'latent':cos(raw),'aligned':cos(aligned)}
def valid(q,p,opts,l):
    return l in LANGS and isinstance(q,str) and 0<len(q)<=500 and bool(q.strip()) and isinstance(p,str) and 0<len(p)<=2000 and bool(p.strip()) and isinstance(opts,(list,tuple)) and 2<=len(opts)<=8 and all(isinstance(a,str) and 0<len(a)<=300 and a.strip() for a in opts) and len({norm(x) for x in opts})==len(opts)
def relative(x):return np.concatenate([x,x-np.max(np.asarray([np.delete(x,i,axis=0) for i in range(len(x))]),axis=1),x-x.mean(axis=0)],axis=1)
def qa_features(m,rows):
    texts=[];langs=[];layout=[]
    for r in rows:
        q,p,opts,l=r['question'],r['passage'],r['options'],r['language'];require(valid(q,p,opts,l),'QA input')
        spans=segments(p)[:80];start=len(texts);texts.extend([q,p,*opts,*[v[2] for v in spans]]);langs.extend([l]*(len(texts)-start));layout.append((start,len(opts),spans))
    # Chunk callers control total input size. No label, source, ID, or option
    # index is supplied to text embedding or scoring features.
    z=encode(m,texts,langs);xx=[];ll=[];heur=[];ev=[]
    for r,(start,n,spans) in zip(rows,layout):
        q,p,opts=r['question'],r['passage'],r['options'];qs=sig(q);ps=sig(p);ss=[sig(v[2]) for v in spans]
        qp=z[start];dp=z[start+1];aa=z[start+2:start+2+n];sv=z[start+2+n:start+2+n+len(ss)]
        qlex=np.asarray([sim(qs,s,{}) for s in ss]);qrel=.55*qlex[:,0]+.25*qlex[:,1]+.20*qlex[:,2]
        qsem=np.clip(sv@qp,0,1);a_list=[];s_list=[];hs=[];es=[]
        for i,t in enumerate(opts):
            ans=sig(t);ac=sim(ans,ps,{});aq=sim(ans,qs,{});qa=sim(qs,ans,{})
            al=np.array([sim(ans,s,{}) for s in ss]);arel=.50*al[:,0]+.25*al[:,1]+.25*al[:,2]
            jlex=np.sqrt(np.clip(qrel*arel,0,1));sem=np.clip(sv@aa[i],0,1);jsem=np.sqrt(np.clip(qsem*sem,0,1));mix=.65*jlex+.35*jsem;k=int(np.argmax(mix))
            # Two complementary facts can support the answer without a shared
            # surface window. The fact strings come only from the supplied text.
            two=float(np.max(np.sqrt(np.clip(qrel[:,None]*arel[None,:],0,1))))
            stwo=float(np.max(np.sqrt(np.clip(qsem[:,None]*sem[None,:],0,1))))
            f=[*ac,*aq,*qa,float(jlex.max()),two,float(arel.max()),float(qrel[np.argmax(arel)]),float(al[np.argmax(jlex),0]),float(arel.mean()),float(norm(t) in norm(p))]
            sf=[float(aa[i]@dp),float(aa[i]@qp),float(qp@dp),float(sem.max()),float(qsem.max()),float(jsem.max()),stwo,float(jsem.mean()),float(sem.mean()),float(qsem[np.argmax(sem)]),float(sem[np.argmax(qsem)]),float(jlex[k]),float(jsem[k]),float(mix[k])]
            require(len(f)==LEX_BASE and len(sf)==SEM_BASE,'Feature dimensions')
            a_list.append(f);s_list.append(f+sf);hs.append((float(qa[0]),float(jlex.max()),float(mix.max())))
            st,en,tx=spans[k];es.append(dict(start=st,end=en,localScore=float(mix[k])))
        ll.append(relative(np.asarray(a_list,np.float32)));xx.append(relative(np.asarray(s_list,np.float32)));heur.append(np.asarray(hs,np.float32));ev.append(es)
    return np.concatenate(ll),np.concatenate(xx),np.concatenate(heur),ev
def batch_qa(m,rows):
    l=[];x=[];h=[];e=[]
    for i in range(0,len(rows),160):
        a,b,c,d=qa_features(m,rows[i:i+160]);l.append(a);x.append(b);h.append(c);e.extend(d)
    return np.concatenate(l),np.concatenate(x),np.concatenate(h),e
def fit_qa(m,rows):
    require(rows and all(r['split']=='train' for r in rows),'QA fit train only')
    l,x,_,_=batch_qa(m,rows);y=[];pairs=[];start=0
    for r in rows:
        n=len(r['options']);g=r['gold'];y.extend(int(i==g) for i in range(n))
        if g>=0:pairs.extend((start+g,start+i,.5) for i in range(n) if i!=g)
        start+=n
    y=np.asarray(y,np.int32);require(len(y)==len(x),'QA candidate inventory')
    z=dict(lexical=fit_head(l,y),semantic=fit_head(x,y),mlps=[])
    tr={}
    for seed in RT_SEEDS:
        mm,t=fit_contrast_mlp(x,y,pairs,seed=seed,epochs=120);z['mlps'].append(mm);tr[str(seed)]=t
    return z,dict(rows=len(y),positive=int(y.sum()),pairs=len(pairs),traces=tr)
def qa_scores(m,heads,rows):
    l,x,h,e=batch_qa(m,rows);lex=score(heads['lexical'],l);sem=score(heads['semantic'],x);cont=np.mean([contrast_score(z,x) for z in heads['mlps']],axis=0)
    return {'question-only':h[:,0],'joint-lexical':h[:,1],'joint-semantic':h[:,2],'learned-lexical':lex,'learned-semantic':sem,'contrastive':cont,'ensemble':.5*sem+.5*cont},e
def predict(m,heads,policy,question,passage,options,language):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,evidenceCandidate=None,evidenceSpan=None)
    if not valid(question,passage,options,language):return dict(**base,decision='abstain',score=None,reason='missing-or-invalid-evidence')
    ss,ev=qa_scores(m,heads,[dict(question=question,passage=passage,options=options,language=language)])
    i,s,margin=top_score(ss['ensemble']);ok=margin>0 and s>=policy['strict']
    if ok:return dict(**{**base,'evidenceCandidate':options[i],'evidenceSpan':ev[0][i]},decision='review-only',score=s,reason='experimental-alignment-not-proof')
    return dict(**base,decision='abstain',score=s,reason='insufficient-calibrated-evidence')
