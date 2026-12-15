"""Experimental answer-only instruction tuning with an equal-compute full-loss control."""
import argparse
import collections
import codecs
import hashlib
import json
import math
import pathlib
import random
import re
from dataclasses import asdict
import torch
from torch import nn
from torch.nn import functional as F
from scale import ByteBPE, Config, Decoder, LANGS, atomic_write, batches, digest, evaluate, load_dataset, require, windows
from instruct_data import DIR, ROOT, audit, load, prompt
from corpus import build as build_pretraining_corpus

CONTEXT=192
MAX_GENERATION=64


def set_seed(seed):
    torch.set_num_threads(2); torch.manual_seed(seed); torch.use_deterministic_algorithms(True)


def weights_digest(weights):
    h=hashlib.sha256()
    for key,v in sorted(weights.items()):
        require(torch.is_tensor(v) and v.dtype==torch.float32 and torch.isfinite(v).all(),'Invalid model weight')
        h.update(json.dumps([key,list(v.shape),str(v.dtype)],separators=(',',':')).encode()); h.update(bytes(v.detach().cpu().contiguous().view(torch.uint8).reshape(-1).tolist()))
    return h.hexdigest()


def load_parent(path,expected,regenerated_report=None):
    path=pathlib.Path(path); require(path.stat().st_size<=64*1024*1024,'Checkpoint byte budget')
    # Serialized checkpoint SHA and exact curve must match the corresponding
    # run report. Numerical trajectories may differ between CPU architectures;
    # a regenerated report must still agree with the committed experiment identity.
    actual=hashlib.sha256(path.read_bytes()).hexdigest(); reference=expected if regenerated_report is None else regenerated_report
    for key in ('identity','completedEpochs','steps'): require(reference.get(key)==expected[key],'Regenerated parent experiment identity/progress mismatch')
    require(reference.get('checkpointSha256')==actual,'Parent checkpoint checksum mismatch')
    state=torch.load(path,map_location='cpu',weights_only=True); require(isinstance(state,dict),'Invalid parent checkpoint')
    require(state.get('identity')==expected['identity'] and state.get('epoch')==expected['completedEpochs'] and state.get('step')==expected['steps'],'Parent identity/progress mismatch')
    tok=ByteBPE(state['merges']); require(digest(tok.merges)==expected['identity']['tokenizerSha256'],'Parent tokenizer mismatch')
    cfg=Config(**expected['identity']['config']); require(len(tok.vocab)==cfg.vocab,'Parent vocabulary mismatch')
    require(isinstance(state['curve'],list) and len(state['curve'])==expected['completedEpochs'] and state['curve']==reference.get('trainingLoss') and all(isinstance(v,(float,int)) and math.isfinite(v) and v>=0 for v in state['curve']),'Parent loss history mismatch')
    old=Decoder(cfg); weights=state['model']; require(set(weights)==set(old.state_dict()),'Parent tensor keys mismatch')
    require(all(v.shape==old.state_dict()[k].shape for k,v in weights.items()),'Parent tensor shape mismatch')
    require(torch.equal(weights['token.weight'],weights['head.weight']),'Parent tied embeddings mismatch')
    wd=weights_digest(weights); old.load_state_dict(weights,strict=True)
    return old,tok,dict(checkpointSha256=actual,weightsSha256=wd,identity=state['identity'],optimizerReused=False,referenceMode='regenerated-run-report' if regenerated_report is not None else 'committed-exact-checkpoint',lossHistorySha256=digest(state['curve']))


def extend(old,context=CONTEXT):
    require(old.c.context<=context<=512,'Invalid context migration'); cfg=Config(**(asdict(old.c)|{'context':context})); m=Decoder(cfg)
    weights={k:v.detach().clone() for k,v in old.state_dict().items()}; position=m.pos.weight.detach().clone(); position[:old.c.context]=weights['pos.weight']; weights['pos.weight']=position
    m.load_state_dict(weights,strict=True); return m


