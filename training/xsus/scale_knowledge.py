"""Offline pretraining/scaling comparison and knowledge probes on pinned corpora."""
import argparse
import collections
import hashlib
import json
import math
import pathlib
import random
import time
from dataclasses import asdict,dataclass
import torch
from torch import nn
from torch.nn import functional as F
from scale import Decoder, LANGS, atomic_write, batches, digest, evaluate, require, windows
from knowledge_data import DIR, build, qa_prompt
from weighted_bpe import MAX_VOCAB, WeightedBPE


@dataclass(frozen=True)
class WideConfig:
    vocab:int=1024
    context:int=288
    width:int=128
    heads:int=8
    layers:int=6
    ff:int=512

    def __post_init__(self):
        require(all(type(v) is int for v in asdict(self).values()) and 259<=self.vocab<=MAX_VOCAB and 8<=self.context<=512 and 16<=self.width<=512 and 1<=self.heads<=16 and self.width%self.heads==0 and 1<=self.layers<=12 and self.width<=self.ff<=2048,'Invalid wide model config')
        require(self.layers*(4*self.width**2+2*self.width*self.ff)+(self.vocab+self.context)*self.width<=12_000_000,'Wide model parameter budget')


def set_seed(seed,threads):
    require(type(seed) is int and 0<=seed<=2**32-1 and type(threads) is int and 1<=threads<=8,'Invalid seed/thread plan'); torch.set_num_threads(threads); torch.manual_seed(seed); torch.use_deterministic_algorithms(True)


def fit(records,tok,cfg,epochs,seed,threads,lr,batch=8):
    require(1<=epochs<=80 and 0<lr<=.01 and math.isfinite(lr) and type(batch) is int and 1<=batch<=32,'Invalid training plan'); require(cfg.vocab==len(tok.vocab),'Tokenizer/config mismatch'); require(batch*cfg.context**2*cfg.heads*cfg.layers<=32_000_000,'Attention budget')
    set_seed(seed,threads); model=Decoder(cfg); train=windows(records,tok,cfg.context); opt=torch.optim.AdamW(model.parameters(),lr=lr,weight_decay=.01); curve=[]; step=0; input_tokens=sum(len(x) for x,_,_ in train); start=time.monotonic()
    require(len(train)*epochs<=2_000_000,'Training window budget')
    for epoch in range(epochs):
        model.train(); order=list(range(len(train))); random.Random(seed+epoch).shuffle(order); total=0.; tokens=0
        for x,y,l in batches(train,batch,'cpu',order):
            opt.zero_grad(set_to_none=True); loss=F.cross_entropy(model(x,l).transpose(1,2),y,ignore_index=-100); require(torch.isfinite(loss),'Nonfinite loss'); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True); opt.step(); step+=1
            n=int((y!=-100).sum()); total+=float(loss.detach())*n; tokens+=n
        curve.append(total/tokens)
        if epoch==0 or (epoch+1)%4==0 or epoch+1==epochs: print(json.dumps(dict(width=cfg.width,vocab=cfg.vocab,epoch=epoch+1,steps=step,trainLoss=curve[-1])),flush=True)
    return model,dict(config=asdict(cfg),parameters=sum(p.numel() for p in model.parameters()),epochs=epochs,seed=seed,threads=threads,batch=batch,lr=lr,trainingRecords=len(records),trainingWindows=len(train),trainingTokens=input_tokens,totalTrainingTokens=input_tokens*epochs,steps=step,trainingLoss=curve,elapsedSeconds=time.monotonic()-start)


def recall_training_rows(cards,tok,context):
    rows=[]
    for c in cards:
        require(c['split']=='train','Held-out card supplied to recall training')
        for grounded in (False,True):
            prefix=[0]+tok.encode((c['text']+'\n' if grounded else '')+qa_prompt(c['question'])); answer=tok.encode(c['answer'])+[1]
            require(len(prefix)+len(answer)-1<=context,'Training QA exceeds context')
            rows.append((prefix+answer[:-1],[-100]*(len(prefix)-1)+answer,LANGS.index(c['language'])))
    return rows


