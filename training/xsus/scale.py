"""Offline XSUS model training with PyTorch tensor operations and original weights."""
import argparse
import collections
import hashlib
import json
import math
import os
import pathlib
import random
import re
import tempfile
import unicodedata
from dataclasses import asdict, dataclass

import torch
from torch import nn
from torch.nn import functional as F

LANGS = ('sq', 'en', 'fr')
MAX_BYTES = 64 * 1024 * 1024


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()


def load_dataset(path):
    path = pathlib.Path(path)
    require(path.stat().st_size <= MAX_BYTES, 'Dataset file too large')
    parts = {'training': [], 'evaluation': []}
    if path.suffix == '.jsonl':
        with path.open(encoding='utf-8') as stream:
            for line in stream:
                require(len(line) <= 40000, 'JSONL record too large')
                row = json.loads(line); split = row.pop('split', None)
                require(split in parts, 'Explicit split required')
                parts[split].append(row)
                require(sum(map(len, parts.values())) <= 100000, 'Record limit')
    else:
        raw = json.loads(path.read_text(encoding='utf-8'))
        require(raw.get('version') == '1.0.0', 'Unsupported dataset schema')
        parts = {k: raw[k] for k in parts}
    return validate_dataset(parts)


def validate_dataset(parts):
    require(set(parts) == {'training', 'evaluation'} and all(isinstance(v, list) and v for v in parts.values()) and sum(map(len, parts.values())) <= 100000, 'Invalid partitions')
    ids, texts, groups = set(), set(), {}; out = {}; total = 0
    for split in ('training', 'evaluation'):
        out[split] = []; counts = collections.Counter()
        for r in parts[split]:
            rid, lang, text = r.get('id'), r.get('language'), r.get('text')
            require(isinstance(rid, str) and re.fullmatch(r'[a-z0-9][a-z0-9_-]{0,79}', rid) and rid not in ids and lang in LANGS, 'Invalid or duplicate ID/language')
            require(r.get('license') == 'CC0-1.0' and r.get('provenance') in ('original-synthetic', 'original-authored') and isinstance(r.get('source'), str) and 0 < len(r['source']) <= 256, 'Unapproved provenance declaration')
            require(isinstance(text, str) and 0 < len(text) <= 4000, 'Invalid text length')
            text = unicodedata.normalize('NFC', text).strip()
            require(not any(unicodedata.category(c) in ('Cc', 'Cs') and c not in '\t\n\r' for c in text), 'Invalid control or Unicode')
            key = ' '.join(re.findall(r'[^\W_]+', text.casefold(), flags=re.UNICODE))
            require(len(key) >= 12 and key not in texts, 'Duplicate or insufficient text')
            group = r.get('group')
            if group is not None:
                require(isinstance(group, str) and 0 < len(group) <= 160 and groups.get(group, split) == split, 'Source group crosses splits'); groups[group] = split
            ids.add(rid); texts.add(key); counts[lang] += 1; total += len(text.encode())
            require(total <= MAX_BYTES, 'Dataset byte budget')
            record = dict(id=rid, language=lang, text=text, license=r['license'], provenance=r['provenance'], source=r['source'])
            if group is not None: record['group'] = group
            out[split].append(record)
        require(all(counts[l] > 0 for l in LANGS) and max(counts.values()) / min(counts.values()) <= 3, 'Unbalanced languages')
    return out


def segments(text):
    def kind(c):
        if c in '\t\n\v\f\r \u00a0\u1680\u2028\u2029\u202f\u205f\u3000\ufeff' or '\u2000' <= c <= '\u200a': return 'space'
        cat = unicodedata.category(c)[0]
        return 'letter' if cat in 'LM' else 'number' if cat == 'N' else 'other'
    current, previous = [], None
    for c in text:
        k = kind(c)
        if current and k != previous: yield ''.join(current); current = []
        current.append(c); previous = k
    if current: yield ''.join(current)


def merge(seq, a, b, token):
    out, i = [], 0
    while i < len(seq):
        if i+1 < len(seq) and seq[i] == a and seq[i+1] == b: out.append(token); i += 2
        else: out.append(seq[i]); i += 1
    return out