def encode_case(r,tok,context,objective='answer-only',answer=None):
    require(objective in ('answer-only','full-sequence'),'Invalid objective')
    p=[0]+tok.encode(prompt(r)); a=tok.encode(r['answer'] if answer is None else answer)+[1]
    require(len(p)+len(a)-1<=context and len(a)>1,'Example exceeds context or empty answer; no truncation')
    x=p+a[:-1]; y=([-100]*(len(p)-1) if objective=='answer-only' else p[1:])+a
    require(len(x)==len(y),'Shifted target mismatch'); return x,y,LANGS.index(r['language'])


def eval_losses(model,rows,batch=8):
    model.eval(); result=[]
    with torch.no_grad():
        for x,y,l in batches(rows,batch,'cpu'):
            loss=F.cross_entropy(model(x,l).transpose(1,2),y,reduction='none',ignore_index=-100)
            result.extend((float(v.sum()),int((target!=-100).sum())) for v,target in zip(loss,y))
    return result


def word_list(s): return re.findall(r'[^\W_]+',s.casefold(),flags=re.UNICODE)


def repetition(items):
    grams=list(zip(items,items[1:],items[2:])); return (1-len(set(grams))/len(grams)) if grams else 0.


def blocked_ngram(history):
    if len(history)<2: return set()
    return {c for a,b,c in zip(history,history[1:],history[2:]) if (a,b)==tuple(history[-2:])}


def utf8_pending(raw):
    try:
        d=codecs.getincrementaldecoder('utf-8')('strict'); d.decode(raw,final=False); pending=d.getstate()[0]
        # CPython can temporarily buffer a surrogate prefix (ED A0..BF)
        # even though no final continuation can make it legal. Reject it early.
        if len(pending)>=2 and pending[0]==0xed and pending[1]>=0xa0: return None
        return pending
    except UnicodeDecodeError: return None


def utf8_missing(pending):
    if not pending: return 0
    lead=pending[0]; return (2 if lead<0xe0 else 3 if lead<0xf0 else 4)-len(pending)


def utf8_candidates(tok,pending,remaining):
    allowed={1:b''} if not pending else {}
    for i,raw in enumerate(tok.vocab[3:],3):
        following=utf8_pending(pending+raw)
        if following is not None and utf8_missing(following)<=remaining: allowed[i]=following
    return allowed


@torch.no_grad()
def generate(model,tok,r,guard=False,utf8_guard=False):
    model.eval(); prefix=[0]+tok.encode(prompt(r)); require(len(prefix)<model.c.context,'Prompt exceeds context')
    history=list(prefix); out=[]; reason='length'; lang=torch.tensor([LANGS.index(r['language'])]); blocked=0; pending=b''; relaxations=0
    for i in range(MAX_GENERATION):
        if len(history)>model.c.context: reason='context'; break
        logits=model(torch.tensor([history]),lang)[0,-1].clone()
        if utf8_guard:
            allowed=utf8_candidates(tok,pending,min(MAX_GENERATION-i-1,model.c.context-len(history))); mask=torch.ones_like(logits,dtype=torch.bool); mask[list(allowed)]=False; logits[mask]=-float('inf'); require(torch.isfinite(logits).any(),'No legal UTF-8 continuation')
        if guard:
            banned=blocked_ngram(out); blocked+=len(banned)
            if banned:
                saved=logits.clone(); logits[list(banned)]=-float('inf')
                if not torch.isfinite(logits).any(): logits=saved; relaxations+=1
        token=int(logits.argmax())
        if token==1: reason='stop'; break
        if utf8_guard: pending=allowed[token]
        require(token>=3,'Invalid generated special token'); out.append(token); history.append(token)
    raw=b''.join(tok.vocab[i] for i in out)
    try: result=raw.decode('utf-8'); invalid=False
    except UnicodeDecodeError: result=raw.decode('utf-8',errors='replace'); invalid=True
    return dict(text=result,outputTokens=len(out),finishReason=reason,invalidUtf8=invalid,tokenTrigramRepeat=repetition(out),wordTrigramRepeat=repetition(word_list(result)),roleEcho=bool(re.search(r'(?:^|\n)(?:User|Assistant):',result,re.I)),blockedCandidates=blocked,utf8Guard=utf8_guard,repeatRelaxations=relaxations)