def tune_recall(initial,tok,cards,training,seed,threads,epochs=12,lr=.0008,batch=8,replay_weight=.3):
    require(1<=epochs<=80 and 0<lr<=.01 and 0<replay_weight<1,'Invalid recall plan'); set_seed(seed,threads); model=Decoder(initial.c); model.load_state_dict(initial.state_dict(),strict=True)
    rows=recall_training_rows(cards,tok,model.c.context); replay=windows(training,tok,model.c.context); require(rows and replay,'Empty recall training or replay')
    opt=torch.optim.AdamW(model.parameters(),lr=lr,weight_decay=.01); curve=[]; step=0; replay_tokens=0; start=time.monotonic()
    for epoch in range(epochs):
        model.train(); order=list(range(len(rows))); ro=list(range(len(replay))); random.Random(seed+epoch).shuffle(order); random.Random(seed+100000+epoch).shuffle(ro); replay_batches=list(batches(replay,batch,'cpu',ro)); total=0.; tokens=0
        for i,(x,y,l) in enumerate(batches(rows,batch,'cpu',order)):
            rx,ry,rl=replay_batches[i%len(replay_batches)]; opt.zero_grad(set_to_none=True); answer_loss=F.cross_entropy(model(x,l).transpose(1,2),y,ignore_index=-100); replay_loss=F.cross_entropy(model(rx,rl).transpose(1,2),ry,ignore_index=-100); loss=(1-replay_weight)*answer_loss+replay_weight*replay_loss; require(torch.isfinite(loss),'Nonfinite recall loss'); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True); opt.step(); step+=1
            n=int((y!=-100).sum()); total+=float(loss.detach())*n; tokens+=n; replay_tokens+=int((ry!=-100).sum())
        curve.append(total/tokens)
        if epoch==0 or (epoch+1)%4==0 or epoch+1==epochs: print(json.dumps(dict(objective='answer-only-plus-replay',epoch=epoch+1,steps=step,trainLoss=curve[-1])),flush=True)
    return model,dict(config=asdict(model.c),parameters=sum(p.numel() for p in model.parameters()),objective='answer-only-plus-replay',epochs=epochs,seed=seed,threads=threads,batch=batch,lr=lr,trainingRecords=len(cards),trainingQACases=len(rows),supervisedTokensPerEpoch=sum(sum(t!=-100 for t in y) for _,y,_ in rows),inputTokensPerEpoch=sum(len(x) for x,_,_ in rows),replayWeight=replay_weight,replayTokens=replay_tokens,steps=step,trainingLoss=curve,elapsedSeconds=time.monotonic()-start)


def prompt(card,grounded): return (card['text']+'\n' if grounded else '')+qa_prompt(card['probe'])


def preflight_context(data,cards,tok,context,max_generation=32):
    require(all(1+len(tok.encode(r['text']))<=context for rows in data.values() for r in rows),'Corpus record exceeds context; no silent segmentation in this experiment')
    for c in cards:
        for grounded in ((False,True) if c['split']=='eval' else (False,)):
            prefix=1+len(tok.encode(prompt(c,grounded))); answer=max(len(tok.encode(c['answer'])),len(tok.encode(c['distractor'])))
            require(prefix+max(max_generation,answer)<=context,'Knowledge probe exceeds full context budget')


def candidate_row(model,tok,card,answer,grounded):
    p=[0]+tok.encode(prompt(card,grounded)); a=tok.encode(answer)+[1]; require(len(p)+len(a)-1<=model.c.context,'Candidate exceeds context; no truncation')
    return p+a[:-1],[-100]*(len(p)-1)+a,LANGS.index(card['language'])


@torch.no_grad()
def candidate_scores(model,tok,card,grounded):
    model.eval(); rows=[candidate_row(model,tok,card,card[k],grounded) for k in ('answer','distractor')]; x,y,l=next(batches(rows,2,'cpu')); loss=F.cross_entropy(model(x,l).transpose(1,2),y,reduction='none',ignore_index=-100)
    out=[float(v.sum())/int((t!=-100).sum()) for v,t in zip(loss,y)]; require(all(math.isfinite(x) for x in out),'Nonfinite candidate loss'); return out


