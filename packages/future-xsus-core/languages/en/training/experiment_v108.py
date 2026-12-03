"""Experimental instruction fine-tuning with frozen regression and format checks."""
import argparse
import hashlib
import json
from pathlib import Path
from random import Random
import tracemalloc

from ..data.preparation.corpus import load_corpus
from ..models.transformer_v10 import TransformerV10
from ..text.generation.conversation_format import prompt_tokens
from .experiment_v7 import audit,normalized,key
from .experiment_v102 import prepare_split,encoded_rows,with_byte_loss
from .experiment_v104 import fit

ROOT=Path(__file__).resolve().parents[1]


def unique_object(pairs):
    result={}
    for key,value in pairs:
        if key in result: raise ValueError('duplicate JSON key')
        result[key]=value
    return result


def reject_constant(value):
    raise ValueError(f'non-JSON constant: {value}')


def instruction_checks(output,row):
    if row['json']:
        try:
            parsed=json.loads(output,object_pairs_hook=unique_object,parse_constant=reject_constant)
            expected=json.loads(row['response'])
            correct=isinstance(parsed,dict) and parsed.keys()==expected.keys() and all(type(parsed[k]) is type(v) and parsed[k]==v for k,v in expected.items())
            return {'valid_json':True,'exact_structure':correct,'required_terms_present':None}
        except (ValueError,TypeError):
            return {'valid_json':False,'exact_structure':False,'required_terms_present':None}
    text=normalized(output)
    return {'valid_json':None,'exact_structure':None,'required_terms_present':all(normalized(term) in text for term in row['required'])}


def quality(model,tokenizer,cases,rows):
    result=[]
    for case,row in zip(cases,rows,strict=True):
        tokens=model.generate(prompt_tokens(tokenizer,case.conversation),96)
        output=tokenizer.decode(tokens,errors='replace').strip()
        result.append({'output':output,**instruction_checks(output,row)})
    return {'json_cases':sum(row['json'] for row in rows),
            'valid_json':sum(r['valid_json'] is True for r in result),'exact_structure':sum(r['exact_structure'] is True for r in result),
            'text_cases':sum(not row['json'] for row in rows),'required_terms_present':sum(r['required_terms_present'] is True for r in result),
            'details':result}


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--epochs',type=int,default=8)
    args=parser.parse_args(argv)
    if not 1<=args.epochs<=30 or args.output.exists() or args.output.resolve().is_relative_to(ROOT/'models'):
        parser.error('new experimental output outside registry and bounded epochs required')
    paths=('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl','evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl',
           'data/v108-instructions.jsonl','evaluation/v108-instruction-validation.jsonl','evaluation/v108-instruction-holdout.jsonl')
    legacy,added,v7,regression,test,new,valid,challenge=(load_corpus(ROOT/name) for name in paths)
    old_train,old_val,_,_=prepare_split(legacy+added,v7+regression+test)
    # Do not silently remove overlap from existing training: a challenge must
    # be disjoint from the historical fitted model's data as far as known.
    holdout=old_val+valid+v7+regression+test+challenge
    integrity=audit(old_train+new,holdout)
    if integrity['duplicate_conversations'] or integrity['conversation_overlap'] or integrity['evaluation_rows_with_shared_target']:
        raise ValueError('instruction split overlap')
    replay=tuple(Random(23).sample(list(old_train),min(64,len(old_train))))
    model,tokenizer,format_name=TransformerV10.load(ROOT/'evaluation/v104-transformer-experimental.npz')
    if format_name!='plain': raise ValueError('plain baseline required')
    baseline,_,_=TransformerV10.load(ROOT/'evaluation/v104-transformer-experimental.npz')
    tracemalloc.start()
    training=fit(model,encoded_rows(tokenizer,new+replay,model.context),encoded_rows(tokenizer,old_val+valid,model.context),epochs=args.epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(args.output,tokenizer,format_name)
    model,tokenizer,format_name=TransformerV10.load(args.output)
    rows=[json.loads(line) for line in (ROOT/paths[-1]).read_text(encoding='utf-8').splitlines()]
    report={'parameters':model.parameter_count,'new_instruction_rows':len(new),'replay_rows':len(replay),'new_validation_rows':len(valid),
            'historical_validation_rows':len(old_val),'training':training,'peak_traced_python_bytes':peak,
            'checkpoint_bytes':args.output.stat().st_size,'checkpoint_sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),
            'dataset_sha256':{name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in paths+('data/manifests/v108-instructions.toml',)},
            'split_audit':integrity,'independent_annotation_verified':False,'semantic_contamination_excluded':False,'production_authorized':False,'suites':{},
            'instruction_checks':{'v10_4':quality(baseline,tokenizer,challenge,rows),'v10_8':quality(model,tokenizer,challenge,rows)}}
    for name,cases in [('instruction',challenge),('new',test),('v7',v7),('legacy',regression)]:
        report['suites'][name]={'v10_4':with_byte_loss(baseline,tokenizer,cases,format_name),'v10_8':with_byte_loss(model,tokenizer,cases,format_name)}
    report['candidate_improved']=all(s['v10_8']['exact_matches']>=s['v10_4']['exact_matches'] and s['v10_8']['loss_per_token']<=s['v10_4']['loss_per_token'] for s in report['suites'].values()) and report['suites']['instruction']['v10_8']['exact_matches']>report['suites']['instruction']['v10_4']['exact_matches']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
