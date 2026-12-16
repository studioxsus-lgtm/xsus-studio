"""Experimental neural evidence graph and word pointer; no hosted model or rule solver."""
import argparse
import collections
import hashlib
import json
import pathlib
import random
import re
import time
import unicodedata
from dataclasses import asdict, dataclass

import torch
from torch import nn
from torch.nn import functional as F

from reasoning_data import DIR, build, digest, require, words
from scale import atomic_write

MAX_S, MAX_T, MAX_Q = 12, 24, 40


def normalized(s): return unicodedata.normalize('NFC',s).casefold()


def vocabulary(rows):
    require(rows and all(r['split']=='train' for r in rows),'Vocabulary must use training only')
    c=collections.Counter(normalized(m[0]) for r in rows for text in (r['passage'],r['question']) for m in words(text))
    return ['<pad>','<unk>']+sorted(k for k,n in c.items() if n>=5)


def shape(s):
    return [float(s.isalpha()),float(s.isdecimal()),float(any(c.isalpha() for c in s) and any(c.isdecimal() for c in s)),float(s.istitle()),float(not any(c.isalnum() for c in s))]


def split_sentences(passage):
    require(isinstance(passage,str) and 0<len(passage)<=6000 and passage==unicodedata.normalize('NFC',passage),'Invalid passage')
    require(not any(unicodedata.category(c) in ('Cc','Cs','Cf') for c in passage),'Invalid passage controls')
    spans=[m for m in re.finditer(r'[^.!?]+(?:[.!?]+|$)',passage) if m[0].strip()]
    require(1<=len(spans)<=MAX_S,'Sentence budget exceeded')
    return spans


def encode(passage, question, vocab):
    """Only raw passage/question are input. Return tensors and original word spans."""
    require(isinstance(question,str) and 0<len(question)<=1000 and question==unicodedata.normalize('NFC',question) and not any(unicodedata.category(c) in ('Cc','Cs','Cf') for c in question),'Invalid question')
    sv=split_sentences(passage); qt=words(question); require(0<len(qt)<=MAX_Q,'Question token budget exceeded')
    table={w:i for i,w in enumerate(vocab)}; qn=[normalized(m[0]) for m in qt]; qset=set(qn)
    token_lists=[[(m[0],s.start()+m.start(),s.start()+m.end()) for m in words(s[0])] for s in sv]; require(all(0<len(x)<=MAX_T for x in token_lists),'Sentence token budget exceeded')
    norms=[[normalized(w) for w,_,_ in ss] for ss in token_lists]; sets=[set(s) for s in norms]; df=collections.Counter(w for ss in sets for w in ss)
    def rarity(w): return 1.0/df[w] if w in df else 0.
    p=torch.zeros(MAX_S,MAX_T,dtype=torch.long); pq=torch.zeros(MAX_S,MAX_T,8); q=torch.zeros(MAX_Q,dtype=torch.long); qs=torch.zeros(MAX_Q,5); edges=torch.zeros(MAX_S,MAX_S,2); spans=[]
    for i,ss in enumerate(token_lists):
        for j,(w,a,b) in enumerate(ss):
            v=normalized(w); p[i,j]=table.get(v,1); pq[i,j]=torch.tensor(shape(w)+[float(v in qset), rarity(v) if v in qset else 0.,float(df[v]>1)]); spans.append((i*MAX_T+j+1,a,b,w))
    for i,m in enumerate(qt): q[i]=table.get(qn[i],1); qs[i]=torch.tensor(shape(m[0]))
    # Generic lexical links, not answer labels or parsed world facts.  Very frequent
    # shared terms are downweighted; self edges are removed.
    for i,a in enumerate(sets):
        for j,b in enumerate(sets):
            if i==j: continue
            shared={w for w in a&b if any(c.isalnum() for c in w)}
            if shared: edges[i,j]=torch.tensor([sum(rarity(w)**2 for w in shared),max(rarity(w) for w in shared)])
    return dict(p=p,pf=pq,q=q,qf=qs,edges=edges),spans


def preprocess(rows,vocab):
    items=[]
    for r in rows:
        features,spans=encode(r['passage'],r['question'],vocab)
        candidates=[i for i,_,_,w in spans if w==r['answer']]
        require((len(candidates)==1) if r['answer'] is not None else not candidates,'Invalid answer pointer')
        items.append(({**features,'target':torch.tensor(candidates[0] if candidates else 0)},spans))
    return items