@torch.no_grad()
def generate(model,tok,card,grounded,max_tokens=32):
    model.eval(); history=[0]+tok.encode(prompt(card,grounded)); require(len(history)<=model.c.context,'Prompt exceeds context; no truncation'); output=[]; end='length'; lang=torch.tensor([LANGS.index(card['language'])]); require(1<=max_tokens<=128,'Invalid generation bound')
    for _ in range(max_tokens):
        if len(history)>model.c.context: end='context'; break
        t=int(model(torch.tensor([history]),lang)[0,-1].argmax())
        if t==1: end='stop'; break
        require(t>=3,'Invalid generated token'); output.append(t); history.append(t)
    raw=b''.join(tok.vocab[t] for t in output)
    try: text=raw.decode('utf-8'); invalid=False
    except UnicodeDecodeError: text=raw.decode('utf-8',errors='replace'); invalid=True
    tr=list(zip(output,output[1:],output[2:])); repeat=1-len(set(tr))/len(tr) if tr else 0.
    return dict(text=text,outputTokens=len(output),finishReason=end,invalidUtf8=invalid,tokenTrigramRepeat=repeat)


def norm(s): return ' '.join(s.strip().casefold().split())


def probe_metrics(rows):
    require(rows,'Empty probe set'); n=len(rows)
    return dict(records=n,exact=sum(r['exact'] for r in rows),normalizedExact=sum(r['normalizedExact'] for r in rows),candidatePreferred=sum(r['preferred'] for r in rows),candidateTies=sum(r['tie'] for r in rows),meanCorrectNll=sum(r['correctNll'] for r in rows)/n,invalidUtf8=sum(r['invalidUtf8'] for r in rows),stopped=sum(r['finishReason']=='stop' for r in rows),meanTokenTrigramRepeat=sum(r['tokenTrigramRepeat'] for r in rows)/n)


def probes(model,tok,cards,grounded=False):
    rows=[]
    for c in cards:
        a,b=candidate_scores(model,tok,c,grounded); g=generate(model,tok,c,grounded); rows.append(dict(id=c['id'],language=c['language'],domain=c['domain'],split=c['split'],probe=c['probe'],reference=c['answer'],distractor=c['distractor'],correctNll=a,distractorNll=b,preferred=a<b,tie=a==b,exact=g['text'].strip()==c['answer'],normalizedExact=norm(g['text'])==norm(c['answer']),**g))
    return {**probe_metrics(rows),'byLanguage':{l:probe_metrics([r for r in rows if r['language']==l]) for l in LANGS},'byFiction':{name:probe_metrics([r for r in rows if (r['domain']=='fiction')==flag]) for name,flag in [('fictional',True),('nonFictional',False)] if any((r['domain']=='fiction')==flag for r in rows)},'groundedPassageProvided':grounded,'samples':rows}


def assess(model,tok,data,cards):
    full=data['evaluation']; new=[r for r in full if r['id'].startswith('v3-')]; legacy=[r for r in full if not r['id'].startswith('v3-')]; tr=[c for c in cards if c['split']=='train']; held=[c for c in cards if c['split']=='eval']
    def ev(rs): return evaluate(model,windows(rs,tok,model.c.context),8,'cpu',rs)
    return dict(heldout=ev(full),legacy=ev(legacy),new=ev(new),seenFactParaphrase=probes(model,tok,tr),unseenFactClosedBook=probes(model,tok,held),unseenFactGrounded=probes(model,tok,held,True))


def token_stats(tok,records):
    by={}
    for lang in LANGS:
        rs=[r for r in records if r['language']==lang]; count=sum(len(tok.encode(r['text'])) for r in rs); b=sum(len(r['text'].encode()) for r in rs); by[lang]=dict(tokens=count,bytes=b,bytesPerToken=b/count)
    count=sum(v['tokens'] for v in by.values()); b=sum(v['bytes'] for v in by.values()); return dict(vocab=len(tok.vocab),mergesSha256=digest(tok.merges),tokens=count,bytes=b,bytesPerToken=b/count,languages=by)


