"""VIII.30: two-fact retrieval from a shared unlabelled text collection.
Gold annotations are used only by the training/evaluation harness.
"""
import numpy as np
from sklearn.preprocessing import normalize
from grounding_data import require
from contextual_data import norm, stable
from multilingual_semantic_model import hashtext, encode, INPUT
from alignment_model import fit_head, score, content

FEATURES=20
def fact_id(text):
    return stable('fact-v830:'+norm(text))
def checked_text(t,limit):
    return isinstance(t,str) and bool(t.strip()) and len(t)<=limit
def corpus(rows):
    texts={}
    for r in rows:
        for t in r['facts']:
            require(checked_text(t,450),'Fact bounds')
            texts.setdefault(fact_id(t),t)
    return [texts[k] for k in sorted(texts)]
def fit_idf(rows):
    require(rows and all(r['split']=='train' for r in rows),'IDF train only')
    x=hashtext(corpus(rows))
    return (np.log((1+x.shape[0])/(1+np.asarray((x>0).sum(axis=0)).ravel()))+1).astype(np.float32)
def rank_order(values):
    return np.argsort(-values,kind='stable')
class FactIndex:
    def __init__(self,texts,encoder,idf):
        require(all(checked_text(t,450) for t in texts) and len(texts)<=20000,'Fact index bounds')
        require(idf.shape==(INPUT,) and np.all(np.isfinite(idf)) and np.all(idf>=1),'IDF bounds')
        data={fact_id(t):t for t in sorted(texts)}
        self.ids=sorted(data);self.texts=[data[x] for x in self.ids]
        self.encoder=encoder;self.idf=idf
        if self.ids:
            self.lex=self.lexical(self.texts)
            self.sem=encode(encoder,self.texts,['en']*len(self.texts))
    def lexical(self,texts):
        return normalize(hashtext(texts).multiply(self.idf).tocsr())
    def search(self,question,options,exclude=()):
        """Only texts/choices and optional diagnostic exclusion IDs; no gold."""
        require(checked_text(question,500) and 2<=len(options)<=8 and all(checked_text(o,300) for o in options)
                and len({norm(o) for o in options})==len(options),'Query bounds')
        allowed=np.array([i for i,f in enumerate(self.ids) if f not in exclude],dtype=int)
        if len(allowed)<2:return None
        lex=self.lexical([question,*options]);sem=encode(self.encoder,[question,*options],['en']*(len(options)+1))
        L=(lex@self.lex.T).toarray();S=np.clip(sem@self.sem.T,0,1)
        mix=.72*L+.28*S
        # A question-wide shortlist and option-specific exploration.
        # Sorting by fact ID before stable ranking makes input order irrelevant.
        qrank=allowed[rank_order(L[0,allowed])]
        selected=set(allowed[rank_order(mix[0,allowed])[:24]])
        selected.update(qrank[:2])
        for k in range(1,len(options)+1):
            relevance=.35*mix[0]+.65*mix[k]
            selected.update(allowed[rank_order(relevance[allowed])[:8]])
        ix=np.array(sorted(selected),int)
        if len(ix)<2:return None
        u,v=np.triu_indices(len(ix),1);a,b=ix[u],ix[v]
        # Pair features are symmetric. Option-level signals are aggregated
        # across all options: neither gold nor option index is a feature.
        ql1,ql2=L[0,a],L[0,b];qs1,qs2=S[0,a],S[0,b]
        q1,q2=mix[0,a],mix[0,b]
        la,lb=L[1:,a],L[1:,b];sa,sb=S[1:,a],S[1:,b]
        ma,mb=mix[1:,a],mix[1:,b]
        def assign(x,y,aa,bb):
            return np.maximum(np.sqrt(np.clip(x*bb,0,1)),np.sqrt(np.clip(y*aa,0,1)))
        al=assign(ql1,ql2,la,lb);ase=assign(qs1,qs2,sa,sb);am=assign(q1,q2,ma,mb)
        best=np.sort(am,axis=0);bridge=np.asarray(self.lex[a].multiply(self.lex[b]).sum(axis=1)).ravel()
        bridge_sem=np.clip(np.einsum('ij,ij->i',self.sem[a],self.sem[b]),0,1)
        # Lexical shared tokens beyond question/option terms: an explicit
        # bridge cue, not a proof of logical entailment.
        qwords=set(content(question));words=[set(content(t)) for t in self.texts] if not hasattr(self,'words') else self.words
        self.words=words
        shared=np.array([len((words[i]&words[j])-qwords)/max(1,len(words[i]|words[j])) for i,j in zip(a,b)],np.float32)
        f=np.column_stack([np.maximum(ql1,ql2),np.minimum(ql1,ql2),np.maximum(qs1,qs2),np.minimum(qs1,qs2),
            np.maximum(q1,q2),np.minimum(q1,q2),la.max(axis=0),lb.max(axis=0),
            al.max(axis=0),ase.max(axis=0),best[-1],best[-1]-best[-2],
            bridge,bridge_sem,shared,np.maximum(la,lb).max(axis=0),np.minimum(la,lb).max(axis=0),
            np.maximum(ma,mb).mean(axis=0),np.maximum(la.max(axis=0),lb.max(axis=0)),np.minimum(la.max(axis=0),lb.max(axis=0))]).astype(np.float32)
        # Symmetrize adjacent max-option columns too.
        f[:,6],f[:,7]=f[:,18].copy(),f[:,19].copy()
        require(f.shape==(len(a),FEATURES) and np.isfinite(f).all(),'Pair feature bounds')
        heuristic=.52*best[-1]+.20*np.maximum(q1,q2)+.18*bridge+.10*shared
        return dict(a=a,b=b,features=f,heuristic=heuristic,lexical=tuple(sorted(qrank[:2])),shortlist=ix)
    def pair(self,c,i):
        return tuple(sorted((int(c['a'][i]),int(c['b'][i]))))
    def fact_ids(self,pair):return tuple(self.ids[i] for i in pair)
    def passage(self,pair):return ' '.join(self.texts[i] for i in pair)
    def result(self,question,options,head,exclude=()):
        c=self.search(question,options,exclude)
        if c is None:return None
        p=score(head,c['features']);order=rank_order(p);horder=rank_order(c['heuristic'])
        return dict(lexical=c['lexical'],heuristic=self.pair(c,horder[0]),learned=self.pair(c,order[0]),
                    top5=[self.pair(c,i) for i in order[:5]],shortlist=set(c['shortlist'].tolist()),
                    confidence=float(p[order[0]]),margin=float(p[order[0]]-p[order[1]]) if len(order)>1 else float(p[order[0]]))