@dataclass(frozen=True)
class Config:
    vocab:int
    width:int=48
    graph:bool=True

    def __post_init__(self):
        require(type(self.vocab) is int and 2<=self.vocab<=4096 and type(self.width) is int and 16<=self.width<=128 and self.width%2==0 and type(self.graph) is bool,'Invalid model config')


def pool(x,mask):
    return (x*mask.unsqueeze(-1)).sum(-2)/mask.sum(-1,keepdim=True).clamp(min=1)


class EvidencePointer(nn.Module):
    def __init__(self,c):
        super().__init__(); self.c=c; d=c.width
        self.embedding=nn.Embedding(c.vocab,d,padding_idx=0); self.pinput=nn.Linear(d+8,d); self.qinput=nn.Linear(d+5,d)
        self.pconv=nn.Conv1d(d,d,3,padding=1); self.qconv=nn.Conv1d(d,d,3,padding=1)
        self.pnorm=nn.LayerNorm(d); self.qnorm=nn.LayerNorm(d)
        self.sentence=nn.Sequential(nn.Linear(2*d+2,d),nn.GELU(),nn.Linear(d,d))
        self.first=nn.Sequential(nn.Linear(d,d),nn.GELU(),nn.Linear(d,1))
        self.edge=nn.Linear(2,1); self.second=nn.Sequential(nn.Linear(2*d+2,d),nn.GELU(),nn.Linear(d,d))
        self.pointer=nn.Sequential(nn.Linear(3*d+8,d),nn.GELU(),nn.Linear(d,1))
        self.null=nn.Sequential(nn.Linear(3*d,d),nn.GELU(),nn.Linear(d,1))

    def forward(self,p,pf,q,qf,edges):
        b,s,t=p.shape; mask=p.ne(0); sm=mask.any(-1); qm=q.ne(0)
        w=self.pinput(torch.cat([self.embedding(p),pf],-1))*mask.unsqueeze(-1)
        w=self.pnorm(w+self.pconv(w.reshape(b*s,t,-1).transpose(1,2)).transpose(1,2).reshape(b,s,t,-1)); w=w*mask.unsqueeze(-1)
        z=self.qinput(torch.cat([self.embedding(q),qf],-1))*qm.unsqueeze(-1); z=self.qnorm(z+self.qconv(z.transpose(1,2)).transpose(1,2)); question=pool(z,qm)
        qsent=question[:,None,:].expand(-1,s,-1); m=pf[...,5:7].amax(-2); local=self.sentence(torch.cat([pool(w,mask),qsent,m],-1))*sm.unsqueeze(-1)
        first=self.first(local).squeeze(-1).masked_fill(~sm,-1e4); attention=first.softmax(-1)
        if self.c.graph:
            edge=edges[...,0].gt(0)&sm[:,:,None]&sm[:,None,:]; weight=torch.sigmoid(self.edge(edges).squeeze(-1))*edge
            # Incoming learned messages from evidence sentences, with lexical edges.
            link=weight*attention[:,None,:]; linked=link@local; strength=link.sum(-1)
        else:
            linked=torch.zeros_like(local); strength=torch.zeros_like(attention)
        refined=self.second(torch.cat([local,linked,attention.unsqueeze(-1),strength.unsqueeze(-1)],-1))*sm.unsqueeze(-1)
        feat=torch.cat([w,qsent[:,:,None,:].expand(-1,-1,t,-1),refined[:,:,None,:].expand(-1,-1,t,-1),pf],-1)
        pointer=self.pointer(feat).squeeze(-1).masked_fill(~mask,-1e4).reshape(b,-1)
        null=self.null(torch.cat([question,pool(refined,sm),refined.masked_fill(~sm.unsqueeze(-1),-1e4).amax(1)],-1))
        return torch.cat([null,pointer],-1)


def batches(items,order,batch):
    for i in range(0,len(order),batch):
        a=[items[j][0] for j in order[i:i+batch]]; yield {k:torch.stack([x[k] for x in a]) for k in a[0]}


