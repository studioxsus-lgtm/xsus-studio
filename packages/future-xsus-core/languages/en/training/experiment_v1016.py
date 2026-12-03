"""Diverse licensed prose and instruction continuation, experimental only."""
import argparse
import hashlib
import json
from pathlib import Path
from random import Random
import tomllib
import tracemalloc

from ..data.preparation.corpus import load_corpus
from ..models.transformer_v10 import TransformerV10
from .experiment_v7 import normalized,audit
from .experiment_v102 import encoded_rows,with_byte_loss
from .experiment_v104 import pretraining_rows,fit
from .experiment_v108 import quality
from .experiment_v1015 import ROOT,datasets as prior_datasets


def datasets():
    manifest=tomllib.loads((ROOT/'data/manifests/v1016-diverse.toml').read_text())
    for path,digest in manifest['sha256'].items():
        if hashlib.sha256((ROOT/path).read_bytes()).hexdigest()!=digest: raise ValueError(f'corpus digest mismatch: {path}')
    old_docs,old_val,old_train,old_sft_val,suites,_=prior_datasets()
    def rows(split): return [json.loads(line) for line in (ROOT/f'data/v1016-turing-{split}.jsonl').read_text().splitlines()]
    left,right=rows('train'),rows('validation')
    counts=(len(left),len(right),len({r['source_path'] for r in left}),len({r['source_path'] for r in right}))
    if counts!=tuple(manifest[key] for key in ('training_paragraphs','validation_paragraphs','training_source_documents','validation_source_documents')): raise ValueError('prose count mismatch')
    if {r['source_path'] for r in left}&{r['source_path'] for r in right}: raise ValueError('source document leakage')
    new_docs=[r['text'] for r in left]; new_val=[r['text'] for r in right]
    if len(set(map(normalized,new_docs+new_val)))!=len(new_docs)+len(new_val) or set(map(normalized,new_docs+new_val))&set(map(normalized,old_docs+old_val)): raise ValueError('prose overlap')
    new_train=load_corpus(ROOT/'data/v1016-instructions.jsonl')
    new_sft_val=load_corpus(ROOT/'evaluation/v1016-instruction-validation.jsonl')
    new_test=load_corpus(ROOT/'evaluation/v1016-instruction-holdout.jsonl')
    if (len(new_train),len(new_sft_val),len(new_test))!=tuple(manifest[key] for key in ('instruction_train','instruction_validation','instruction_holdout')): raise ValueError('instruction count mismatch')
    suites={**suites,'diverse':new_test}
    train=old_train+new_train; val=old_sft_val+new_sft_val
    heldout=tuple(r for cases in suites.values() for r in cases)
    integrity=audit(train,val+heldout)
    if any(integrity[k] for k in ('duplicate_conversations','conversation_overlap','evaluation_rows_with_shared_target')): raise ValueError('instruction overlap')
    excluded={normalized(t) for r in val+heldout for t in (r.conversation.text,r.response)}
    if set(map(normalized,new_docs+old_docs))&excluded: raise ValueError('prose overlaps holdout')
    if set(map(normalized,new_val))&{normalized(t) for r in train for t in (r.conversation.text,r.response)}: raise ValueError('validation overlaps training')
    replay=Random(23).sample(old_docs,320)
    return new_docs+replay,old_val+new_val,train,val,suites,integrity


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--pretrain-epochs',type=int,default=1)
    p.add_argument('--sft-epochs',type=int,default=4)
    a=p.parse_args(argv)
    if not 1<=a.pretrain_epochs<=10 or not 1<=a.sft_epochs<=30 or a.output.exists() or a.output.resolve().is_relative_to(ROOT/'models'): p.error('new experimental output outside registry and bounded epochs required')
    docs,prose_val,train,val,suites,integrity=datasets()
    checkpoint=ROOT/'evaluation/v1015-micro-experimental.npz'
    baseline,tokenizer,fmt=TransformerV10.load(checkpoint)
    original,original_tokenizer,original_fmt=TransformerV10.load(ROOT/'evaluation/v1014-micro-float.npz')
    model,_,_=TransformerV10.load(checkpoint)
    if fmt!='plain' or original_fmt!=fmt or original_tokenizer!=tokenizer: raise ValueError('incompatible baseline')
    tracemalloc.start()
    pretrain=fit(model,pretraining_rows(tokenizer,docs,model.context),pretraining_rows(tokenizer,prose_val,model.context),epochs=a.pretrain_epochs)
    sft=fit(model,encoded_rows(tokenizer,train,model.context),encoded_rows(tokenizer,val,model.context),epochs=a.sft_epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(a.output,tokenizer,fmt); model,tokenizer,fmt=TransformerV10.load(a.output)
    models={'v10_14':original,'v10_15':baseline,'v10_16':model}
    new_rows=[json.loads(line) for line in (ROOT/'evaluation/v1016-instruction-holdout.jsonl').read_text().splitlines()]
    report={'parameters':model.parameter_count,'pretrain_documents':len(docs),'validation_documents':len(prose_val),'sft_rows':len(train),'sft_validation_rows':len(val),'split_audit':integrity,'pretraining':pretrain,'supervised_fine_tuning':sft,'peak_traced_python_bytes':peak,'base_checkpoint_sha256':hashlib.sha256(checkpoint.read_bytes()).hexdigest(),'checkpoint_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'checkpoint_bytes':a.output.stat().st_size,'independent_annotation_verified':False,'semantic_contamination_excluded':False,'production_authorized':False,'suites':{},'instruction_checks':{name:quality(m,tokenizer,suites['diverse'],new_rows) for name,m in models.items()}}
    for name,cases in suites.items(): report['suites'][name]={key:with_byte_loss(m,tokenizer,cases,fmt) for key,m in models.items()}
    report['candidate_improved']=all(s['v10_16']['loss_per_token']<=min(s['v10_14']['loss_per_token'],s['v10_15']['loss_per_token']) and s['v10_16']['exact_matches']>=max(s['v10_14']['exact_matches'],s['v10_15']['exact_matches']) for s in report['suites'].values()) and report['suites']['diverse']['v10_16']['exact_matches']>max(report['suites']['diverse'][key]['exact_matches'] for key in ('v10_14','v10_15'))
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__': main()