def score(r,g,loss,n):
    a,b=word_list(g['text']),word_list(r['answer']); overlap=sum((collections.Counter(a)&collections.Counter(b)).values()); f1=2*overlap/(len(a)+len(b)) if a or b else 1.
    return dict(id=r['id'],language=r['language'],origin=r['origin'],kind=r['kind'],group=r['group'],reference=r['answer'],question=r['question'],history=r['history'],**g,exact=g['text'].strip()==r['answer'],wordF1=f1,answerLossSum=loss,answerTokens=n)


def metrics(rows):
    require(rows,'Empty metric partition'); n=len(rows); total=sum(r['answerTokens'] for r in rows); ce=sum(r['answerLossSum'] for r in rows)/total
    return dict(records=n,answerTokens=total,answerCrossEntropy=ce,answerPerplexity=math.exp(ce),exact=sum(r['exact'] for r in rows),meanWordF1=sum(r['wordF1'] for r in rows)/n,invalidUtf8=sum(r['invalidUtf8'] for r in rows),stopped=sum(r['finishReason']=='stop' for r in rows),roleEcho=sum(r['roleEcho'] for r in rows),meanTokenTrigramRepeat=sum(r['tokenTrigramRepeat'] for r in rows)/n,meanWordTrigramRepeat=sum(r['wordTrigramRepeat'] for r in rows)/n)


def pair_preference(model,tok,records):
    groups=collections.defaultdict(list)
    for r in records:
        if r['kind']=='context': groups[(r['group'],r['language'])].append(r)
    examples=[]
    for (_,lang),rs in sorted(groups.items()):
        require(len(rs)==2,'Invalid context pair')
        a,b=rs; rows=[encode_case(r,tok,model.c.context,answer=alt) for r,alt in [(a,a['answer']),(a,b['answer']),(b,b['answer']),(b,a['answer'])]]
        nll=[s/n for s,n in eval_losses(model,rows)]; wins=[nll[0]<nll[1],nll[2]<nll[3]]
        examples.append(dict(group=a['group'],language=lang,origin=a['origin'],correct=sum(wins),bothCorrect=all(wins),meanAnswerNll=nll))
    def aggregate(rs): return dict(pairs=len(rs),preferred=sum(r['correct'] for r in rs),comparisons=2*len(rs),bothCorrect=sum(r['bothCorrect'] for r in rs))
    return {**aggregate(examples),'byLanguage':{l:aggregate([r for r in examples if r['language']==l]) for l in LANGS},'byOrigin':{o:aggregate([r for r in examples if r['origin']==o]) for o in sorted({r['origin'] for r in examples})},'samples':examples}


def assess(model,tok,records,guard=False,utf8_guard=False):
    losses=eval_losses(model,[encode_case(r,tok,model.c.context) for r in records]); samples=[]
    for r,(s,n) in zip(records,losses): samples.append(score(r,generate(model,tok,r,guard,utf8_guard),s,n))
    return dict(**metrics(samples),byLanguage={l:metrics([r for r in samples if r['language']==l]) for l in LANGS},byOrigin={o:metrics([r for r in samples if r['origin']==o]) for o in sorted({r['origin'] for r in samples})},byKind={k:metrics([r for r in samples if r['kind']==k]) for k in sorted({r['kind'] for r in samples})},contextPreference=pair_preference(model,tok,records),samples=samples,decoding=('UTF-8 constrained + no-repeat token trigram' if guard and utf8_guard else 'UTF-8 constrained greedy' if utf8_guard else 'no-repeat token trigram' if guard else 'unconstrained greedy'),fluencyHumanVerified=False,factualAccuracyHumanVerified=False)


