"""Offline corpus preparation and training-only tokenizer experiment."""
import argparse
import hashlib
import json
from math import log
from pathlib import Path
from random import Random
from time import perf_counter
import tracemalloc

from ..data.preparation.corpus import load_corpus
from ..models.transformer_v10 import TransformerV10,Adam
from ..text.tokenizer import BytePairTokenizer
from .experiment_v7 import clean_training,normalized,audit,key
from .experiment_v10 import tensors,candidate_metrics
from .train import _encode,_prepare_examples

ROOT=Path(__file__).resolve().parents[1]


def prepare_split(rows,holdout,*,seed=23,cap=3):
    if type(cap) is not int or not 1<=cap<=10:
        raise ValueError('invalid per-target cap')
    clean=clean_training(rows,holdout)
    groups={}
    for row in clean: groups.setdefault(normalized(row.response),[]).append(row)
    targets=sorted(groups); rng=Random(seed); rng.shuffle(targets)
    val_keys=set(targets[:max(1,len(targets)//10)])
    train=[]; validation=[]
    for target in targets:
        group=sorted(groups[target],key=key)
        rng.shuffle(group)
        (validation if target in val_keys else train).extend(group[:cap])
    if not train or not validation:
        raise ValueError('insufficient distinct target groups')
    if audit(tuple(train),tuple(validation)+holdout)['conversation_overlap'] or audit(tuple(train),tuple(validation)+holdout)['evaluation_rows_with_shared_target']:
        raise ValueError('invalid split isolation')
    return tuple(train),tuple(validation),len(clean),len(groups)


def train_tokenizer(training,merges=128):
    return BytePairTokenizer.train((text for row in training for text in
        [row.conversation.text,*(turn.text for turn in row.conversation.history),row.response]),max_merges=merges)


def encoded_rows(tokenizer,rows,context):
    # Fail rather than silently discard long targets in this experiment.
    return [tensors(p,t,context) for p,t in _encode(tokenizer,rows)]


def with_byte_loss(model,tokenizer,cases,format_name):
    report=candidate_metrics(model,tokenizer,cases,format_name)
    prepared=_prepare_examples(cases,format_name)
    byte_count=sum(len(row.response.encode('utf-8'))+1 for row in prepared)
    report['prepared_response_bytes_plus_eos']=byte_count
    report['bits_per_prepared_byte']=report['loss_per_token']*report['response_tokens']/(log(2)*byte_count)
    return report


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--epochs',type=int,default=12)
    parser.add_argument('--heads',type=int,choices=(1,4),default=1)
    args=parser.parse_args(argv)
    if not 1<=args.epochs<=30 or args.output.exists() or args.output.resolve().is_relative_to(ROOT/'models'):
        parser.error('new experimental output outside registry and 1–30 epochs required')
    paths=('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl','evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl')
    legacy,added,v7,regression,test=(load_corpus(ROOT/name) for name in paths)
    train,validation,clean_rows,groups=prepare_split(legacy+added,v7+regression+test)
    tokenizer=train_tokenizer(train)
    model=TransformerV10(tokenizer.vocab_size,context=256,width=64,ff=128,heads=args.heads)
    encoded=encoded_rows(tokenizer,train,model.context)
    val=encoded_rows(tokenizer,validation,model.context)
    def mean(rows):
        return sum(model.loss_and_gradients(x,y,m,gradients=False)[0]*sum(m) for x,y,m in rows)/sum(sum(m) for _,_,m in rows)
    optimizer=Adam(model); rng=Random(23); best=None; best_loss=float('inf'); best_epoch=0; epochs=[]
    initial={'train_loss':mean(encoded),'validation_loss':mean(val)}
    tracemalloc.start(); started=perf_counter()
    for epoch in range(args.epochs):
        rng.shuffle(encoded)
        for x,y,m in encoded:
            _,gradient=model.loss_and_gradients(x,y,m)
            optimizer.update(model,gradient,.001*(1-.5*epoch/max(1,args.epochs-1)))
        record={'epoch':epoch+1,'train_loss':mean(encoded),'validation_loss':mean(val)}
        epochs.append(record)
        if record['validation_loss']<best_loss:
            best_loss=record['validation_loss']; best_epoch=epoch+1; best={k:v.copy() for k,v in model.params.items()}
        if epoch+1-best_epoch>=3:
            break
    seconds=perf_counter()-started; peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.params=best
    model.save(args.output,tokenizer,'plain')
    model,tokenizer,format_name=TransformerV10.load(args.output)
    baseline_name,candidate_name,baseline_path=('v10_1','v10_2','v10-transformer-experimental.npz') if args.heads==1 else ('v10_2','v10_3','v102-transformer-experimental.npz')
    baseline,old_tokenizer,old_format=TransformerV10.load(ROOT/'evaluation'/baseline_path)
    if args.heads==4 and (old_tokenizer!=tokenizer or old_format!=format_name or baseline.parameter_count!=model.parameter_count or baseline.context!=model.context):
        raise ValueError('controlled comparison requires matching tokenizer, prompt format and dimensions')
    report={'parameters':model.parameter_count,'vocabulary':tokenizer.vocab_size,'merges':len(tokenizer.merges),'context':model.context,
            'heads':model.heads,'clean_rows':clean_rows,'distinct_target_groups':groups,'train_rows':len(train),'validation_rows':len(validation),
            'response_tokens_per_epoch':sum(sum(m) for _,_,m in encoded),'input_tokens_per_epoch':sum(len(x) for x,_,_ in encoded),
            'initial':initial,'epochs':epochs,'selected_epoch':best_epoch,'training_seconds':seconds,'peak_traced_python_bytes':peak,
            'checkpoint_bytes':args.output.stat().st_size,'checkpoint_sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),
            'dataset_sha256':{name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in paths},
            'split_audit':audit(train,validation+v7+regression+test),'tokenizer_fitted_on_training_only':True,
            'semantic_contamination_excluded':False,'independent_annotation_verified':False,'production_authorized':False,'suites':{}}
    for name,cases in [('new',test),('v7',v7),('legacy',regression)]:
        report['suites'][name]={baseline_name:with_byte_loss(baseline,old_tokenizer,cases,old_format),candidate_name:with_byte_loss(model,tokenizer,cases,format_name)}
    report['candidate_improved']=all(s[candidate_name]['exact_matches']>=s[baseline_name]['exact_matches'] for s in report['suites'].values()) and report['suites']['new'][candidate_name]['exact_matches']>report['suites']['new'][baseline_name]['exact_matches']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
