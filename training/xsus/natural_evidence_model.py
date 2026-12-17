"""Text-only multilingual natural-passage ranking and review evidence offsets."""
import re,collections,math
import numpy as np
from grounding_data import require
from contextual_data import norm
from alignment_model import content,tokens,trigrams,grams,match,ratio,segments,local_features,score,fit_head
from contrast_model import fit_contrast_mlp,contrast_score,stem,numeric,proper,NEG
from natural_evidence_data import LANGS
BASE_DIM=50
DIM=BASE_DIM*3
def valid(q,p,opts,l):
    return l in LANGS and isinstance(q,str) and 1<=len(q)<=350 and bool(q.strip()) and isinstance(p,str) and 1<=len(p)<=2000 and bool(p.strip()) and isinstance(opts,(list,tuple)) and len(opts)==4 and all(isinstance(a,str) and 1<=len(a)<=300 and bool(a.strip()) for a in opts) and len({norm(a) for a in opts})==4
def sig(t):
    x=content(t);a=set(x);return dict(raw=t,words=a,stems={stem(w) for w in a},chars=trigrams(t),grams=grams(x),num=numeric(t),proper=proper(t),neg=bool(set(tokens(t))&NEG),len=len(x))
def weighted(a,b,idf):
    return sum(idf.get(x,1.) for x in a&b)/max(1e-8,sum(idf.get(x,1.) for x in a))
def sim(a,b,idf):
    return np.array([weighted(a['words'],b['words'],idf),match(a['stems'],b['stems']),match(a['chars'],b['chars']),match(a['grams'],b['grams']),ratio(len(a['words']&b['words']),len(a['words']|b['words']))],np.float32)
def smax(x):return float(np.max(x)) if len(x) else 0.
def candidates(q,p,opts,lang,ranker):
    require(valid(q,p,opts,lang),'Natural evidence input')
    idf,head=ranker;qs=sig(q);doc=sig(p);sp=segments(p)
    # Exact source offsets; adjacent windows never cross the passage.
    windows=list(sp)+[(sp[i][0],sp[i+1][1],p[sp[i][0]:sp[i+1][1]]) for i in range(len(sp)-1)]
    # Bound complexity using source order, not labels or answers.
    windows=windows[:120];ss=[sig(a[2]) for a in windows]
    qsim=np.asarray([sim(qs,s,idf) for s in ss],np.float32)
    wq=.55*qsim[:,0]+.25*qsim[:,1]+.20*qsim[:,2]
    learned=score(head,np.asarray([local_features(q,s[2],idf) for s in windows],np.float32))
    dx=[];ev=[];heur=[]
    for a in opts:
        ans=sig(a);as_doc=sim(ans,doc,idf);qa=sim(qs,ans,idf);aq=sim(ans,qs,idf)
        aa=np.asarray([sim(ans,s,idf) for s in ss],np.float32)
        residual=ans['words']-qs['words'];rstem={stem(x) for x in residual}
        res=np.array([weighted(residual,s['words'],idf) for s in ss],np.float32)
        ress=np.array([match(rstem,s['stems']) for s in ss],np.float32)
        wa=.45*aa[:,0]+.30*aa[:,1]+.25*aa[:,2]
        qr=.65*wq+.35*learned
        # The evidence signal rewards answer overlap and question context
        # jointly; no answer offset or literal-match requirement at inference.
        joint=np.sqrt(np.clip(qr*wa,0.,1.));jointlex=np.sqrt(np.clip(wq*wa,0.,1.))
        # Residual option words not simply copied from question.
        comb=.7*joint+.3*(.5*res+.5*ress) if residual else joint
        i=int(np.argmax(comb));j=int(np.argmax(wa));k=int(np.argmax(qr));b=ss[i]
        n=ans['num'];pn=doc['num'];sn=b['num'];names=ans['proper']
        f=[*as_doc,*qa,*aq,
           float(wq.max()),float(learned.max()),float(wa.max()),float(joint.max()),float(jointlex.max()),float(comb.max()),
           float(wa[i]),float(qr[i]),float(wq[i]),float(learned[i]),float(res[i]),float(ress[i]),
           float(wa[k]),float(qr[j]),float(aa[i,0]),float(aa[i,1]),float(aa[i,2]),
           float(aa[:,0].mean()),float(wa.mean()),float(joint.mean()),float(wa.max()-wa[k]),
           float(qr.max()-qr[i]),float(weighted(residual,doc['words'],idf)),float(bool(residual)),
           float(bool(n)),match(n,pn),match(n,sn),float(bool(n-pn)),match(names,doc['proper']),
           match(names,b['proper']),float(ans['neg']==b['neg']),float(qs['neg']==b['neg']),
           min(ans['len'],30)/30,min(len(set(ans['words'])),30)/30,
           float(norm(a) in norm(p))]
        require(len(f)==BASE_DIM,'Natural feature dimension')
        dx.append(f)
        start,end,txt=windows[i]
        ev.append(dict(start=start,end=end,text=txt,localScore=float(comb[i])))
        heur.append((float(qa[0]),float(as_doc[0]),float(jointlex.max()),float(comb.max())))
    x=np.asarray(dx,np.float32)
    # Candidate-relative evidence, independent of presentation order.
    other=np.stack([np.max(np.delete(x,i,axis=0),axis=0) for i in range(len(x))])
    relative=np.concatenate([x,x-other,x-x.mean(axis=0)],axis=1)
    require(relative.shape==(4,DIM) and np.isfinite(relative).all(),'Natural features')
    return relative,ev,np.asarray(heur,np.float32)
