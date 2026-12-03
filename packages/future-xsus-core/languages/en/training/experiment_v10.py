"""Offline response-masked Transformer training, fixed test sets and baseline."""
import argparse
import hashlib
import json
from math import exp
from pathlib import Path
from random import Random
from time import perf_counter
import tracemalloc

import numpy as np

from ..data.preparation.corpus import load_corpus
from ..models.checkpoint import load_checkpoint
from ..models.transformer_v10 import TransformerV10,Adam
from ..text.generation.conversation_format import prompt_tokens
from ..text.normalization.model_input import prepare_model_input
from .experiment_v7 import clean_training,normalized,audit,metrics
from .train import _prepare_examples,_encode

ROOT=Path(__file__).resolve().parents[1]


def tensors(prompt,targets,context):
    sequence=prompt+targets
    if len(targets)>context:
        raise ValueError('response exceeds experimental context limit')
    drop=max(0,len(sequence)-1-context)
    x=sequence[drop:-1]; y=sequence[drop+1:]
    mask=[i+drop>=len(prompt)-1 for i in range(len(x))]
    return x,y,mask


def candidate_metrics(model,tokenizer,cases,format_name):
    started=perf_counter(); total=count=correct=produced=0
    first_token_seconds=0.; generation_seconds=0.
    for row,(prompt,targets) in zip(cases,_encode(tokenizer,_prepare_examples(cases,format_name))):
        x,y,mask=tensors(prompt,targets,model.context)
        loss,_=model.loss_and_gradients(x,y,mask,gradients=False)
        total+=loss*sum(mask); count+=sum(mask)
        prepared,rewrite=prepare_model_input(row.conversation,format_name)
        p=prompt_tokens(tokenizer,prepared)
        start=perf_counter(); model.generate(p,max_tokens=1); first_token_seconds+=perf_counter()-start
        start=perf_counter(); tokens=model.generate(p,max_tokens=96); generation_seconds+=perf_counter()-start
        produced+=len(tokens)
        output=tokenizer.decode(tokens,errors='replace').strip()
        if rewrite: output=rewrite.restore(output)
        correct+=normalized(output)==normalized(row.response)
    return {'loss_per_token':total/count,'perplexity':exp(total/count),'exact_matches':correct,'cases':len(cases),
            'response_tokens':count,'generated_tokens':produced,'tokens_per_second':produced/max(generation_seconds,1e-9),
            'mean_first_token_seconds':first_token_seconds/len(cases),'elapsed_seconds':perf_counter()-started}


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--epochs',type=int,default=5)
    args=parser.parse_args(argv)
    if args.epochs<1 or args.epochs>30 or args.output.exists() or args.output.resolve().is_relative_to(ROOT/'models'):
        parser.error('new experimental output outside registry and 1–30 epochs required')
    paths=('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl','evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl')
    legacy,added,v7,regression,test=(load_corpus(ROOT/name) for name in paths)
    tokenizer,baseline,revision=load_checkpoint(ROOT/'models/checkpoints/xsus-en-written-v5.json.gz')
    format_name=baseline.prompt_format
    cleaned=clean_training(legacy+added,v7+regression+test)
    prepared=_prepare_examples(cleaned,format_name)
    prepared_eval=_prepare_examples(v7+regression+test,format_name)
    cleaned=clean_training(prepared,prepared_eval)
    groups={}
    for row in cleaned: groups.setdefault(normalized(row.response),[]).append(row)
    targets=sorted(groups); rng=Random(23); rng.shuffle(targets)
    val_keys=set(targets[:max(1,len(targets)//10)])
    train=tuple(row for target in targets if target not in val_keys for row in groups[target])
    validation=tuple(row for target in targets if target in val_keys for row in groups[target])
    if not train or not validation: raise ValueError('empty training or validation split')
    model=TransformerV10(tokenizer.vocab_size)
    encoded=[tensors(p,t,model.context) for p,t in _encode(tokenizer,train) if len(t)<=model.context]
    val=[tensors(p,t,model.context) for p,t in _encode(tokenizer,validation) if len(t)<=model.context]
    if not encoded or not val: raise ValueError('empty encoded split')
    def mean_loss(rows):
        return sum(model.loss_and_gradients(x,y,m,gradients=False)[0]*sum(m) for x,y,m in rows)/sum(sum(m) for _,_,m in rows)
    optimizer=Adam(model); best=None; best_loss=float('inf'); epochs=[]
    initial={'train_loss':mean_loss(encoded),'validation_loss':mean_loss(val)}
    tracemalloc.start(); started=perf_counter()
    for epoch in range(args.epochs):
        rng.shuffle(encoded)
        for x,y,m in encoded:
            _,gradient=model.loss_and_gradients(x,y,m)
            optimizer.update(model,gradient,.001*(1-.5*epoch/max(1,args.epochs-1)))
        record={'epoch':epoch+1,'train_loss':mean_loss(encoded),'validation_loss':mean_loss(val)}
        epochs.append(record)
        if record['validation_loss']<best_loss:
            best_loss=record['validation_loss']; best={k:v.copy() for k,v in model.params.items()}
    seconds=perf_counter()-started; peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.params=best
    model.save(args.output,tokenizer,format_name)
    model,tokenizer,format_name=TransformerV10.load(args.output)
    report={'architecture':'one causal attention head, learned positional embedding, three parameter-free layer norms, ReLU FFN, untied output head',
            'parameters':model.parameter_count,'vocabulary':tokenizer.vocab_size,'context':model.context,'width':model.width,'ff':model.ff,
            'train_rows':len(train),'validation_rows':len(validation),'encoded_train_rows':len(encoded),'encoded_validation_rows':len(val),
            'training_response_tokens_per_epoch':sum(sum(m) for _,_,m in encoded),'initial':initial,'epochs':epochs,
            'training_seconds':seconds,'peak_traced_python_bytes':peak,'baseline_revision':revision,
            'checkpoint_bytes':args.output.stat().st_size,'checkpoint_sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),
            'dataset_sha256':{name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in paths},
            'prepared_split_audit':audit(train,validation+prepared_eval),'semantic_contamination_excluded':False,
            'suites':{},'production_authorized':False}
    for name,cases in [('new',test),('v7',v7),('legacy',regression)]:
        base=metrics(tokenizer,baseline,cases); base['perplexity']=exp(base['loss_per_token'])
        report['suites'][name]={'baseline':base,'candidate':candidate_metrics(model,tokenizer,cases,format_name)}
    report['candidate_improved']=all(s['candidate']['loss_per_token']<=s['baseline']['loss_per_token'] and s['candidate']['exact_matches']>=s['baseline']['exact_matches'] for s in report['suites'].values()) and report['suites']['new']['candidate']['exact_matches']>report['suites']['new']['baseline']['exact_matches']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