def compact(report):
    names=('seenFactParaphrase','unseenFactClosedBook','unseenFactGrounded'); ids={'v3-fictional-dock-sq','v3-photosynthesis-en','v3-fictional-package-fr','v3-fictional-boat-sq','v3-metadata-en','v3-fictional-station-fr'}
    def one(r): return {**r,**{name:{**{k:v for k,v in r[name].items() if k!='samples'},'examples':[s for s in r[name]['samples'] if s['id'] in ids]} for name in names}}
    return {**report,'runs':{k:one(v) for k,v in report['runs'].items()}}


STUDY_NOTES='The three pretraining models start from random weights on the same rebuilt corpus. The additional scaled-answer-tune variant starts from scaled1024 and performs extra training with final-answer supervision and training-only replay; it is not an equal-compute ablation. Small355 vs small1024 changes tokenization, embedding size and token counts; small1024 vs scaled1024 uses identical corpus/tokenizer/window order and updates, not equal FLOPs. Train-fact probes paraphrase questions about trained facts; unseen fictional facts have no closed-book answer evidence; grounded condition supplies held-out passages only at inference. Two-option length-normalized preference is not free generation. No production promotion.'


def save_report(output,report):
    atomic_write(output/'report.json',lambda f:f.write((json.dumps(report,ensure_ascii=False,indent=2)+'\n').encode())); atomic_write(output/'summary.json',lambda f:f.write((json.dumps(compact(report),ensure_ascii=False,separators=(',',':'))+'\n').encode()))


def append_recall(output,report,data,cards,audit):
    require(report['dataAudit']==audit and set(report['runs'])=={'small355','small1024','scaled1024'},'Expected verified three-model study without prior recall run')
    require(not (output/'scaled1024AnswerTune.pt').exists(),'Recall checkpoint already exists; preserve the study')
    checkpoint=output/'scaled1024.pt'; expected=report['runs']['scaled1024']; require(checkpoint.stat().st_size<=64*1024*1024 and hashlib.sha256(checkpoint.read_bytes()).hexdigest()==expected['checkpointSha256'],'Scaled parent checksum mismatch')
    state=torch.load(checkpoint,map_location='cpu',weights_only=True); require(state['schema']==1 and state['datasetSha256']==audit['datasetSha256'] and state['evaluationSha256']==audit['evaluationSha256'] and state['training']==expected['training'],'Scaled parent identity mismatch')
    tok=WeightedBPE(state['merges']); cfg=WideConfig(**state['config']); require(asdict(cfg)==asdict(WideConfig()) and state['tokenizerSha256']==report['tokenizers']['wide']['mergesSha256']==digest(tok.merges) and len(tok.vocab)==cfg.vocab,'Scaled parent tokenizer/config mismatch'); model=Decoder(cfg)
    weights=state['model']; require(set(weights)==set(model.state_dict()) and all(isinstance(v,torch.Tensor) and v.dtype==torch.float32 and v.shape==model.state_dict()[k].shape and torch.isfinite(v).all() for k,v in weights.items()) and torch.equal(weights['token.weight'],weights['head.weight']),'Invalid scaled parent tensors'); model.load_state_dict(weights,strict=True)
    print('scaled1024AnswerTune',flush=True); plan=report['plan']; tuned,trace=tune_recall(model,tok,[c for c in cards if c['split']=='train'],data['training'],plan['seed'],plan['threads']); trace['parentCheckpointSha256']=expected['checkpointSha256']; evaluation=assess(tuned,tok,data,cards)
    state=dict(schema=1,experimental=True,productionReady=False,config=asdict(tuned.c),merges=tok.merges,tokenizerSha256=digest(tok.merges),datasetSha256=audit['datasetSha256'],evaluationSha256=audit['evaluationSha256'],training=trace,model=tuned.state_dict()); path=output/'scaled1024AnswerTune.pt'; atomic_write(path,lambda f:torch.save(state,f)); report['runs']['scaled1024AnswerTune']=dict(training=trace,checkpointSha256=hashlib.sha256(path.read_bytes()).hexdigest(),**evaluation); report['notes']=STUDY_NOTES; save_report(output,report)
    print('XSUS_RECALL_TUNE '+json.dumps(dict(parameters=trace['parameters'],steps=trace['steps'],heldoutBitsPerByte=evaluation['heldout']['bitsPerByte'],seenExact=evaluation['seenFactParaphrase']['normalizedExact'],seenPreferred=evaluation['seenFactParaphrase']['candidatePreferred'],unseenExact=evaluation['unseenFactClosedBook']['normalizedExact'],groundedExact=evaluation['unseenFactGrounded']['normalizedExact'])),flush=True)