def fit(items,vocab,graph,epochs=20,seed=42,threads=4):
    require(1<=epochs<=100 and 1<=threads<=8,'Training budget exceeded'); torch.set_num_threads(threads); torch.manual_seed(seed); torch.use_deterministic_algorithms(True); rng=random.Random(seed)
    model=EvidencePointer(Config(len(vocab),graph=graph)); opt=torch.optim.AdamW(model.parameters(),lr=.002); losses=[]; steps=0; start=time.monotonic()
    for e in range(epochs):
        model.train(); order=list(range(len(items))); rng.shuffle(order); total=0
        for x in batches(items,order,32):
            y=x.pop('target'); opt.zero_grad(set_to_none=True); loss=F.cross_entropy(model(**x),y); require(torch.isfinite(loss),'Nonfinite loss'); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(),1.); opt.step(); steps+=1; total+=float(loss.detach())*len(y)
        losses.append(total/len(items))
        if e==0 or (e+1)%5==0 or e+1==epochs: print(json.dumps(dict(graph=graph,epoch=e+1,steps=steps,loss=losses[-1])),flush=True)
    return model,dict(config=asdict(model.c),parameters=sum(p.numel() for p in model.parameters()),epochs=epochs,seed=seed,threads=threads,batch=32,lr=.002,steps=steps,losses=losses,elapsedSeconds=time.monotonic()-start)


@torch.no_grad()
def predict(model,passage,question,vocab):
    model.eval(); features,spans=encode(passage,question,vocab); logits=model(**{k:v.unsqueeze(0) for k,v in features.items()})[0]; require(torch.isfinite(logits).all(),'Invalid inference logits')
    idx=int(logits.argmax()); return decode(idx,spans,passage,float(logits.softmax(0)[idx]))


def decode(idx,spans,passage,confidence):
    if idx==0: return dict(answer=None,start=None,end=None,confidence=confidence)
    match=next((x for x in spans if x[0]==idx),None); require(match is not None,'Pointer outside passage'); _,a,b,w=match; require(passage[a:b]==w,'Pointer offset mismatch')
    return dict(answer=w,start=a,end=b,confidence=confidence)


def load_checkpoint(path, expected_sha):
    path=pathlib.Path(path); require(isinstance(expected_sha,str) and re.fullmatch(r'[0-9a-f]{64}',expected_sha) and 0<path.stat().st_size<=16*1024*1024,'Invalid checkpoint identity/size')
    raw=path.read_bytes(); require(hashlib.sha256(raw).hexdigest()==expected_sha,'Checkpoint checksum mismatch')
    import io
    state=torch.load(io.BytesIO(raw),map_location='cpu',weights_only=True)
    require(state['schema']==1 and state['experimental'] is True and state['productionReady'] is False and state['audit']==json.loads((DIR/'audit-report.json').read_text()),'Checkpoint provenance mismatch')
    vocab=state['vocab']; cfg=Config(**state['config']); require(isinstance(vocab,list) and len(vocab)==cfg.vocab and vocab[:2]==['<pad>','<unk>'] and len(set(vocab))==len(vocab) and vocab[2:]==sorted(vocab[2:]) and digest(vocab)==state['vocabSha256'],'Invalid checkpoint vocabulary')
    model=EvidencePointer(cfg); expected=model.state_dict(); weights=state['model']; require(set(weights)==set(expected) and all(isinstance(v,torch.Tensor) and v.dtype==expected[k].dtype and v.shape==expected[k].shape and torch.isfinite(v).all() for k,v in weights.items()),'Invalid checkpoint tensors'); model.load_state_dict(weights,strict=True); model.eval(); return model,vocab


def metrics(rows):
    n=len(rows); a=[x for x in rows if x['reference'] is not None]; m=[x for x in rows if x['reference'] is None]
    return dict(records=n,exact=sum(x['exact'] for x in rows),answerable=len(a),answerableExact=sum(x['exact'] for x in a),missing=len(m),correctAbstentions=sum(x['exact'] for x in m),falseAbstentions=sum(x['answer'] is None for x in a),falseAnswers=sum(x['answer'] is not None for x in m))


