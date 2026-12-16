"""Frozen-reader answer recovery with learned candidate reranking and bounded calibration."""
import argparse
import collections
import hashlib
import io
import json
import pathlib
import random
import re
import time
import torch
from torch import nn
from torch.nn import functional as F

from reasoning import encode, metrics
from reasoning_data import digest, require
from reliability import SEEDS as PARENT_SEEDS, THRESHOLDS as PARENT_THRESHOLDS, batch_items, load_checkpoint as load_parent, support
from recovery_data import DIR, build
from scale import atomic_write

RANKER_SEEDS=(19,43,97)
FEATURE_DIM=39
P_CUTOFFS=(.35,.5,.65,.8,.9,.95,.98,.995)
S_CUTOFFS=(0.,.05,.1,.2,.4)
MAX_CAL_WRONG=2


def load_parents(directory):
    p=pathlib.Path(directory);summary=p/'summary.json';require(0<summary.stat().st_size<=4*1024*1024,'Invalid parent summary size');raw=summary.read_bytes();s=json.loads(raw);require(s['experimental'] is True and s['productionReady'] is False and s['seeds']==list(PARENT_SEEDS),'Invalid parent study identity');vocab=None;models=[];identity=[]
    for seed in PARENT_SEEDS:
        run=s['runs'][str(seed)];t=run['threshold'];grid=run['calibrationGrid'];require(t in PARENT_THRESHOLDS and [x['threshold'] for x in grid]==list(PARENT_THRESHOLDS) and t==max(grid,key=lambda m:(m['balancedExact'],-m['falseAnswers'],-m['threshold']))['threshold'],'Parent gate policy mismatch');require(run['readerTraining']['seed']==seed and run['verifierTraining']['seed']==seed+1000,'Parent seed mismatch')
        a,v=load_parent(p/f'reader-{seed}.pt',run['readerSha256'],'reader');b,w=load_parent(p/f'verifier-{seed}.pt',run['verifierSha256'],'verifier');require(v==w and (vocab is None or v==vocab),'Parent vocabulary mismatch');vocab=v
        for m in (a,b):m.eval();m.requires_grad_(False)
        models.append((a,b,t));identity.append(dict(seed=seed,readerSha256=run['readerSha256'],verifierSha256=run['verifierSha256'],threshold=t))
    require(digest(vocab)==s['vocabSha256'],'Parent tokenizer identity mismatch');return models,vocab,dict(summarySha256=hashlib.sha256(raw).hexdigest(),vocabSha256=digest(vocab),runs=identity)


def majority_vote(votes,candidates):
    words=[candidates[i]['word'] for i in votes];counts=collections.Counter(words);word,n=counts.most_common(1)[0]
    if n<2 or word is None:return 0
    return next(i for i in votes if candidates[i]['word']==word)


@torch.no_grad()
def features_for_batch(models,x,spans):
    """Returns one feature tensor for all real token locations plus null. Gold is absent."""
    require(len(models)==3,'Three frozen parent pairs required');b,s,t=x['p'].shape;mask=torch.cat([torch.ones(b,1,dtype=torch.bool),x['p'].reshape(b,-1).ne(0)],-1);all_features=[];all_pr=[];all_support=[];all_votes=[];raw_votes=[]
    for reader,verifier,cutoff in models:
        a=reader(**x);v=verifier(**x);require(torch.isfinite(a).all() and torch.isfinite(v).all(),'Invalid parent scores');pr=a.softmax(-1);sup=torch.cat([v[:,:1].sigmoid(),support(v)],-1);ver=torch.cat([v[:,:1].sigmoid(),v[:,1:].sigmoid()],-1);suff=torch.cat([v[:,:1].sigmoid(),(-v[:,:1]).sigmoid().expand(-1,a.shape[1]-1)],-1)
        order=pr.argsort(-1, descending=True).argsort(-1);rank=1-order.float()/mask.sum(-1,keepdim=True).clamp(min=1);top=pr.argmax(-1);voted=top.clone();chosen=sup.gather(1,top[:,None]).squeeze(1);voted[(top!=0)&(chosen<cutoff)]=0
        ids=torch.arange(a.shape[1])[None,:];logp=pr.clamp(min=1e-9).log();f=torch.stack([pr,logp/21.,pr-pr[:,:1],((logp-logp[:,:1])/21.).clamp(-1,1),rank.clamp(0,1),ids.eq(top[:,None]).float(),sup,ver,suff,ids.eq(voted[:,None]).float()],-1);all_features.append(f);all_pr.append(pr);all_support.append(sup);all_votes.append(voted);raw_votes.append(top)
    arr=torch.stack(all_features);agg=torch.cat([arr.mean(0),arr.amin(0),arr.amax(0)],-1);pf=x['pf'].reshape(b,-1,8);pf=torch.cat([torch.zeros(b,1,8),pf],1);null=torch.zeros(b,agg.shape[1],1);null[:,0,0]=1;feat=torch.cat([agg,pf,null],-1);require(feat.shape[-1]==FEATURE_DIM,'Feature dimension mismatch');ps=torch.stack(all_pr).mean(0);ss=torch.stack(all_support).mean(0);heuristic=(ps*ss).masked_fill(~mask,0);heuristic=heuristic/heuristic.sum(-1,keepdim=True).clamp(min=1e-12);out=[]
    for j in range(b):
        indices=[0]+[v[0] for v in spans[j]];require(len(indices)==int(mask[j].sum()) and len(set(indices))==len(indices),'Candidate mask mismatch');mapping={i:k for k,i in enumerate(indices)};candidates=[dict(word=None,start=None,end=None)]+[dict(word=w,start=a,end=z) for _,a,z,w in spans[j]];v=[mapping[int(a[j])] for a in all_votes];raw=[mapping[int(a[j])] for a in raw_votes]
        out.append(dict(features=feat[j,indices].clone(),supports=ss[j,indices].clone(),heuristic=heuristic[j,indices].clone(),candidates=candidates,baseline=majority_vote(v,candidates),rawBaseline=majority_vote(raw,candidates),votes=v))
    return out