def tune(initial,tok,records,objective,epochs,seed,lr,batch=8,replay=None,replay_weight=.5):
    set_seed(seed); model=Decoder(initial.c); model.load_state_dict(initial.state_dict(),strict=True)
    rows=[encode_case(r,tok,model.c.context,objective) for r in records]; optimizer=torch.optim.AdamW(model.parameters(),lr=lr,weight_decay=.01); curve=[]; step=0; replay_tokens=0; replay_steps=0
    require(replay is None or (objective=='answer-only' and len(replay)>=batch and 0<replay_weight<1),'Invalid replay configuration')
    for epoch in range(epochs):
        model.train(); order=list(range(len(rows))); random.Random(seed+epoch).shuffle(order); total=0.; tokens=0
        # Replay reads only the original pretraining training partition. Its
        # independently shuffled batches do not depend on held-out measurements.
        if replay is not None:
            replay_order=list(range(len(replay))); random.Random(seed+100000+epoch).shuffle(replay_order)
            replay_batches=list(batches(replay,batch,'cpu',replay_order))
        for i,(x,y,l) in enumerate(batches(rows,batch,'cpu',order)):
            optimizer.zero_grad(set_to_none=True); loss=F.cross_entropy(model(x,l).transpose(1,2),y,ignore_index=-100)
            if replay is not None:
                rx,ry,rl=replay_batches[i%len(replay_batches)]; old_loss=F.cross_entropy(model(rx,rl).transpose(1,2),ry,ignore_index=-100); loss=(1-replay_weight)*loss+replay_weight*old_loss; replay_steps+=1; replay_tokens+=int((ry!=-100).sum())
            require(torch.isfinite(loss),'Nonfinite tuning loss'); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True); optimizer.step(); step+=1
            n=int((y!=-100).sum()); total+=float(loss.detach())*n; tokens+=n
        curve.append(total/tokens)
        if epoch==0 or (epoch+1)%4==0 or epoch+1==epochs: print(json.dumps(dict(objective=objective,seed=seed,epoch=epoch+1,steps=step,trainingLoss=curve[-1])),flush=True)
    return model,dict(objective=objective,seed=seed,epochs=epochs,batch=batch,lr=lr,optimizer='AdamW',steps=step,supervisedTokensPerEpoch=sum(sum(t!=-100 for t in y) for _,y,_ in rows),inputTokensPerEpoch=sum(len(x) for x,_,_ in rows),trainingLoss=curve,weightsSha256=weights_digest(model.state_dict()),replayWeight=replay_weight if replay is not None else 0.,replayBatches=replay_steps,replayTokens=replay_tokens,lossDefinition='weighted answer and replay losses' if replay is not None else objective)


def compact_report(report):
    examples={'new-context-instrument-sq-a','new-extract-date-en-a','new-grammar-window-fr-a'}
    def condensed(v):
        x={k:a for k,a in v.items() if k!='samples'}; x['contextPreference']={k:a for k,a in v['contextPreference'].items() if k!='samples'}
        x['examples']=[{k:r[k] for k in ('id','language','question','history','reference','text','finishReason','wordF1','exact','invalidUtf8')} for r in v['samples'] if r['id'] in examples]
        return x
    def run_summary(v): return {**v,'instruction':condensed(v['instruction'])}
    return {**report,'baseline':run_summary(report['baseline']),'runs':{k:run_summary(v) for k,v in report['runs'].items()},'guardedAnswerOnly':condensed(report['guardedAnswerOnly']),'guardedReplay':condensed(report['guardedReplay'])}


