"""Independent question answerability and proposition alignment (CPU only).

Text-only features. The sentence head learns weak gold-span localisation,
and is cross-fitted by article for downstream heads. No label, source,
article identifier or annotation offset is an inference feature.
"""
import collections,math,re
import numpy as np
from sklearn.linear_model import LogisticRegression
from grounding_data import require
from contextual_data import norm
from scope_data import TOKEN,whole
from scope_model import safe_save,safe_load,linear_shapes
from contextual_eval import binary_predict

STOP=set("""
a an the of at on in to for by as or and is are was were be been being has have had do does did this that these those it its which what who where when why how much many from with into about during than not
le la les l un une des de du d au aux en et ou à par pour dans sur avec est sont était étaient été être ce ces cette cet se son sa ses que qui quel quelle quels quelles quoi où quand comment combien dont ne pas
i e të te në me nga për dhe apo ose që si cili cila cilat cilët çfarë çka kush ku kur pse sa është janë ishte ishin se një kjo ky këto ata ato ai ajo
""".split())
TYPE_WORDS=(
    {'when','date','year','quand','année','date','kur','vit','viti','datë'},
    {'who','whom','qui','kush'},
    {'where','location','où','lieu','ku','vend'},
    {'many','much','combien','nombre','sa','numri'})
SENT_DIM=19
Q_DIM=21
CLAIM_DIM=Q_DIM+18
WORD=re.compile(r'[^\W_]+',re.UNICODE)

def tokens(t):return WORD.findall(norm(t))
def content(t):
    ts=tokens(t);return [x for x in ts if x not in STOP] or ts
def grams(ts):return set(zip(ts,ts[1:]))
def trigrams(t):
    s=' '.join(content(t));return {s[i:i+3] for i in range(max(0,len(s)-2))}
def ratio(a,b):return float(a)/b if b else 0.
def match(a,b):return ratio(len(a&b),len(a))
def types(q):
    qs=set(tokens(q));return [float(bool(qs&w)) for w in TYPE_WORDS]
def shape(t):
    ts=tokens(t);return [float(bool(re.search(r'\d',t))),float(bool(re.search(r'(?<!\d)[12]\d{3}(?!\d)',t))),float(any(x[:1].isupper() for x in WORD.findall(t))),float(len(ts)<=3)]
def segments(text):
    require(isinstance(text,str) and 0<len(text)<=2000 and text.strip(),'Passage text bounds')
    # Preserve offsets; sentence segmentation is approximate (abbreviations).
    spans=[];start=0
    for m in re.finditer(r'(?<=[.!?;])\s+',text):
        end=m.start()
        if text[start:end].strip():spans.append((start,end,text[start:end]))
        start=m.end()
    if text[start:].strip():spans.append((start,len(text),text[start:]))
    require(spans and len(spans)<=2000,'Sentence spans')
    return spans

def fit_idf(records):
    require(records and all(p['split']=='train' for p in records),'IDF train only')
    counts=collections.Counter();n=len(records)
    for p in records:counts.update(set(tokens(p['passage'])))
    return {t:float(math.log((n+1)/(c+1))+1) for t,c in sorted(counts.items())}
def local_features(q,s,idf):
    qt=content(q);st=content(s);a=set(qt);b=set(st);both=a&b;w=lambda x:idf.get(x,1.)
    qa=types(q);sh=shape(s);ng=grams(qt)
    f=[ratio(sum(w(x) for x in both),sum(w(x) for x in a)),match(a,b),match(b,a),ratio(len(both),len(a|b)),
       match(ng,grams(st)),match(trigrams(q),trigrams(s)),ratio(len(both),max(1,len(qt))),
       min(len(qt),60)/60,min(len(st),160)/160,float(whole(q,s)),float(bool(set(re.findall(r'\d+',q))&set(re.findall(r'\d+',s)))),
       float(bool(re.search(r'\b(?:not|never|no|ne|pas|jamais|nuk|asnjë)\b',norm(q)))==bool(re.search(r'\b(?:not|never|no|ne|pas|jamais|nuk|asnjë)\b',norm(s)))),
       *qa,sh[0],sh[1],sh[2]]
    require(len(f)==SENT_DIM,'Sentence feature dimensions')
    return f

def fit_head(x,y):
    x=np.asarray(x,np.float32);y=np.asarray(y,np.int32)
    require(x.ndim==2 and len(x)==len(y) and set(y)=={0,1} and np.isfinite(x).all(),'Head train data')
    mean=x.mean(axis=0);scale=np.maximum(x.std(axis=0),.02)
    model=LogisticRegression(C=1.,max_iter=600,class_weight='balanced',random_state=824).fit(np.clip((x-mean)/scale,-12,12),y)
    return dict(mean=mean.astype(np.float32),scale=scale.astype(np.float32),coef=model.coef_[0].astype(np.float32),bias=model.intercept_.astype(np.float32))