class ByteBPE:
    def __init__(self, merges):
        require(isinstance(merges, list) and len(merges) <= 253, 'Invalid merge table')
        self.vocab = [None]*3 + [bytes([i]) for i in range(256)]; self.merges = []; known = set(self.vocab[3:])
        for pair in merges:
            require(isinstance(pair, list) and len(pair) == 2 and all(type(i) is int and 3 <= i < len(self.vocab) for i in pair), 'Invalid merge reference')
            a,b = pair; token = self.vocab[a]+self.vocab[b]
            require(len(token) <= 64 and token not in known, 'Invalid merged token')
            known.add(token); self.vocab.append(token); self.merges.append([a,b])

    @classmethod
    def train(cls, records, size=355):
        require(type(size) is int and 259 <= size <= 512, 'Invalid vocabulary size')
        seqs, used = [], 0
        for row in records:
            n = len(row['text'].encode())
            if used+n > 2_000_000: break
            used += n; seqs.extend([[b+3 for b in s.encode()] for s in segments(row['text'])])
        require(seqs, 'Empty tokenizer sample')
        model = cls([]); known = set(model.vocab[3:])
        while len(model.vocab) < size:
            counts = collections.Counter(p for s in seqs for p in zip(s,s[1:]))
            best = next((p for p in sorted(counts,key=lambda p:(-counts[p],p[0],p[1])) if counts[p]>=2 and len(model.vocab[p[0]]+model.vocab[p[1]])<=64 and model.vocab[p[0]]+model.vocab[p[1]] not in known),None)
            if best is None: break
            a,b=best; token=len(model.vocab); raw=model.vocab[a]+model.vocab[b]
            known.add(raw); model.vocab.append(raw); model.merges.append([a,b]); seqs=[merge(s,a,b,token) for s in seqs]
        return model

    def encode(self,text):
        out=[]
        for s in segments(text):
            ids=[b+3 for b in s.encode()]
            for i,(a,b) in enumerate(self.merges,259): ids=merge(ids,a,b,i)
            out.extend(ids)
        return out

    def decode(self,ids):
        require(all(type(i) is int and 3<=i<len(self.vocab) for i in ids),'Invalid token')
        return b''.join(self.vocab[i] for i in ids).decode('utf-8',errors='strict')


@dataclass(frozen=True)
class Config:
    vocab:int=355
    context:int=64
    width:int=64
    heads:int=4
    layers:int=4
    ff:int=128

    def __post_init__(self):
        require(all(type(v) is int for v in asdict(self).values()) and 259<=self.vocab<=512 and 8<=self.context<=512 and 16<=self.width<=512 and 1<=self.heads<=16 and self.width%self.heads==0 and 1<=self.layers<=12 and self.width<=self.ff<=2048,'Invalid model config')
        require(self.layers*(4*self.width**2+2*self.width*self.ff)<=60_000_000,'Parameter budget')