def extract(models,vocab,rows):
    items=[encode(r['passage'],r['question'],vocab) for r in rows];out=[];offset=0
    for x in batch_items(items,range(len(rows)),32):
        n=x['p'].shape[0];batch=features_for_batch(models,x,[v[1] for v in items[offset:offset+n]])
        for item,r in zip(batch,rows[offset:offset+n]):
            target=[i for i,c in enumerate(item['candidates']) if c['word']==r.get('answer')];require(len(target)==1,'Gold span absent or ambiguous');out.append({**item,'target':target[0]})
        offset+=n
    require(offset==len(rows),'Feature count mismatch');return out


class Ranker(nn.Module):
    def __init__(self):
        super().__init__();self.local=nn.Sequential(nn.Linear(FEATURE_DIM,48),nn.GELU(),nn.Linear(48,32),nn.GELU());self.head=nn.Sequential(nn.Linear(96,48),nn.GELU(),nn.Linear(48,1))
    def forward(self,x,mask):
        require(x.shape[-1]==FEATURE_DIM,'Invalid candidate features');z=self.local(x);mean=(z*mask.unsqueeze(-1)).sum(1)/mask.sum(1,keepdim=True).clamp(min=1);mx=z.masked_fill(~mask.unsqueeze(-1),-1e4).amax(1);g=torch.cat([mean,mx],-1)[:,None,:].expand(-1,z.shape[1],-1);return self.head(torch.cat([z,g],-1)).squeeze(-1).masked_fill(~mask,-1e4)


def batches(items,order,batch=32):
    for j in range(0,len(order),batch):
        rows=[items[i] for i in order[j:j+batch]];n=max(len(r['candidates']) for r in rows);x=torch.zeros(len(rows),n,FEATURE_DIM);mask=torch.zeros(len(rows),n,dtype=torch.bool);y=torch.tensor([r['target'] for r in rows])
        for i,r in enumerate(rows):l=len(r['candidates']);x[i,:l]=r['features'];mask[i,:l]=True
        yield x,mask,y


def fit(items,seed,epochs=25):
    require(type(seed) is int and 1<=epochs<=100,'Invalid ranker budget');torch.manual_seed(seed);torch.use_deterministic_algorithms(True);rng=random.Random(seed);m=Ranker();opt=torch.optim.AdamW(m.parameters(),lr=.002);losses=[];steps=0;start=time.monotonic()
    for e in range(epochs):
        m.train();order=list(range(len(items)));rng.shuffle(order);total=0.
        for x,mask,y in batches(items,order):
            opt.zero_grad(set_to_none=True);loss=F.cross_entropy(m(x,mask),y);require(torch.isfinite(loss),'Nonfinite ranker loss');loss.backward();nn.utils.clip_grad_norm_(m.parameters(),1.);opt.step();steps+=1;total+=float(loss.detach())*len(y)
        losses.append(total/len(items))
        if e==0 or (e+1)%5==0 or e+1==epochs:print(json.dumps(dict(seed=seed,epoch=e+1,steps=steps,loss=losses[-1])),flush=True)
    return m,dict(seed=seed,epochs=epochs,batch=32,steps=steps,parameters=sum(p.numel() for p in m.parameters()),lr=.002,losses=losses,elapsedSeconds=time.monotonic()-start)