@torch.no_grad()
def evaluate(model,rows,items):
    model.eval(); predictions=[]; offset=0
    for batch in batches(items,range(len(rows)),32):
        batch.pop('target'); scores=model(**batch); require(torch.isfinite(scores).all(),'Invalid evaluation logits'); probs=scores.softmax(-1); vals,ids=probs.max(-1)
        for idx,conf in zip(ids.tolist(),vals.tolist()):
            r=rows[offset]; result=decode(idx,items[offset][1],r['passage'],conf); offset+=1
            predictions.append(dict(id=r['id'],group=r['group'],task=r['task'],passageLanguage=r['passageLanguage'],questionLanguage=r['questionLanguage'],style=r['style'],reference=r['answer'],exact=result['answer']==r['answer'],question=r['question'],passage=r['passage'],**result))
    return {**metrics(predictions),'byTask':{k:metrics([x for x in predictions if x['task']==k]) for k in sorted({r['task'] for r in rows})},'byQuestionLanguage':{k:metrics([x for x in predictions if x['questionLanguage']==k]) for k in ('sq','en','fr')},'sameLanguage':metrics([x for x in predictions if x['questionLanguage']==x['passageLanguage']]),'crossLanguage':metrics([x for x in predictions if x['questionLanguage']!=x['passageLanguage']]),'seenTemplate':metrics([x for x in predictions if x['style']!=2]),'newTemplate':metrics([x for x in predictions if x['style']==2]),'samples':predictions}


def paired(eval_report,cf_report):
    original={r['group']:r for r in eval_report['samples']}; pairs=[(original[c['group']],c) for c in cf_report['samples']]
    return dict(pairs=len(pairs),bothExact=sum(a['exact'] and b['exact'] for a,b in pairs),changedToCorrect=sum(a['answer']!=b['answer'] and b['exact'] for a,b in pairs),unchanged=sum(a['answer']==b['answer'] for a,b in pairs))


def compact(report):
    def reduce_eval(e): return {k:v for k,v in e.items() if k!='samples'}
    return {**report,'runs':{k:{**v,'eval':reduce_eval(v['eval']),'counterfactual':reduce_eval(v['counterfactual'])} for k,v in report['runs'].items()}}


def main():
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument('--output',type=pathlib.Path,required=True); parser.add_argument('--epochs',type=int,default=20); parser.add_argument('--threads',type=int,default=4); a=parser.parse_args()
    parts,audit=build(); require(audit==json.loads((DIR/'audit-report.json').read_text()),'Pinned audit mismatch'); vocab=vocabulary(parts['train']); encoded={k:preprocess(v,vocab) for k,v in parts.items()}; print('XSUS_REASONING_DATA '+json.dumps(dict(vocab=len(vocab),audit=audit)),flush=True)
    require(not a.output.exists(),'Use a new output directory'); a.output.mkdir(parents=True); runs={}
    for name,graph in [('noGraph',False),('evidenceGraph',True)]:
        model,trace=fit(encoded['train'],vocab,graph,a.epochs,42,a.threads); evaluation=evaluate(model,parts['eval'],encoded['eval']); cf=evaluate(model,parts['counterfactual'],encoded['counterfactual']); pair=paired(evaluation,cf)
        state=dict(schema=1,experimental=True,productionReady=False,config=asdict(model.c),vocab=vocab,vocabSha256=digest(vocab),audit=audit,training=trace,model=model.state_dict()); path=a.output/(name+'.pt'); atomic_write(path,lambda f:torch.save(state,f)); runs[name]=dict(training=trace,checkpointSha256=hashlib.sha256(path.read_bytes()).hexdigest(),eval=evaluation,counterfactual=cf,paired=pair)
        print('XSUS_REASONING_MODEL '+json.dumps(dict(name=name,parameters=trace['parameters'],steps=trace['steps'],eval=metrics(evaluation['samples']),crossLanguage=evaluation['crossLanguage'],newTemplate=evaluation['newTemplate'],paired=pair)),flush=True)
    report=dict(experimental=True,productionReady=False,backend='cpu',gpuExecuted=False,audit=audit,vocabularySize=len(vocab),vocabSha256=digest(vocab),runs=runs,notes='Both neural models start from random weights and have the same architecture, input features, train order and update count; graph messages are disabled in noGraph. Single-word answer pointer and null class, not open text generation. Synthetic worlds and narrow templates; neither general reasoning nor factual knowledge proven. No evaluation-based checkpoint selection.')
    for filename,value in [('report.json',report),('summary.json',compact(report))]: atomic_write(a.output/filename,lambda f:f.write((json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()))
    print('XSUS_REASONING_COMPLETE',flush=True)


if __name__=='__main__': main()
