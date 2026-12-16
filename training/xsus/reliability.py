"""Independent neural claim verification, multi-seed study and abstention policy."""
import argparse
import collections
import hashlib
import io
import json
import pathlib
import random
import re
import statistics
import time
from dataclasses import asdict
import torch
from torch.nn import functional as F

from reasoning import Config, EvidencePointer, decode, encode, metrics, preprocess, vocabulary
from reasoning_data import digest, require
from reliability_data import DIR, build
from scale import atomic_write

SEEDS=(17,42,91)
THRESHOLDS=(0.,.05,.1,.2,.3,.4,.5,.6,.7,.8,.9,.95,.97,.99,.995,1.)
ROLES=('reader','verifier')


def batch_items(items,order,batch=48):
    for i in range(0,len(order),batch):
        rows=[items[j][0] for j in order[i:i+batch]]; x={k:torch.stack([r[k] for r in rows]) for k in rows[0]}; s=int(x['p'].ne(0).any(-1).sum(-1).max()); require(s>0,'Empty passage')
        # Trim only trailing padded sentences, preserving every real token index.
        require(not x['p'][:,s:].ne(0).any(),'Nontrailing padding'); x['p']=x['p'][:,:s];x['pf']=x['pf'][:,:s];x['edges']=x['edges'][:,:s,:s]; yield x


def verifier_loss(logits,p,pf,target):
    mask=p.reshape(p.shape[0],-1).ne(0); scores=logits[:,1:]; pos=torch.arange(1,scores.shape[1]+1,device=target.device)[None,:].eq(target[:,None]); require(not (pos&~mask).any(),'Gold on padding')
    neg=mask&~pos; hard=neg&pf[...,2].reshape(p.shape[0],-1).gt(0); other=neg&~hard
    def avg(v,m):return (v*m).sum()/m.sum().clamp(min=1)
    # Absolute binary supported/unsupported decisions, not a relative pointer softmax.
    positive=avg(F.softplus(-scores),pos); difficult=avg(F.softplus(scores),hard); rest=avg(F.softplus(scores),other)
    sufficient=F.binary_cross_entropy_with_logits(-logits[:,0],target.ne(0).float())
    return .8*positive+.8*difficult+.2*rest+.8*sufficient


def support(logits):
    return logits[:,1:].sigmoid()*(-logits[:,:1]).sigmoid()


def fit(items,vocab,role,seed,epochs=18,threads=4):
    require(role in ROLES and type(seed) is int and 1<=epochs<=100 and 1<=threads<=8,'Invalid study budget'); torch.set_num_threads(threads); torch.use_deterministic_algorithms(True); torch.manual_seed(seed); rng=random.Random(seed)
    model=EvidencePointer(Config(len(vocab))); opt=torch.optim.AdamW(model.parameters(),lr=.002); losses=[];steps=0;start=time.monotonic()
    for epoch in range(epochs):
        order=list(range(len(items)));rng.shuffle(order);model.train();total=0.
        for x in batch_items(items,order):
            target=x.pop('target');opt.zero_grad(set_to_none=True);logits=model(**x)
            loss=F.cross_entropy(logits,target) if role=='reader' else verifier_loss(logits,x['p'],x['pf'],target)
            require(torch.isfinite(loss),'Nonfinite training loss');loss.backward();torch.nn.utils.clip_grad_norm_(model.parameters(),1.);opt.step();total+=float(loss.detach())*len(target);steps+=1
        losses.append(total/len(items))
        if epoch==0 or (epoch+1)%5==0 or epoch+1==epochs:print(json.dumps(dict(role=role,seed=seed,epoch=epoch+1,steps=steps,loss=losses[-1])),flush=True)
    return model,dict(config=asdict(model.c),role=role,parameters=sum(p.numel() for p in model.parameters()),seed=seed,epochs=epochs,batch=48,threads=threads,lr=.002,steps=steps,losses=losses,elapsedSeconds=time.monotonic()-start)


@torch.no_grad()
def assess(reader,verifier,rows,items):
    reader.eval();verifier.eval();out=[];offset=0
    for x in batch_items(items,range(len(rows))):
        x.pop('target');logits=reader(**x);v=verifier(**x);require(torch.isfinite(logits).all() and torch.isfinite(v).all(),'Invalid inference logits');s=support(v);probs,indices=logits.softmax(-1).max(-1)
        for j,(idx,prob) in enumerate(zip(indices.tolist(),probs.tolist())):
            r=rows[offset];spans=items[offset][1];pred=decode(idx,spans,r['passage'],prob);claim_score=None if idx==0 else float(s[j,idx-1]);claims=[]
            for i,a,b,w in spans:
                if any(c.isalpha() for c in w) and any(c.isdecimal() for c in w):claims.append(dict(word=w,start=a,end=b,supported=w==r['answer'],score=float(s[j,i-1])))
            out.append(dict(id=r['id'],group=r['group'],task=r['task'],passageLanguage=r['passageLanguage'],questionLanguage=r['questionLanguage'],style=r['style'],question=r['question'],passage=r['passage'],reference=r['answer'],exact=pred['answer']==r['answer'],supportScore=claim_score,claims=claims,**pred));offset+=1
    require(offset==len(rows),'Prediction count mismatch');return out