@torch.no_grad()
def rank_scores(models,items):
    require(len(models)==3,'Three rankers required');out=[]
    for m in models:m.eval()
    for x,mask,_ in batches(items,range(len(items))):
        ps=torch.stack([m(x,mask).softmax(-1) for m in models]);require(torch.isfinite(ps).all(),'Nonfinite ranker scores');out.extend([ps[:,j,:int(mask[j].sum())].mean(0).clone() for j in range(len(x))])
    return out


def proposals(rows,items,scores):
    out=[]
    for r,item,p in zip(rows,items,scores):
        require(len(p)==len(item['candidates']) and torch.isfinite(p).all(),'Proposal shape mismatch');i=int(p.argmax());c=item['candidates'][i];b=item['candidates'][item['baseline']];raw=item['candidates'][item['rawBaseline']];gold=r.get('answer');out.append(dict(id=r.get('id','inference'),group=r.get('group','inference'),task=r.get('task','inference'),style=r.get('style',-1),passageLanguage=r.get('passageLanguage','unknown'),questionLanguage=r.get('questionLanguage','unknown'),passage=r['passage'],question=r['question'],reference=gold,baseline=b,rawBaseline=raw,proposal=c,proposalScore=float(p[i]),supportScore=float(item['supports'][i]),rankerExact=c['word']==gold,baselineExact=b['word']==gold,votes=[item['candidates'][k]['word'] for k in item['votes']]))
    return out


def apply_policy(rows,policy):
    require(policy['disabled'] is True or (policy['disabled'] is False and policy['probability'] in P_CUTOFFS and policy['support'] in S_CUTOFFS),'Invalid recovery policy');out=[]
    for r in rows:
        b,c=r['baseline'],r['proposal'];recover=not policy['disabled'] and b['word'] is None and c['word'] is not None and r['proposalScore']>=policy['probability'] and r['supportScore']>=policy['support'];a=c if recover else b;out.append({**r,'answer':a['word'],'start':a['start'],'end':a['end'],'exact':a['word']==r['reference'],'recovered':recover})
    return out


def recovery_metrics(rows):
    return {**metrics(rows),'wrongNonNull':sum(r['answer'] is not None and not r['exact'] for r in rows),'correctRecovered':sum(r['recovered'] and r['exact'] for r in rows),'wrongRecovered':sum(r['recovered'] and not r['exact'] for r in rows),'baselineAnswerableAbstain':sum(r['baseline']['word'] is None and r['reference'] is not None for r in rows),'baselinePreserved':sum(r['baseline']['word'] is not None and r['baseline']['word']==r['answer'] for r in rows)}


def choose(rows):
    require(rows and all(r['id'].startswith('v6-calibration-') for r in rows),'Only independent calibration can fit recovery policy');grid=[]
    for disabled,p,s in [(True,1.,1.)]+[(False,p,s) for p in P_CUTOFFS for s in S_CUTOFFS]:
        policy=dict(disabled=disabled,probability=p,support=s);m=recovery_metrics(apply_policy(rows,policy));grid.append({**policy,**m})
    feasible=[g for g in grid if g['wrongRecovered']<=MAX_CAL_WRONG];best=max(feasible,key=lambda g:(g['correctRecovered'],-g['wrongRecovered'],g['disabled'],g['probability'],g['support']));return {k:best[k] for k in ('disabled','probability','support')},grid


def detailed(rows):
    return {**recovery_metrics(rows),'crossLanguage':recovery_metrics([r for r in rows if r['passageLanguage']!=r['questionLanguage']]),'unseenStyle':recovery_metrics([r for r in rows if r['style']==5]),'byTask':{k:recovery_metrics([r for r in rows if r['task']==k]) for k in sorted({r['task'] for r in rows})}}


def paired(rows,cf):
    old={r['group']:r for r in rows};return dict(pairs=len(cf),bothExact=sum(old[r['group']]['exact'] and r['exact'] for r in cf),bothAbstain=sum(old[r['group']]['answer'] is None and r['answer'] is None for r in cf))


def save_ranker(path,model,trace,audit,parent):
    state=dict(schema=1,experimental=True,productionReady=False,features=FEATURE_DIM,training=trace,audit=audit,parentIdentity=parent,model=model.state_dict());atomic_write(path,lambda f:torch.save(state,f));return hashlib.sha256(path.read_bytes()).hexdigest()


