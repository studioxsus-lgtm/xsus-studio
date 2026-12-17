"""Learn direct dependency role alignment from raw surface words only.
Predicate surface index and requested role are explicit inputs, not a
claim that the predicate or question was parsed by the model.
"""
import collections,re,math
import numpy as np
from scipy import sparse
from sklearn.feature_extraction import FeatureHasher
from sklearn.linear_model import LogisticRegression
from grounding_data import require
from alignment_model import fit_head,score,STOP
from scope_model import sigmoid,safe_save,safe_load,linear_shapes
from contextual_data import stable
from relation_data import surface,ROLES,LANGS
from scope_study import calibrate,report_metrics

HASH=32768
DIM=30
PREP=set("in on at by of for from with to into over under near after before between during without through about along across against upon around below de du des à au aux dans sur sous par pour avec sans vers entre chez depuis avant après pendant en près contre parmi te tek në nga prej për me pa mbi nën pranë pas para gjatë ndërmjet deri drejt sipas kundër".split())
PRON=set("i you he she it we they me him her us them who which that what je tu il elle on nous vous ils elles me moi lui leur eux se qui que unë ti ai ajo ne ju ata ato më të e i u kush".split())
DET=set("a an the this that these those each every some any le la les un une des du ce cette ces quel quelle një ky kjo këta këto atë këtë çdo".split())

def queries(records):
    out=[]
    for r in records:
        n=len(surface(r['text']))
        for p in r['predicates']:
            h=p['head']
            for role in ROLES:
                if role in p['incomplete']:continue
                gold=sorted({x['dependent'] for x in r['links'] if x['head']==h and x['role']==role})
                if role in p['present'] and not gold:continue
                other=sorted({x['dependent'] for x in r['links'] if x['head']==h and x['role']!=role})
                out.append(dict(id=r['id']+':'+str(h)+':'+role,group=r['group'],source='ud',language=r['language'],split=r['split'],text=r['text'],head=h,role=role,gold=gold,otherRole=other,kind='present-role' if gold else 'absent-role'))
    require(len({x['id'] for x in out})==len(out),'Unique role query')
    return out

def candidate_rows(qs):
    rows=[];ranges=[]
    for q in qs:
        words=surface(q['text']);require(0<=q['head']<len(words) and q['role'] in ROLES and q['language'] in LANGS,'Role query bounds')
        start=len(rows)
        for i in range(len(words)):
            if i==q['head']:continue
            rows.append(dict(query=q,candidate=i,label=int(i in q['gold'])))
        ranges.append((start,len(rows)))
    return rows,ranges

def lexical(t):return t.casefold()
def features(q,c):
    words=surface(q['text']);h=q['head'];n=len(words);role=q['role'];l=q['language']
    require(0<=h<n and 0<=c<n and h!=c and role in ROLES and l in LANGS,'Role input')
    ws=[x[2] for x in words];ts=[lexical(t) for t in ws]
    cand=ts[c];verb=ts[h];prev=ts[c-1] if c else '';nxt=ts[c+1] if c+1<n else '';delta=c-h
    dist=abs(delta);left=min(c,h);right=max(c,h);between=q['text'][words[left][1]:words[right][0]]
    before=ts[max(0,c-3):c];head_before=ts[max(0,h-2):h];head_after=ts[h+1:h+3]
    f=[float(delta>0),delta/45,dist/45,1./dist,c/n,h/n,n/45,
       float(ws[c][0].isupper()),float(cand.isdigit()),min(len(cand),25)/25,min(len(verb),25)/25,float(cand in STOP),
       float(cand in PRON),float(cand in DET),float(cand in PREP),float(prev in PREP),
       float(prev in DET),float(nxt in PREP),float(any(t in PREP for t in before)),float(any(t in PREP for t in ts[left+1:right])),
       min(len(re.findall(r'[,;:.!?]',between)),6)/6,float(bool(re.search(r'[,;:.!?]',between))),float(prev in PRON),float(nxt in PRON),
       *[float(role==r) for r in ROLES],*[float(l==v) for v in LANGS]]
    require(len(f)==DIM,'UD dimension')
    direction='R' if delta>0 else 'L';bucket=str(min(dist,6));cond=role+'|'+l+'|'
    tokens=[cond+'bias',cond+'dir:'+direction,cond+'dist:'+direction+bucket,
            cond+'dep:'+cand,cond+'head:'+verb,cond+'prev:'+prev,cond+'next:'+nxt,
            cond+'depPrev:'+prev+' '+cand,cond+'depNext:'+cand+' '+nxt,
            cond+'headPrev:'+' '.join(head_before),cond+'headNext:'+' '.join(head_after)]
    for tag,t in [('d',cand),('h',verb),('p',prev),('n',nxt)]:
        for i in (1,2,3,4):
            if len(t)>=i:tokens.extend([cond+tag+'pre:'+t[:i],cond+tag+'suf:'+t[-i:],
                                         role+'|'+tag+'pre:'+t[:i],role+'|'+tag+'suf:'+t[-i:]])
    return np.asarray(f,np.float32),tokens
def matrix(rows):
    x=[];tok=[]
    for r in rows:
        a,b=features(r['query'],r['candidate']);x.append(a);tok.append(b)
    x=np.asarray(x,np.float32)
    z=FeatureHasher(n_features=HASH,input_type='string',alternate_sign=False,dtype=np.float32).transform(tok)
    return x,sparse.hstack([sparse.csr_matrix(x),z],format='csr',dtype=np.float32)
