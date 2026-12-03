"""Offline causal prose pretraining followed by response-masked fine-tuning."""
import argparse
import hashlib
import json
from pathlib import Path
from random import Random
from time import perf_counter
import tracemalloc

from ..data.preparation.corpus import load_corpus
from ..models.transformer_v10 import TransformerV10,Adam
from ..text.tokenizer import BOS,EOS
from .experiment_v7 import normalized,audit
from .experiment_v102 import prepare_split,train_tokenizer,encoded_rows,with_byte_loss

ROOT=Path(__file__).resolve().parents[1]


def load_prose(path):
    rows=[json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]
    if not rows or any(set(row)!={'id','text'} or not isinstance(row['id'],str) or not isinstance(row['text'],str) or not row['text'].strip() for row in rows):
        raise ValueError('invalid prose documents')
    if len({r['id'] for r in rows})!=len(rows) or len({normalized(r['text']) for r in rows})!=len(rows):
        raise ValueError('duplicate prose source')
    return tuple(row['text'] for row in rows)


def pretraining_rows(tokenizer,documents,context):
    """Cover every next-token target once; overlapping boundary token only."""
    rows=[]
    for text in documents:
        sequence=[BOS,*tokenizer.encode(text),EOS]
        for start in range(0,len(sequence)-1,context):
            chunk=sequence[start:start+context+1]
            rows.append((chunk[:-1],chunk[1:],[True]*(len(chunk)-1)))
    if not rows:
        raise ValueError('empty pretraining corpus')
    return rows


def fit(model,train,val,*,epochs,seed=23,patience=None):
    optimizer=Adam(model); rng=Random(seed); best=None; best_loss=float('inf'); best_epoch=0; records=[]
    def mean(rows):
        return sum(model.loss_and_gradients(x,y,m,gradients=False)[0]*sum(m) for x,y,m in rows)/sum(sum(m) for _,_,m in rows)
    initial={'train_loss':mean(train),'validation_loss':mean(val)}
    started=perf_counter()
    for epoch in range(epochs):
        rng.shuffle(train)
        for x,y,m in train:
            _,gradient=model.loss_and_gradients(x,y,m)
            optimizer.update(model,gradient,.001*(1-.5*epoch/max(1,epochs-1)))
        record={'epoch':epoch+1,'train_loss':mean(train),'validation_loss':mean(val)}
        records.append(record)
        if record['validation_loss']<best_loss:
            best_loss=record['validation_loss']; best_epoch=epoch+1; best={k:v.copy() for k,v in model.params.items()}
        if patience is not None and epoch+1-best_epoch>=patience:
            break
    model.params=best
    return {'initial':initial,'epochs':records,'selected_epoch':best_epoch,'seconds':perf_counter()-started,
            'training_updates':optimizer.step,'train_targets_per_epoch':sum(sum(m) for _,_,m in train),
            'validation_targets':sum(sum(m) for _,_,m in val)}


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--pretrain-epochs',type=int,default=4)
    parser.add_argument('--sft-epochs',type=int,default=12)
    parser.add_argument('--layers',type=int,choices=(1,2),default=1)
    args=parser.parse_args(argv)
    if not 1<=args.pretrain_epochs<=30 or not 1<=args.sft_epochs<=30 or args.output.exists() or args.output.resolve().is_relative_to(ROOT/'models'):
        parser.error('new experimental output outside registry and bounded epochs required')
    paths=('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl','evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl')
    legacy,added,v7,regression,test=(load_corpus(ROOT/name) for name in paths)
    train,validation,_,_=prepare_split(legacy+added,v7+regression+test)
    tokenizer=train_tokenizer(train)
    prose_path=ROOT/'data/v104-authored-prose.jsonl'
    prose=load_prose(prose_path)
    if len(prose)!=28: raise ValueError('unexpected authored corpus size')
    prose_train,prose_val=prose[:24],prose[24:]
    responses={normalized(row.response):row.response for row in train}
    pretrain_docs=tuple(responses[k] for k in sorted(responses))+prose_train
    excluded={normalized(text) for row in validation+v7+regression+test for text in (row.conversation.text,row.response)} | {normalized(text) for text in prose_val}
    if len({normalized(text) for text in pretrain_docs})!=len(pretrain_docs) or {normalized(text) for text in pretrain_docs}&excluded:
        raise ValueError('pretraining source overlap')
    model=TransformerV10(tokenizer.vocab_size,context=256,width=64,ff=128,heads=4,layers=args.layers)
    baseline_name,candidate_name,baseline_file=('v10_3','v10_4','v103-transformer-experimental.npz') if args.layers==1 else ('v10_4','v10_6','v104-transformer-experimental.npz')
    baseline,old_tokenizer,old_format=TransformerV10.load(ROOT/'evaluation'/baseline_file)
    if old_tokenizer!=tokenizer or old_format!='plain' or (baseline.context,baseline.width,baseline.ff,baseline.heads)!=(model.context,model.width,model.ff,model.heads):
        raise ValueError('baseline architecture mismatch')
    tracemalloc.start()
    pretrain=fit(model,pretraining_rows(tokenizer,pretrain_docs,model.context),pretraining_rows(tokenizer,prose_val,model.context),epochs=args.pretrain_epochs)
    sft=fit(model,encoded_rows(tokenizer,train,model.context),encoded_rows(tokenizer,validation,model.context),epochs=args.sft_epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(args.output,tokenizer,'plain')
    model,tokenizer,format_name=TransformerV10.load(args.output)
    report={'parameters':model.parameter_count,'heads':model.heads,'layers':model.layers,'vocabulary':tokenizer.vocab_size,'context':model.context,
            'pretrain_documents':len(pretrain_docs),'authored_prose_train':len(prose_train),'authored_prose_validation':len(prose_val),
            'unique_training_response_documents':len(responses),'sft_train_rows':len(train),'sft_validation_rows':len(validation),
            'pretraining':pretrain,'supervised_fine_tuning':sft,'peak_traced_python_bytes':peak,
            'checkpoint_bytes':args.output.stat().st_size,'checkpoint_sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),
            'dataset_sha256':{name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in paths+('data/v104-authored-prose.jsonl','data/manifests/v104-prose.toml')},
            'split_audit':audit(train,validation+v7+regression+test),'semantic_contamination_excluded':False,
            'independent_annotation_verified':False,'production_authorized':False,'suites':{}}
    for name,cases in [('new',test),('v7',v7),('legacy',regression)]:
        report['suites'][name]={baseline_name:with_byte_loss(baseline,old_tokenizer,cases,old_format),candidate_name:with_byte_loss(model,tokenizer,cases,format_name)}
    report['candidate_improved']=all(s[candidate_name]['exact_matches']>=s[baseline_name]['exact_matches'] and s[candidate_name]['loss_per_token']<=s[baseline_name]['loss_per_token'] for s in report['suites'].values()) and report['suites']['new'][candidate_name]['exact_matches']>report['suites']['new'][baseline_name]['exact_matches']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
