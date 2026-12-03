"""Continue the verified Micro pilot with audited rehearsal and extended training."""
import argparse
import hashlib
import json
from pathlib import Path
import tracemalloc
import tomllib

from ..data.preparation.corpus import load_corpus
from ..models.transformer_v10 import TransformerV10
from .experiment_v7 import normalized,audit
from .experiment_v102 import prepare_split,encoded_rows,with_byte_loss
from .experiment_v104 import pretraining_rows,load_prose,fit
from .experiment_v108 import quality
from .experiment_v1014 import ROOT,load_style


def distinct_prose(documents,excluded):
    seen=set(excluded); result=[]
    for text in documents:
        key=normalized(text)
        if key and key not in seen:
            seen.add(key); result.append(text)
    return result


def datasets():
    manifest=tomllib.loads((ROOT/'data/manifests/v1015-micro-replay.toml').read_text())
    for path,digest in manifest['sha256'].items():
        if hashlib.sha256((ROOT/path).read_bytes()).hexdigest()!=digest:
            raise ValueError(f'corpus digest mismatch: {path}')
    paths=('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl',
           'evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl',
           'data/v108-instructions.jsonl','data/v1013-corpus.jsonl',
           'evaluation/v1013-corpus-validation.jsonl','evaluation/v108-instruction-validation.jsonl',
           'evaluation/v1013-corpus-holdout.jsonl','evaluation/v108-instruction-holdout.jsonl')
    legacy,added,v7,regression,old_test,instructions,new,new_val,instruction_val,challenge,instruction_test=(load_corpus(ROOT/name) for name in paths)
    old_train,old_val,_,_=prepare_split(legacy+added,v7+regression+old_test)
    train=old_train+instructions+new; validation=old_val+new_val+instruction_val
    heldout=v7+regression+old_test+challenge+instruction_test
    integrity=audit(train,validation+heldout)
    if any(integrity[k] for k in ('duplicate_conversations','conversation_overlap','evaluation_rows_with_shared_target')):
        raise ValueError('instruction split overlap')
    prose,prose_val=load_style()
    original=load_prose(ROOT/'data/v104-authored-prose.jsonl')
    validation_prose=[r['text'] for r in prose_val]+list(original[24:])
    excluded={normalized(t) for r in validation+heldout for t in (r.conversation.text,r.response)} | {normalized(t) for t in validation_prose}
    documents=distinct_prose([r['text'] for r in prose]+list(original[:24])+[r.response for r in train],excluded)
    if len(documents)<len(prose): raise ValueError('unexpected corpus shrinkage')
    if (len(documents),len(validation_prose),len(train),len(validation))!=tuple(manifest[key] for key in ('pretrain_documents','validation_documents','instruction_train','instruction_validation')):
        raise ValueError('corpus counts mismatch')
    return documents,validation_prose,train,validation,{'new_corpus':challenge,'v10':old_test,'v7':v7,'legacy':regression,'instruction':instruction_test},integrity


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--pretrain-epochs',type=int,default=2)
    parser.add_argument('--sft-epochs',type=int,default=6)
    args=parser.parse_args(argv)
    if not 1<=args.pretrain_epochs<=10 or not 1<=args.sft_epochs<=30 or args.output.exists() or args.output.resolve().is_relative_to(ROOT/'models'):
        parser.error('new experimental output outside registry and bounded epochs required')
    documents,prose_val,train,val,suites,integrity=datasets()
    checkpoint=ROOT/'evaluation/v1014-micro-float.npz'
    baseline,tokenizer,fmt=TransformerV10.load(checkpoint)
    model,_,_=TransformerV10.load(checkpoint)
    if fmt!='plain': raise ValueError('plain baseline required')
    tracemalloc.start()
    pretrain=fit(model,pretraining_rows(tokenizer,documents,model.context),pretraining_rows(tokenizer,prose_val,model.context),epochs=args.pretrain_epochs,patience=2)
    sft=fit(model,encoded_rows(tokenizer,train,model.context),encoded_rows(tokenizer,val,model.context),epochs=args.sft_epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(args.output,tokenizer,fmt)
    model,tokenizer,fmt=TransformerV10.load(args.output)
    rows=[json.loads(line) for line in (ROOT/'evaluation/v1013-corpus-holdout.jsonl').read_text(encoding='utf-8').splitlines()]
    report={'parameters':model.parameter_count,'base_checkpoint_sha256':hashlib.sha256(checkpoint.read_bytes()).hexdigest(),
            'checkpoint_sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),'checkpoint_bytes':args.output.stat().st_size,
            'pretrain_documents':len(documents),'validation_documents':len(prose_val),'sft_rows':len(train),'sft_validation_rows':len(val),
            'split_audit':integrity,'pretraining':pretrain,'supervised_fine_tuning':sft,'peak_traced_python_bytes':peak,
            'production_authorized':False,'independent_annotation_verified':False,'semantic_contamination_excluded':False,
            'suites':{},'instruction_checks':{'v10_14':quality(baseline,tokenizer,suites['new_corpus'],rows),'v10_15':quality(model,tokenizer,suites['new_corpus'],rows)}}
    for name,cases in suites.items():
        report['suites'][name]={'v10_14':with_byte_loss(baseline,tokenizer,cases,fmt),'v10_15':with_byte_loss(model,tokenizer,cases,fmt)}
    report['candidate_improved']=all(s['v10_15']['loss_per_token']<=s['v10_14']['loss_per_token'] and s['v10_15']['exact_matches']>=s['v10_14']['exact_matches'] for s in report['suites'].values()) and report['suites']['new_corpus']['v10_15']['exact_matches']>report['suites']['new_corpus']['v10_14']['exact_matches']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