def score(model,x):return binary_predict(model,x)

def localisation_examples(records,idf):
    require(records and all(r['split']=='train' for r in records),'Sentence training split')
    f=[];labels=[];kinds=collections.Counter()
    for p in records:
        ss=segments(p['passage'])
        for q in p['qas']:
            valid=q['answers'];m=[any(i<=v['start'] and v['start']+len(v['text'])<=j for v in valid) for i,j,_ in ss]
            # Do not train a gold-answerable query as impossible if sentence cut
            # spans the answer. Other sentences containing the same gold text
            # but lacking an annotated offset are ambiguous, not negatives.
            if not q['impossible'] and not any(m):continue
            for (i,j,s),y in zip(ss,m):
                if not y and not q['impossible'] and any(whole(v['text'],s) for v in valid):continue
                f.append(local_features(q['question'],s,idf));labels.append(int(y))
                kinds['annotated-span' if y else 'human-impossible-sentence' if q['impossible'] else 'weak-other-sentence']+=1
    return np.asarray(f,np.float32),np.asarray(labels,np.int32),dict(kinds)
def train_ranker(records):
    idf=fit_idf(records);x,y,k=localisation_examples(records,idf);m=fit_head(x,y)
    return (idf,m),dict(records=len(y),positive=int(y.sum()),kinds=k,groups=len({r['group'] for r in records}))

def stats(values):
    v=np.asarray(values,np.float32);ordered=np.sort(v);top=float(ordered[-1]);second=float(ordered[-2]) if len(v)>1 else top
    return [top,second,top-second,float(v.mean()),float(v.min()),float(v.std()),float((v>=.5).mean()),min(len(v),64)/64]

class FeatureBank:
    def __init__(self,ranker):
        self.idf,self.model=ranker;self.cache={}
    def query(self,q,p):
        require(isinstance(q,str) and 0<len(q)<=500 and q.strip(),'Question text bounds')
        key=(q,p)
        if key not in self.cache:
            seg=segments(p);ss=[t for _,_,t in seg]
            xx=np.asarray([local_features(q,s,self.idf) for s in ss],np.float32);scores=score(self.model,xx)
            qt=content(q);pt=content(p)
            f=[*stats(scores),*stats(xx[:,0]),match(set(qt),set(pt)),*types(q)]
            require(len(f)==Q_DIM,'Answerability feature dimensions')
            self.cache[key]=(seg,xx,scores,np.asarray(f,np.float32))
        return self.cache[key]
    def qfeatures(self,rows):
        return np.asarray([self.query(r['question'],r['passage'])[3] for r in rows],np.float32)
    def candidate(self,q,p,a):
        require(isinstance(a,str) and 0<len(a)<=150 and a.strip(),'Candidate text bounds')
        seg,x,scores,qf=self.query(q,p);mask=np.asarray([whole(a,s) for _,_,s in seg],bool)
        eligible=bool(whole(a,p) and mask.any())
        top=float(scores.max());anchor=float(scores[mask].max()) if mask.any() else 0.
        lex=float(x[mask,0].max()) if mask.any() else 0.
        best=float(x[:,0].max());ct=set(content(a));qt=set(content(q));sh=shape(a);ty=types(q)
        f=[*qf,float(whole(a,p)),float(mask.any()),float(mask.mean()),anchor,top-anchor,float((scores>anchor+1e-7).mean()),
           lex,best-lex,match(ct,qt),match(qt,ct),min(len(tokens(a)),25)/25,float(whole(a,q)),
           sh[0],sh[1],sh[2],sh[3],ty[0]*max(sh[0],sh[1]),ty[1]*sh[2]]
        require(len(f)==CLAIM_DIM,'Claim feature dimensions')
        return np.asarray(f,np.float32),eligible
    def cfeatures(self,rows):
        r=[self.candidate(x['question'],x['passage'],x['answer']) for x in rows]
        return np.asarray([x[0] for x in r],np.float32),np.asarray([x[1] for x in r],bool)

def save_head(directory,name,m):
    return safe_save(directory/(name+'.npz'),m)
def load_head(directory,name,meta,n):
    m=safe_load(directory/(name+'.npz'),meta,linear_shapes(n))
    require(np.all(m['scale']>=.019),'Bad head scale')
    return m