def sparse_eval(m,x):return sigmoid(np.asarray(x@m['coef']+m['bias'][0]).ravel())
def sparse_shapes():return dict(coef=(DIM+HASH,),bias=(1,))
def fit_sparse(x,y,w,paired=None):
    if paired:
        aa=np.asarray([a for a,b in paired],int);bb=np.asarray([b for a,b in paired],int)
        dx=x[aa]-x[bb];weights=np.full(len(aa),w.sum()/(2*len(aa)),np.float32)
        x=sparse.vstack([x,dx,-dx],format='csr');y=np.concatenate([y,np.ones(len(aa)),np.zeros(len(aa))]);w=np.concatenate([w,weights,weights])
    model=LogisticRegression(C=1.5,max_iter=400,random_state=826).fit(x,y,sample_weight=w)
    return dict(coef=model.coef_[0].astype(np.float32),bias=model.intercept_.astype(np.float32))
def fit(qs):
    require(qs and all(r['split']=='train' for r in qs),'UD training split')
    rows,ranges=candidate_rows(qs);y=np.array([r['label'] for r in rows],np.int32)
    x,z=matrix(rows);w=np.zeros(len(y),np.float32);pair=[]
    for q,(a,b) in zip(qs,ranges):
        ps=[i for i in range(a,b) if y[i]];ns=[i for i in range(a,b) if not y[i]]
        if ps:
            w[ps]=.5/len(ps);w[ns]=.5/len(ns)
        else:w[ns]=1./len(ns)
        # True other-role dependents before distance distractors.
        ns=sorted(ns,key=lambda i:(rows[i]['candidate'] not in q['otherRole'],abs(rows[i]['candidate']-q['head']),rows[i]['candidate']))
        pair.extend((i,j) for i in ps for j in ns[:4])
    w*=len(w)/w.sum()
    # Dense is a transparent class-balanced baseline, not a production parser.
    m=dict(dense=fit_head(x,y),context=fit_sparse(z,y,w),contrast=fit_sparse(z,y,w,pair))
    return m,dict(queries=len(qs),present=sum(bool(q['gold']) for q in qs),absent=sum(not q['gold'] for q in qs),candidates=len(rows),positive=int(y.sum()),contrastivePairs=len(pair))
VARIANTS=('nearest','dense','context','contrast')
def scores(m,rows):
    x,z=matrix(rows)
    nearest=np.asarray([1./abs(r['candidate']-r['query']['head']) for r in rows],np.float32)
    return dict(zip(VARIANTS,(nearest,score(m['dense'],x),sparse_eval(m['context'],z),sparse_eval(m['contrast'],z))))
def ranked(qs,rows,ranges,prob):
    rr=[]
    for q,(a,b) in zip(qs,ranges):
        ix=sorted(range(a,b),key=lambda i:(-float(prob[i]),rows[i]['candidate']))
        top=ix[0];order=[rows[i]['candidate'] for i in ix];hits=[i+1 for i,c in enumerate(order) if c in q['gold']]
        rr.append(dict(id=q['id'],group=q['group'],source=q['source'],language=q['language'],split=q['split'],kind=q['kind'],role=q['role'],label=int(rows[top]['candidate'] in q['gold']),score=float(prob[top]),margin=float(prob[top]-prob[ix[1]]) if len(ix)>1 else float(prob[top]),candidate=rows[top]['candidate'],rank=min(hits) if hits else None,gold=q['gold']))
    return rr
def evaluate(m,qs,locks=None):
    rows,ranges=candidate_rows(qs);sp=scores(m,rows);out={};preds={};new={}
    for v,p in sp.items():
        rr=ranked(qs,rows,ranges,p);s=np.asarray([r['score'] for r in rr]);e=np.ones(len(rr),bool)
        lock=calibrate(rr,s,e,'label') if locks is None else locks[v];new[v]=lock
        def top(xs):
            pres=[r for r in xs if r['gold']];absent=[r for r in xs if not r['gold']]
            strict=[r for r in xs if r['score']>=lock['strict']]
            return dict(queries=len(xs),present=len(pres),absent=len(absent),top1=sum(r['rank']==1 for r in pres or [])/len(pres) if pres else None,top3=sum(r['rank'] is not None and r['rank']<=3 for r in pres)/len(pres) if pres else None,mrr=float(np.mean([1/r['rank'] for r in pres])) if pres else None,strictCorrect=sum(r['label'] for r in strict),strictWrong=sum(not r['label'] for r in strict),strictAbsent=sum(not r['gold'] for r in strict))
        out[v]=dict(metrics=top(rr),byLanguage={l:top([r for r in rr if r['language']==l]) for l in LANGS},byRole={r:top([q for q in rr if q['role']==r]) for r in ROLES},selective=report_metrics(rr,s,e,'label',lock,['kind','language','role']))
        preds[v]=rr
    return new,out,preds

def predict(state,text,head,role,language):
    m,locks=state
    require(isinstance(text,str) and 1<=len(text)<=500 and text.strip() and role in ROLES and language in LANGS,'UD runtime input')
    ws=surface(text);require(2<=len(ws)<=60 and type(head) is int and 0<=head<len(ws),'Predicate index')
    q=dict(text=text,head=head,role=role,language=language,gold=[],otherRole=[],id='runtime',group='runtime',source='ud',split='runtime',kind='unlabelled')
    rows,ranges=candidate_rows([q]);p=scores(m,rows)['contrast'];r=ranked([q],rows,ranges,p)[0]
    accepted=r['score']>=locks['contrast']['strict'];a,b,t=ws[r['candidate']]
    return dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,role=role,predicateIndex=head,score=r['score'],syntacticCandidate=dict(text=t,start=a,end=b,index=r['candidate']) if accepted else None,decision='review-only' if accepted else 'abstain')