class Block(nn.Module):
    def __init__(self,c):
        super().__init__(); self.h=c.heads
        self.n1=nn.LayerNorm(c.width); self.qkv=nn.Linear(c.width,3*c.width,bias=False); self.out=nn.Linear(c.width,c.width,bias=False)
        self.n2=nn.LayerNorm(c.width); self.ff=nn.Sequential(nn.Linear(c.width,c.ff),nn.GELU(),nn.Linear(c.ff,c.width))

    def forward(self,x):
        b,t,d=x.shape
        q,k,v=self.qkv(self.n1(x)).reshape(b,t,3,self.h,d//self.h).permute(2,0,3,1,4).unbind(0)
        a=F.scaled_dot_product_attention(q,k,v,is_causal=True,dropout_p=0.)
        x=x+self.out(a.transpose(1,2).reshape(b,t,d)); return x+self.ff(self.n2(x))


class Decoder(nn.Module):
    def __init__(self,c):
        super().__init__(); self.c=c; self.token=nn.Embedding(c.vocab,c.width); self.pos=nn.Embedding(c.context,c.width); self.language=nn.Embedding(3,c.width)
        self.blocks=nn.ModuleList(Block(c) for _ in range(c.layers)); self.norm=nn.LayerNorm(c.width); self.head=nn.Linear(c.width,c.vocab,bias=False)
        self.apply(self.init_weights); self.head.weight=self.token.weight

    @staticmethod
    def init_weights(m):
        if isinstance(m,(nn.Linear,nn.Embedding)):
            nn.init.normal_(m.weight,std=0.02)
            if isinstance(m,nn.Linear) and m.bias is not None: nn.init.zeros_(m.bias)

    def forward(self,ids,languages):
        require(ids.ndim==2 and 0<ids.shape[1]<=self.c.context and languages.shape==(ids.shape[0],),'Invalid input shape')
        x=self.token(ids)+self.pos(torch.arange(ids.shape[1],device=ids.device))[None]+self.language(languages)[:,None]
        for block in self.blocks: x=block(x)
        z=self.head(self.norm(x)).float()
        return torch.cat((torch.full_like(z[:,:,:1],-float('inf')),z[:,:,1:2],torch.full_like(z[:,:,2:3],-float('inf')),z[:,:,3:]),dim=-1)


def windows(records,tok,context):
    out=[]; count=0
    for r in records:
        ids=tok.encode(r['text']); x=[0]+ids; y=ids+[1]; l=LANGS.index(r['language']); count+=len(y)
        require(count<=10_000_000,'Token budget')
        for i in range(0,len(x),context): out.append((x[i:i+context],y[i:i+context],l))
    return out


def batches(rows,batch,device,order=None):
    order=range(len(rows)) if order is None else order
    for start in range(0,len(rows),batch):
        chunk=[rows[i] for i in order[start:start+batch]]; t=max(len(r[0]) for r in chunk)
        x=torch.tensor([a+[0]*(t-len(a)) for a,_,_ in chunk],device=device)
        y=torch.tensor([b+[-100]*(t-len(b)) for _,b,_ in chunk],device=device)
        l=torch.tensor([l for _,_,l in chunk],device=device); yield x,y,l


@torch.no_grad()
def evaluate(model,rows,batch,device,records):
    model.eval(); sums=collections.defaultdict(float); counts=collections.Counter(); byte_counts=collections.Counter()
    for r in records: byte_counts[r['language']]+=len(r['text'].encode())
    for x,y,l in batches(rows,batch,device):
        loss=F.cross_entropy(model(x,l).transpose(1,2),y,reduction='none',ignore_index=-100)
        for j,lang in enumerate(l.tolist()):
            k=LANGS[lang]; sums[k]+=float(loss[j].sum()); counts[k]+=int((y[j]!=-100).sum())
    def metric(s,n,b): return dict(tokens=n,bytes=b,crossEntropy=s/n,perplexity=math.exp(s/n),bitsPerByte=s/(math.log(2)*b))
    return {**metric(sum(sums.values()),sum(counts.values()),sum(byte_counts.values())), 'languages':{l:metric(sums[l],counts[l],byte_counts[l]) for l in LANGS}}



@torch.no_grad()
def generate(model,tok,prompt,language,device,max_tokens=64):
    require(language in LANGS and isinstance(prompt,str) and len(prompt)<=4000 and type(max_tokens) is int and 1<=max_tokens<=128,'Invalid generation input')
    model.eval(); history=[0]+tok.encode(prompt); out=[]; reason='length'; lang=torch.tensor([LANGS.index(language)],device=device)
    for _ in range(max_tokens):
        start=((len(history)-1)//model.c.context)*model.c.context
        logits=model(torch.tensor([history[start:]],device=device),lang)[0,-1]
        token=int(logits.argmax());
        if token==1: reason='stop'; break
        out.append(token); history.append(token)
    raw=b''.join(tok.vocab[i] for i in out)
    try: text=raw.decode('utf-8'); invalid=False
    except UnicodeDecodeError: text=raw.decode('utf-8',errors='replace'); invalid=True
    return dict(text=text,outputTokens=len(out),finishReason=reason,invalidUtf8=invalid,experimental=True,productionReady=False)


def evaluate_continuations(model,tok,records,device):
    by={}; samples=[]
    for r in records[:100]:
        m=re.match(r'^\S+(?:\s+\S+)?',r['text']); prompt=m.group(); ref=r['text'][len(prompt):].strip()
        g=generate(model,tok,prompt,r['language'],device,max_tokens=64)
        words=lambda s:re.findall(r'[^\W_]+',s.casefold(),flags=re.UNICODE)
        a,b=words(g['text']),words(ref); overlap=sum((collections.Counter(a)&collections.Counter(b)).values()); f1=2*overlap/(len(a)+len(b)) if a or b else 1.
        s=by.setdefault(r['language'],dict(records=0,exact=0,invalidUtf8=0,wordF1Sum=0.)); s['records']+=1; s['exact']+=int(g['text'].strip()==ref); s['invalidUtf8']+=int(g['invalidUtf8']); s['wordF1Sum']+=f1
        samples.append(dict(id=r['id'],language=r['language'],prompt=prompt,reference=ref,**g,wordF1=f1))
    total={k:sum(s[k] for s in by.values()) for k in ('records','exact','invalidUtf8','wordF1Sum')}
    for s in [total,*by.values()]: s['meanWordF1']=s['wordF1Sum']/s['records']
    return dict(metric='held-out two-word prefix greedy continuation',**total,languages=by,samples=samples,fluencyVerified=False,factualAccuracyVerified=False)


def atomic_write(path,writer):
    path=pathlib.Path(path); path.parent.mkdir(parents=True,exist_ok=True); fd,tmp=tempfile.mkstemp(dir=path.parent,prefix='.xsus-')
    try:
        with os.fdopen(fd,'wb') as f: writer(f); f.flush(); os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)


def run(data,config,plan,destination,*,resume=False,stop_after=None):
    data=validate_dataset(data); destination=pathlib.Path(destination); state_path=destination/'state.pt'
    require(set(plan)=={'epochs','batch','lr','seed','device','precision','threads'},'Invalid plan fields')
    epochs,batch,lr,seed=plan['epochs'],plan['batch'],plan['lr'],plan['seed']; device,precision=plan['device'],plan['precision']
    require(type(epochs) is int and 1<=epochs<=200 and type(batch) is int and 1<=batch<=128 and isinstance(lr,(int,float)) and math.isfinite(lr) and 0<lr<=0.01 and type(seed) is int and 0<=seed<=2**32-1 and type(plan['threads']) is int and 1<=plan['threads']<=16,'Invalid training plan')
    require(device in ('cpu','cuda') and precision in ('fp32','bf16'),'Invalid backend or precision')
    require(batch*config.context**2*config.heads*config.layers<=32_000_000,'Attention batch budget')
    if device=='cuda':
        require(torch.cuda.is_available(),'CUDA requested but unavailable; no CPU fallback'); require(precision=='fp32' or torch.cuda.is_bf16_supported(),'CUDA BF16 unavailable')
    else: require(precision=='fp32','CPU requires FP32')
    require(stop_after is None or type(stop_after) is int and 1<=stop_after<=epochs,'Invalid stop boundary')
    require(state_path.exists()==resume,'Resume requires existing state; otherwise use new directory')
    os.environ.setdefault('CUBLAS_WORKSPACE_CONFIG',':4096:8'); torch.set_num_threads(plan['threads']); torch.manual_seed(seed); torch.use_deterministic_algorithms(True)
    tok=ByteBPE.train(data['training'],config.vocab); config=Config(**{**asdict(config),'vocab':len(tok.vocab)})
    train=windows(data['training'],tok,config.context); held=windows(data['evaluation'],tok,config.context)
    require(len(train)*epochs<=10_000_000,'Training window budget')
    identity=dict(schema=1,datasetSha256=digest(data),tokenizerSha256=digest(tok.merges),config=asdict(config),plan=plan,torchVersion=str(torch.__version__))
    model=Decoder(config); require(sum(p.numel() for p in model.parameters())*12 < 500*1024*1024,'Checkpoint memory budget'); model=model.to(device); opt=torch.optim.AdamW(model.parameters(),lr=lr,weight_decay=0.01)
    baseline=evaluate(model,held,batch,device,data['evaluation']); curve=[]; start=0; step=0
    if resume:
        require(state_path.stat().st_size<=512*1024*1024,'Checkpoint size limit'); state=torch.load(state_path,map_location='cpu',weights_only=True)
        require(state['identity']==identity and state['merges']==tok.merges,'Checkpoint identity mismatch')
        start,step,curve=state['epoch'],state['step'],state['curve']
        require(type(start) is int and 1<=start<=epochs and len(curve)==start and step==start*math.ceil(len(train)/batch) and all(math.isfinite(v) for v in curve),'Invalid checkpoint progress')
        require(all(torch.isfinite(v).all() for v in state['model'].values()),'Nonfinite weights'); model.load_state_dict(state['model'],strict=True); opt.load_state_dict(state['optimizer'])
        require(len(opt.state)==len(list(model.parameters())) and len(opt.param_groups)==1 and opt.param_groups[0]['lr']==lr and opt.param_groups[0]['betas']==(0.9,0.999) and opt.param_groups[0]['eps']==1e-8 and opt.param_groups[0]['weight_decay']==0.01,'Invalid AdamW configuration')
        for p,s in opt.state.items(): require(s['exp_avg'].shape==p.shape and s['exp_avg_sq'].shape==p.shape and torch.isfinite(s['exp_avg']).all() and torch.isfinite(s['exp_avg_sq']).all() and (s['exp_avg_sq']>=0).all() and int(s['step'])==step,'Invalid AdamW moments')
    target=epochs if stop_after is None else stop_after; require(target>=start,'Stop boundary precedes saved epoch')
    for epoch in range(start,target):
        model.train(); order=list(range(len(train))); random.Random(seed+epoch).shuffle(order); total=0.; tokens=0
        for x,y,l in batches(train,batch,device,order):
            opt.zero_grad(set_to_none=True)
            with torch.autocast(device_type=device,dtype=torch.bfloat16,enabled=precision=='bf16'): loss=F.cross_entropy(model(x,l).transpose(1,2),y,ignore_index=-100)
            require(torch.isfinite(loss),'Nonfinite loss'); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True); opt.step(); step+=1
            n=int((y!=-100).sum()); total+=float(loss.detach())*n; tokens+=n
        curve.append(total/tokens)
        state=dict(identity=identity,merges=tok.merges,epoch=epoch+1,step=step,curve=curve,model=model.state_dict(),optimizer=opt.state_dict())
        atomic_write(state_path,lambda f:torch.save(state,f)); print(json.dumps({'epoch':epoch+1,'trainLoss':curve[-1],'steps':step}),flush=True)
    final=evaluate(model,held,batch,device,data['evaluation'])
    report=dict(experimental=True,productionReady=False,backend=device,precision=precision,gpuExecuted=device=='cuda',identity=identity,trainingRecords=len(data['training']),evaluationRecords=len(data['evaluation']),trainingTokens=sum(len(y) for _,y,_ in train),trainingWindows=len(train),parameters=sum(p.numel() for p in model.parameters()),completedEpochs=len(curve),steps=step,trainingLoss=curve,baselineEvaluation=baseline,evaluation=final,generatedEvaluation=evaluate_continuations(model,tok,data['evaluation'],device) if target==epochs else None,checkpointSha256=hashlib.sha256(state_path.read_bytes()).hexdigest(),notes='Declared CC0 corpus, exact duplicate validation; no external license verification or semantic leakage guarantee. Teacher-forced evaluation, not chat quality.')
    atomic_write(destination/'report.json',lambda f:f.write((json.dumps(report,indent=2,ensure_ascii=False)+'\n').encode())); return report


def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--dataset',type=pathlib.Path,default=pathlib.Path('data/xsus-progressive-corpus.json')); p.add_argument('--output',type=pathlib.Path,required=True)
    p.add_argument('--device',choices=['cpu','cuda'],default='cpu'); p.add_argument('--precision',choices=['fp32','bf16'],default='fp32')
    for name,value in [('context',64),('width',64),('heads',4),('layers',4),('ff',128),('vocab',355),('epochs',12),('batch',8),('seed',42),('threads',2)]: p.add_argument('--'+name,type=int,default=value)
    p.add_argument('--lr',type=float,default=0.003); p.add_argument('--resume',action='store_true'); p.add_argument('--stop-after',type=int)
    a=p.parse_args(); c=Config(**{k:getattr(a,k) for k in Config.__dataclass_fields__}); plan={k:getattr(a,k) for k in ('epochs','batch','lr','seed','device','precision','threads')}
    print(json.dumps(run(load_dataset(a.dataset),c,plan,a.output,resume=a.resume,stop_after=a.stop_after),indent=2))


if __name__=='__main__': main()