def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--output',type=pathlib.Path,required=True); p.add_argument('--epochs',type=int,default=16); p.add_argument('--threads',type=int,default=4); p.add_argument('--seed',type=int,default=42); p.add_argument('--lr',type=float,default=.0015); p.add_argument('--extend-study',action='store_true',help='Append recall tuning to a completed three-model experiment'); a=p.parse_args()
    data,cards,audit=build(); require(audit==json.loads((DIR/'audit-report.json').read_text()),'Corpus audit mismatch')
    if a.extend_study:
        report_path=a.output/'report.json'; require(report_path.stat().st_size<=8*1024*1024,'Study report size limit'); report=json.loads(report_path.read_text()); append_recall(a.output,report,data,cards,audit); return
    require(not a.output.exists(),'Use a new output directory'); a.output.mkdir(parents=True)
    print('FIT TOKENIZER',flush=True); wide=WeightedBPE.train(data['training'],1024); require(len(wide.vocab)==1024,'Insufficient corpus diversity for intended vocabulary'); narrow=WeightedBPE(wide.merges[:355-259]); runs={}
    for tok in (narrow,wide): preflight_context(data,cards,tok,WideConfig().context)
    tokenizers=dict(narrow=token_stats(narrow,data['training']),wide=token_stats(wide,data['training'])); print('XSUS_TOKENIZER '+json.dumps(tokenizers),flush=True)
    for name,tok,cfg in [('small355',narrow,WideConfig(vocab=355,width=64,heads=4,layers=4,ff=128)),('small1024',wide,WideConfig(width=64,heads=4,layers=4,ff=128)),('scaled1024',wide,WideConfig())]:
        print(name,flush=True); model,trace=fit(data['training'],tok,cfg,a.epochs,a.seed,a.threads,a.lr); evaluation=assess(model,tok,data,cards); state=dict(schema=1,experimental=True,productionReady=False,config=asdict(cfg),merges=tok.merges,tokenizerSha256=digest(tok.merges),datasetSha256=audit['datasetSha256'],evaluationSha256=audit['evaluationSha256'],training=trace,model=model.state_dict()); path=a.output/(name+'.pt'); atomic_write(path,lambda f:torch.save(state,f)); runs[name]=dict(training=trace,checkpointSha256=hashlib.sha256(path.read_bytes()).hexdigest(),**evaluation); print('XSUS_MODEL '+json.dumps(dict(name=name,parameters=trace['parameters'],steps=trace['steps'],heldoutBitsPerByte=evaluation['heldout']['bitsPerByte'],seenExact=evaluation['seenFactParaphrase']['normalizedExact'],seenPreferred=evaluation['seenFactParaphrase']['candidatePreferred'],unseenExact=evaluation['unseenFactClosedBook']['normalizedExact'],groundedExact=evaluation['unseenFactGrounded']['normalizedExact'])),flush=True)
    report=dict(experimental=True,productionReady=False,backend='cpu',gpuExecuted=False,dataAudit=audit,tokenizers=tokenizers,plan=dict(epochs=a.epochs,seed=a.seed,threads=a.threads,lr=a.lr,batch=8),runs=runs,notes=STUDY_NOTES); save_report(a.output,report); append_recall(a.output,report,data,cards,audit); print('XSUS_SCALE_COMPLETE',flush=True)


if __name__=='__main__': main()