def load_ranker(path,sha,seed,parent):
    path=pathlib.Path(path);require(seed in RANKER_SEEDS and isinstance(sha,str) and re.fullmatch(r'[0-9a-f]{64}',sha) and 0<path.stat().st_size<=4*1024*1024,'Invalid ranker checkpoint identity');raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==sha,'Ranker checksum mismatch');s=torch.load(io.BytesIO(raw),map_location='cpu',weights_only=True);require(s['schema']==1 and s['experimental'] is True and s['productionReady'] is False and s['features']==FEATURE_DIM and s['training']['seed']==seed and s['parentIdentity']==parent and s['audit']==json.loads((DIR/'audit-report.json').read_text()),'Ranker provenance mismatch');m=Ranker();expected=m.state_dict();ws=s['model'];require(set(ws)==set(expected) and all(isinstance(w,torch.Tensor) and w.dtype==expected[k].dtype and w.shape==expected[k].shape and torch.isfinite(w).all() for k,w in ws.items()),'Invalid ranker tensors');m.load_state_dict(ws,strict=True);m.eval();return m


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--parent-study',type=pathlib.Path,required=True);p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--epochs',type=int,default=25);p.add_argument('--threads',type=int,default=4);a=p.parse_args();require(1<=a.threads<=8,'Invalid threads');torch.set_num_threads(a.threads);parts,audit=build();require(audit==json.loads((DIR/'audit-report.json').read_text()),'Pinned recovery audit mismatch');parents,vocab,identity=load_parents(a.parent_study);print('XSUS_RECOVERY_DATA '+json.dumps(audit),flush=True);require(not a.output.exists(),'Use a new output directory');a.output.mkdir(parents=True)
    # Encode only training and calibration until all rankers and policies have been locked.
    items={k:extract(parents,vocab,parts[k]) for k in ('train','calibration')};print('XSUS_RECOVERY_FEATURES '+json.dumps({k:len(v) for k,v in items.items()}),flush=True);rankers=[];runs={}
    for seed in RANKER_SEEDS:
        m,trace=fit(items['train'],seed,a.epochs);sha=save_ranker(a.output/f'ranker-{seed}.pt',m,trace,audit,identity);rankers.append(m);runs[str(seed)]=dict(training=trace,checkpointSha256=sha)
    cal=proposals(parts['calibration'],items['calibration'],rank_scores(rankers,items['calibration']));hc=proposals(parts['calibration'],items['calibration'],[x['heuristic'] for x in items['calibration']]);policy,grid=choose(cal);heuristic_policy,heuristic_grid=choose(hc);print('XSUS_RECOVERY_POLICY '+json.dumps(dict(ranker=policy,heuristic=heuristic_policy,calibration=recovery_metrics(apply_policy(cal,policy)))),flush=True)
    predicted={};reports={}
    for k in ('challenge','counterfactual'):
        it=extract(parents,vocab,parts[k]);r=proposals(parts[k],it,rank_scores(rankers,it));h=proposals(parts[k],it,[x['heuristic'] for x in it]);baseline=apply_policy(r,dict(disabled=True,probability=1.,support=1.));learned=apply_policy(r,policy);heur=apply_policy(h,heuristic_policy);predicted[k]=dict(baseline=baseline,learned=learned,heuristic=heur);reports[k]=dict(baseline=detailed(baseline),learned=detailed(learned),heuristic=detailed(heur),standaloneRankerExact=sum(x['rankerExact'] for x in r),standaloneHeuristicExact=sum(x['rankerExact'] for x in h))
    pairs={k:paired(predicted['challenge'][k],predicted['counterfactual'][k]) for k in ('baseline','learned','heuristic')};report=dict(experimental=True,productionReady=False,backend='cpu',torchVersion=torch.__version__,audit=audit,parentIdentity=identity,featureDimension=FEATURE_DIM,rankerRuns=runs,policy=policy,heuristicPolicy=heuristic_policy,calibrationMaxWrong=MAX_CAL_WRONG,calibrationGrid=grid,heuristicCalibrationGrid=heuristic_grid,reports=reports,paired=pairs,notes='Frozen VIII.15 readers/verifiers; learned rankers use only new isolated training worlds. Score aggregation is permutation invariant over parent pairs. All actual words + null eligible. Recovery never replaces accepted base answer. Policy selected on independent calibration with at most two added wrong answers; this is not a guarantee on unseen worlds. Candidate probabilities are not calibrated truth. Synthetic single-word codes, not open-domain reasoning or free generation.')
    for name,value in [('summary.json',report),('report.json',{**report,'calibration':cal,'heuristicCalibration':hc,'predictions':predicted})]:atomic_write(a.output/name,lambda f:f.write((json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()))
    print('XSUS_RECOVERY_RESULT '+json.dumps(dict(challenge=reports['challenge'],pairs=pairs,policy=policy,heuristicPolicy=heuristic_policy)),flush=True);print('XSUS_RECOVERY_COMPLETE',flush=True)


if __name__=='__main__':main()