def gate(rows,t):
    require(t in THRESHOLDS,'Unapproved threshold');out=[]
    for r in rows:
        if r['answer'] is not None and r['supportScore']<t:out.append({**r,'proposedAnswer':r['answer'],'answer':None,'start':None,'end':None,'exact':r['reference'] is None,'rejected':True})
        else:out.append({**r,'proposedAnswer':r['answer'],'rejected':False})
    return out


def choose(rows):
    require(rows and all(r['id'].startswith('v5-calibration-') for r in rows),'Only independent calibration can fit policy');grid=[]
    for t in THRESHOLDS:
        m=metrics(gate(rows,t));require(m['answerable'] and m['missing'],'Both classes required');b=.5*(m['answerableExact']/m['answerable']+m['correctAbstentions']/m['missing']);grid.append(dict(threshold=t,balancedExact=b,**m))
    # Prefer fewer wrong non-null answers when balanced exact is tied; then lower cutoff.
    best=max(grid,key=lambda m:(m['balancedExact'],-m['falseAnswers'],-m['threshold']));return best['threshold'],grid


def claims_metrics(rows,t):
    claims=[c for r in rows for c in r['claims']];p=[c for c in claims if c['supported']];n=[c for c in claims if not c['supported']];tp=sum(c['score']>=t for c in p);fp=sum(c['score']>=t for c in n)
    return dict(positive=len(p),negative=len(n),truePositive=tp,falsePositive=fp,trueNegative=len(n)-fp,falseNegative=len(p)-tp)


def detailed(rows):
    return {**metrics(rows),'byTask':{k:metrics([r for r in rows if r['task']==k]) for k in sorted({r['task'] for r in rows})},'crossLanguage':metrics([r for r in rows if r['passageLanguage']!=r['questionLanguage']]),'unseenStyle':metrics([r for r in rows if r['style']==4]),'wrongNonNull':sum(r['answer'] is not None and not r['exact'] for r in rows)}


def paired(rows,cf):
    src={r['group']:r for r in rows};return dict(pairs=len(cf),bothExact=sum(src[r['group']]['exact'] and r['exact'] for r in cf),bothAbstain=sum(src[r['group']]['answer'] is None and r['answer'] is None for r in cf))


def majority(runs):
    require(len(runs)==3 and len({len(v) for v in runs})==1,'Three aligned seed predictions required');out=[]
    for group in zip(*runs):
        require(len({r['id'] for r in group})==1 and len({r['reference'] for r in group})==1,'Seed row mismatch');counts=collections.Counter(r['answer'] for r in group);winner,n=counts.most_common(1)[0];winner=winner if n>=2 else None;chosen=next((r for r in group if r['answer']==winner),group[0]);out.append({**chosen,'answer':winner,'start':chosen['start'] if winner is not None else None,'end':chosen['end'] if winner is not None else None,'exact':winner==chosen['reference'],'votes':[r['answer'] for r in group],'votesAgree':n})
    return out


def save_checkpoint(path,model,vocab,trace,audit):
    state=dict(schema=1,experimental=True,productionReady=False,role=trace['role'],config=asdict(model.c),vocab=vocab,vocabSha256=digest(vocab),audit=audit,training=trace,model=model.state_dict());atomic_write(path,lambda f:torch.save(state,f));return hashlib.sha256(path.read_bytes()).hexdigest()


def load_checkpoint(path,sha,role):
    path=pathlib.Path(path);require(role in ROLES and isinstance(sha,str) and re.fullmatch(r'[0-9a-f]{64}',sha) and 0<path.stat().st_size<=16*1024*1024,'Invalid checkpoint identity/size');raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==sha,'Checkpoint checksum mismatch');state=torch.load(io.BytesIO(raw),map_location='cpu',weights_only=True)
    require(state['schema']==1 and state['experimental'] is True and state['productionReady'] is False and state['role']==role and state['training']['role']==role and state['audit']==json.loads((DIR/'audit-report.json').read_text()),'Checkpoint provenance mismatch');cfg=Config(**state['config']);v=state['vocab'];require(cfg.graph and len(v)==cfg.vocab and v[:2]==['<pad>','<unk>'] and len(set(v))==len(v) and v[2:]==sorted(v[2:]) and digest(v)==state['vocabSha256'],'Invalid checkpoint vocabulary');model=EvidencePointer(cfg);expected=model.state_dict();ws=state['model'];require(set(ws)==set(expected) and all(isinstance(w,torch.Tensor) and w.dtype==expected[k].dtype and w.shape==expected[k].shape and torch.isfinite(w).all() for k,w in ws.items()),'Invalid checkpoint tensors');model.load_state_dict(ws,strict=True);model.eval();return model,v