def fit_pairs(index,rows):
    require(rows and all(r['split']=='train' for r in rows),'Pair fit train only')
    xs=[];ys=[];eligible=0
    lookup={x:i for i,x in enumerate(index.ids)}
    for r in rows:
        c=index.search(r['question'],r['options'])
        if c is None:continue
        gold=sorted(lookup[fact_id(t)] for t in r['facts'])
        correct=np.flatnonzero((c['a']==gold[0])&(c['b']==gold[1]))
        if len(correct)!=1:continue
        eligible+=1;pos=int(correct[0])
        order=rank_order(c['heuristic']);hard=[int(i) for i in order if i!=pos][:48]
        # Fixed seeded random negatives from remaining candidates.
        neg=np.setdiff1d(np.arange(len(order)),[pos,*hard])
        rng=np.random.default_rng(int(stable(r['id'])[:8],16));random=rng.choice(neg,size=min(16,len(neg)),replace=False).tolist()
        ids=[pos,*hard,*random];xs.append(c['features'][ids]);ys.extend([1]+[0]*(len(ids)-1))
    require(xs,'No pair supervision')
    m=fit_head(np.concatenate(xs),np.array(ys))
    return m,dict(questions=len(rows),positivePairs=eligible,trainingPairs=len(ys),candidateRecall=eligible/len(rows),negatives='other candidate pairs; potentially valid alternative evidence')