def batch(rows,ranker):
    xx=[];ee=[];hh=[]
    for r in rows:
        x,e,h=candidates(r['question'],r['passage'],r['options'],r['language'],ranker);xx.append(x);ee.append(e);hh.append(h)
    return np.concatenate(xx),ee,np.concatenate(hh)
def fit_heads(x,rows):
    require(all(r['split']=='train' for r in rows) and x.shape==(len(rows)*4,DIM),'Training only')
    y=np.array([float(i==r['gold']) for r in rows for i in range(4)],np.int32)
    pairs=[(j*4+r['gold'],j*4+k,.5) for j,r in enumerate(rows) if r['gold']>=0 for k in range(4) if k!=r['gold']]
    linear=fit_head(x,y);ms=[];tr={}
    for seed in (828,1828):
        m,t=fit_contrast_mlp(x,y,pairs,seed=seed,epochs=140);ms.append(m);tr[str(seed)]=t
    return dict(linear=linear,mlps=ms),dict(rows=len(y),positive=int(y.sum()),pairs=len(pairs),training=tr)
def scores(model,rows):
    x,e,h=batch(rows,model['ranker'])
    linear=score(model['linear'],x);contrast=np.mean([contrast_score(z,x) for z in model['mlps']],axis=0)
    return {'question-only':h[:,0],'document-lexical':h[:,1],'local-lexical':h[:,2],'ranker-joint':h[:,3],'linear':linear,'contrastive':contrast,'ensemble':.5*linear+.5*contrast},e
def top_score(p):
    ix=np.argsort(-p,kind='stable');a,b=int(ix[0]),int(ix[1]);margin=float(p[a]-p[b])
    # Fixed confidence combines unary support with discriminative margin.
    return a,float(p[a])*(.5+.5*margin),margin
def predict(model,policy,question,passage,options,language):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,evidenceCandidate=None,evidenceSpan=None)
    if not valid(question,passage,options,language):return dict(**base,decision='abstain',reason='invalid-or-missing-evidence',score=None)
    ss,ev=scores(model,[dict(question=question,passage=passage,options=options,language=language)])
    a,s,margin=top_score(ss['ensemble']);ok=s>=policy['strict'] and margin>0
    if not ok:return dict(**base,decision='abstain',reason='insufficient-calibrated-support',score=s)
    return dict(**{**base,'evidenceCandidate':options[a],'evidenceSpan':ev[0][a]},decision='review-only',reason='text-alignment-hint-not-proof',score=s)