@torch.no_grad()
def predict_pair(reader,verifier,vocab,passage,question,threshold):
    require(threshold in THRESHOLDS,'Unapproved threshold');x,spans=encode(passage,question,vocab);x={k:v.unsqueeze(0) for k,v in x.items()};reader.eval();verifier.eval();a=reader(**x);b=verifier(**x);require(torch.isfinite(a).all() and torch.isfinite(b).all(),'Invalid inference logits');conf,idx=a.softmax(-1).max(-1);i=int(idx);proposal=decode(i,spans,passage,float(conf));s=None if i==0 else float(support(b)[0,i-1]);reject=i!=0 and s<threshold
    return {**proposal,'answer':None if reject else proposal['answer'],'start':None if reject else proposal['start'],'end':None if reject else proposal['end'],'proposedAnswer':proposal['answer'],'supportScore':s,'rejected':reject,'threshold':threshold,'experimental':True,'productionReady':False}


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--epochs',type=int,default=18);p.add_argument('--threads',type=int,default=4);a=p.parse_args();parts,audit=build();require(audit==json.loads((DIR/'audit-report.json').read_text()),'Pinned benchmark mismatch');vocab=vocabulary(parts['train']);items={k:preprocess(v,vocab) for k,v in parts.items()};print('XSUS_RELIABILITY_DATA '+json.dumps(dict(vocab=len(vocab),audit=audit)),flush=True);require(not a.output.exists(),'Use a new output directory');a.output.mkdir(parents=True);runs={};predictions={}
    for seed in SEEDS:
        reader,rt=fit(items['train'],vocab,'reader',seed,a.epochs,a.threads);verifier,vt=fit(items['train'],vocab,'verifier',seed+1000,a.epochs,a.threads);reader_sha=save_checkpoint(a.output/f'reader-{seed}.pt',reader,vocab,rt,audit);verifier_sha=save_checkpoint(a.output/f'verifier-{seed}.pt',verifier,vocab,vt,audit)
        cal=assess(reader,verifier,parts['calibration'],items['calibration']);t,grid=choose(cal);raw={k:assess(reader,verifier,parts[k],items[k]) for k in ('challenge','counterfactual','legacyEval')};gated={k:gate(rows,t) for k,rows in raw.items()};runs[str(seed)]=dict(readerTraining=rt,verifierTraining=vt,readerSha256=reader_sha,verifierSha256=verifier_sha,threshold=t,calibrationGrid=grid,raw={k:detailed(v) for k,v in raw.items()},gated={k:detailed(v) for k,v in gated.items()},claimVerification=claims_metrics(raw['challenge'],t),rawPair=paired(raw['challenge'],raw['counterfactual']),gatedPair=paired(gated['challenge'],gated['counterfactual']));predictions[str(seed)]=dict(calibration=cal,raw=raw,gated=gated)
        r=runs[str(seed)];print('XSUS_RELIABILITY_SEED '+json.dumps(dict(seed=seed,threshold=t,raw=metrics(raw['challenge']),gated=metrics(gated['challenge']),claims=r['claimVerification'],paired=r['gatedPair'])),flush=True)
    ens={};ensrows={}
    for mode in ('raw','gated'):
        ensrows[mode]={k:majority([predictions[str(s)][mode][k] for s in SEEDS]) for k in ('challenge','counterfactual','legacyEval')};ens[mode]={k:detailed(v) for k,v in ensrows[mode].items()};ens[mode]['paired']=paired(ensrows[mode]['challenge'],ensrows[mode]['counterfactual'])
    variability={m:{'meanExact':statistics.mean(r[m]['challenge']['exact'] for r in runs.values()),'minExact':min(r[m]['challenge']['exact'] for r in runs.values()),'maxExact':max(r[m]['challenge']['exact'] for r in runs.values())} for m in ('raw','gated')};report=dict(experimental=True,productionReady=False,backend='cpu',torchVersion=torch.__version__,audit=audit,vocabularySize=len(vocab),vocabSha256=digest(vocab),seeds=list(SEEDS),runs=runs,ensemble=ens,variability=variability,notes='Reader and verifier have separate random initialization and optimizer runs, shared training rows and architecture. Reader optimizes relative pointer CE; verifier optimizes absolute candidate support, hard negatives and answer sufficiency. Gate only rejects, never replaces reader answer. Threshold chosen per seed from disjoint calibration worlds; challenge and counterfactual not used for fitting. Majority is predefined, ties abstain. Synthetic single-word claims; scores are not certified factual truth or calibrated probabilities. No public promotion.')
    for name,value in [('summary.json',report),('report.json',{**report,'predictions':predictions,'ensemblePredictions':ensrows})]:atomic_write(a.output/name,lambda f:f.write((json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()))
    print('XSUS_RELIABILITY_ENSEMBLE '+json.dumps(dict(raw=ens['raw']['challenge'],gated=ens['gated']['challenge'],variability=variability)),flush=True);print('XSUS_RELIABILITY_COMPLETE',flush=True)


if __name__=='__main__':main()