def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--parent',type=pathlib.Path,required=True); p.add_argument('--parent-report',type=pathlib.Path,help='Exact report generated with a regenerated parent checkpoint'); p.add_argument('--output',type=pathlib.Path,required=True); p.add_argument('--epochs',type=int,default=24); p.add_argument('--seed',type=int,default=42); p.add_argument('--secondary-seed',type=int,default=43); p.add_argument('--lr',type=float,default=.0015); a=p.parse_args()
    require(1<=a.epochs<=80 and 0<a.lr<=.01 and math.isfinite(a.lr) and 0<=a.seed<2**32 and 0<=a.secondary_seed<2**32 and a.seed!=a.secondary_seed,'Invalid experiment plan'); require(not a.output.exists(),'Use a new output directory'); a.output.mkdir(parents=True)
    expected=json.loads((ROOT/'data/xsus-corpus-v2/comparison-report.json').read_text())['expanded']; parts=load(); data_audit=audit(parts); require(data_audit==json.loads((DIR/'audit-report.json').read_text()),'Corpus audit mismatch')
    regenerated=None
    if a.parent_report is not None:
        require(a.parent_report.stat().st_size<=2*1024*1024,'Parent report size limit'); regenerated=json.loads(a.parent_report.read_text())
    set_seed(a.seed); old,tok,parent=load_parent(a.parent,expected,regenerated); set_seed(a.seed); initial=extend(old)
    # The migration retains the old 64-position computation; only new position rows are random.
    old.eval(); initial.eval()
    with torch.no_grad():
        probe=torch.tensor([[0,100,101,102]]); lang=torch.tensor([0]); torch.testing.assert_close(old(probe,lang),initial(probe,lang),atol=0,rtol=0)
    held=parts['evaluation']; prior=load_dataset(ROOT/'data/xsus-progressive-corpus.json')['evaluation']; prior_rows=windows(prior,tok,old.c.context)
    def measure(m,guard=False): return dict(instruction=assess(m,tok,held,guard),legacyLanguage=evaluate(m,prior_rows,8,'cpu',prior))
    print('BASELINE',flush=True); base=measure(initial)
    runs={}; models={}
    replay_data,replay_audit=build_pretraining_corpus(ROOT/'data/xsus-corpus-v2/manifest.json',ROOT/'data/xsus-progressive-corpus.json'); require(replay_audit['datasetSha256']==parent['identity']['datasetSha256'],'Replay parent corpus mismatch'); replay_rows=windows(replay_data['training'],tok,old.c.context)
    for name,obj,seed in [('fullLossControl','full-sequence',a.seed),('answerOnly','answer-only',a.seed),('answerOnlySecondSeed','answer-only',a.secondary_seed),('answerOnlyReplay','answer-only',a.seed)]:
        print(name,flush=True); model,trace=tune(initial,tok,parts['training'],obj,a.epochs,seed,a.lr,replay=replay_rows if name=='answerOnlyReplay' else None);  runs[name]=dict(training=trace,**measure(model)); models[name]=model
        state=dict(schema=1,experimental=True,productionReady=False,config=asdict(model.c),merges=tok.merges,parent=parent,datasetSha256=data_audit['datasetSha256'],evaluationSha256=data_audit['evaluationSha256'],training=trace,model=model.state_dict()); path=a.output/(name+'.pt'); atomic_write(path,lambda f:torch.save(state,f)); runs[name]['checkpointSha256']=hashlib.sha256(path.read_bytes()).hexdigest()
    guarded=assess(models['answerOnly'],tok,held,guard=True); guarded_replay=assess(models['answerOnlyReplay'],tok,held,guard=True,utf8_guard=True)
    report=dict(experimental=True,productionReady=False,backend='cpu',gpuExecuted=False,parent=parent,dataAudit=data_audit,config=asdict(initial.c),parameters=sum(p.numel() for p in initial.parameters()),migration=dict(oldContext=old.c.context,newContext=initial.c.context,prefixLogitsExact=True),baseline=base,runs=runs,guardedAnswerOnly=guarded,guardedReplay=guarded_replay,notes='Fixed epochs, two tuning seeds and equal-update full-loss control at primary seed. Secondary seed changes batch order, not migrated initial weights. Replay is an exploratory follow-up chosen after the first three runs showed forgetting; its extra forward pass means it is not equal compute. Fresh blind validation is required. Synthetic small held-out benchmark; exact match is not general instruction competence. No checkpoints promoted.')
    atomic_write(a.output/'report.json',lambda f:f.write((json.dumps(report,ensure_ascii=False,indent=2)+'\n').encode())); atomic_write(a.output/'summary.json',lambda f:f.write((json.dumps(compact_report(report),ensure_ascii=False,separators=(',',':'))+'\n').encode()));
    summary={k:{'exact':v['instruction']['exact'],'f1':v['instruction']['meanWordF1'],'answerPpl':v['instruction']['answerPerplexity'],'pairPreference':v['instruction']['contextPreference']['preferred'],'pairComparisons':v['instruction']['contextPreference']['comparisons'],'tokenRepeat':v['instruction']['meanTokenTrigramRepeat'],'legacyBitsPerByte':v['legacyLanguage']['bitsPerByte']} for k,v in [('baseline',base),*runs.items()]}; print('XSUS_INSTRUCTION_COMPARISON '+json.dumps(summary),flush=True)


if __name__=='__main__': main()
