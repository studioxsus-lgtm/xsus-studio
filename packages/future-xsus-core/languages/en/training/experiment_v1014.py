"""CPU XSUS-LM Micro pilot using the pinned licensed prose corpus."""
import argparse
import hashlib
import json
from pathlib import Path
from random import Random
import tomllib
import tracemalloc

from ..data.preparation.corpus import load_corpus
from ..models.transformer_v10 import TransformerV10
from ..models.quantized_v1014 import save_quantized,load_quantized
from .experiment_v7 import normalized
from .experiment_v102 import prepare_split,encoded_rows,with_byte_loss
from .experiment_v104 import pretraining_rows,fit
from .experiment_v108 import quality

ROOT=Path(__file__).resolve().parents[1]


def load_style():
    manifest=tomllib.loads((ROOT/'data/manifests/v1014-style-corpus.toml').read_text())
    rows=[]
    for split in ('train','validation'):
        path=ROOT/f'data/v1014-style-{split}.jsonl'
        if hashlib.sha256(path.read_bytes()).hexdigest()!=manifest[f'{split}_sha256']:
            raise ValueError('licensed corpus digest mismatch')
        rows.append([json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()])
    left,right=rows
    if len(left)!=manifest['training_paragraphs'] or len(right)!=manifest['validation_paragraphs'] or len({r['source_path'] for r in left})!=manifest['training_source_documents'] or len({r['source_path'] for r in right})!=manifest['validation_source_documents']:
        raise ValueError('licensed corpus count mismatch')
    if {r['source_path'] for r in left}&{r['source_path'] for r in right} or len({normalized(r['text']) for r in left+right})!=len(left)+len(right):
        raise ValueError('document or paragraph overlap')
    return left,right


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True,help='int8 experimental checkpoint')
    parser.add_argument('--full-output',type=Path,required=True,help='full precision replay checkpoint')
    parser.add_argument('--pretrain-epochs',type=int,default=1)
    parser.add_argument('--sft-epochs',type=int,default=2)
    args=parser.parse_args(argv)
    outputs=(args.output,args.full_output)
    if not 1<=args.pretrain_epochs<=10 or not 1<=args.sft_epochs<=30 or len({p.resolve() for p in outputs})!=2 or any(p.exists() or p.resolve().is_relative_to(ROOT/'models') for p in outputs):
        parser.error('new distinct output paths outside model registry required')
    prose,prose_val=load_style()
    baseline,tokenizer,fmt=TransformerV10.load(ROOT/'evaluation/v1013-transformer-experimental.npz')
    if fmt!='plain': raise ValueError('plain baseline required')
    legacy,added,v7,regression,old_test=(load_corpus(ROOT/name) for name in ('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl','evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl'))
    old_train,old_val,_,_=prepare_split(legacy+added,v7+regression+old_test)
    instructions=load_corpus(ROOT/'data/v108-instructions.jsonl')
    new=load_corpus(ROOT/'data/v1013-corpus.jsonl')
    valid=load_corpus(ROOT/'evaluation/v1013-corpus-validation.jsonl')+load_corpus(ROOT/'evaluation/v108-instruction-validation.jsonl')+old_val
    challenge=load_corpus(ROOT/'evaluation/v1013-corpus-holdout.jsonl')
    replay=tuple(Random(23).sample(list(old_train),64))
    sft_rows=new+instructions+replay
    # 3 stacked blocks, 192-wide stream and 384-wide FFN: genuine >1M parameters.
    model=TransformerV10(tokenizer.vocab_size,context=256,width=192,ff=384,heads=6,layers=3)
    train=pretraining_rows(tokenizer,[r['text'] for r in prose],model.context)
    validation=pretraining_rows(tokenizer,[r['text'] for r in prose_val],model.context)
    tracemalloc.start()
    pretrain=fit(model,train,validation,epochs=args.pretrain_epochs)
    sft=fit(model,encoded_rows(tokenizer,sft_rows,model.context),encoded_rows(tokenizer,valid,model.context),epochs=args.sft_epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(args.full_output,tokenizer,fmt)
    model,tokenizer,fmt=TransformerV10.load(args.full_output)
    error=save_quantized(args.output,model,tokenizer,fmt)
    quantized,_,_=load_quantized(args.output)
    rows=[json.loads(line) for line in (ROOT/'evaluation/v1013-corpus-holdout.jsonl').read_text(encoding='utf-8').splitlines()]
    report={'parameters':model.parameter_count,'profile':'Micro pilot','layers':model.layers,'heads':model.heads,'width':model.width,'ff':model.ff,'vocab':model.vocab,'context':model.context,
            'pretrain_paragraphs':len(prose),'validation_paragraphs':len(prose_val),'sft_rows':len(sft_rows),'sft_validation_rows':len(valid),
            'pretraining':pretrain,'supervised_fine_tuning':sft,'peak_traced_python_bytes':peak,
            'full_checkpoint_bytes':args.full_output.stat().st_size,'full_checkpoint_sha256':hashlib.sha256(args.full_output.read_bytes()).hexdigest(),
            'quantized_checkpoint_bytes':args.output.stat().st_size,'quantized_checkpoint_sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),
            'max_absolute_parameter_error':error,'synthetic_independent_annotation_verified':False,'semantic_contamination_excluded':False,
            'production_authorized':False,'suites':{},'instruction_checks':{'v10_13':quality(baseline,tokenizer,challenge,rows),'micro_float':quality(model,tokenizer,challenge,rows),'micro_int8':quality(quantized,tokenizer,challenge,rows)}}
    for name,cases in [('new_corpus',challenge),('v10',old_test),('v7',v7),('legacy',regression)]:
        report['suites'][name]={'v10_13':with_byte_loss(baseline,tokenizer,cases,fmt),'micro_float':with_byte_loss(model,tokenizer,cases,fmt),'micro_int8':with_byte_loss(quantized,tokenizer,cases,fmt)}
    report['candidate_improved']=all(s['micro_int8']['loss_per_token']<=s['v10_13']['loss_per_token'] and s['micro_int8']['exact_matches']>=s['v10_13']['exact_matches'] for s in report['suites'].values()) and report['suites']['new_corpus']['micro_int8']['exact_matches']>report['suites']['new_corpus']['v10_13']['exact_matches']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
