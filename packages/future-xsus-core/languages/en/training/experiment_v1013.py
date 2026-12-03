"""Train a balanced original corpus candidate and replay prior tasks."""
import argparse
import hashlib
import json
from pathlib import Path
from random import Random
import tracemalloc

from ..data.preparation.corpus import load_corpus
from ..data.preparation.corpus_v1013 import load_authored,audit_splits,near_duplicate_pairs
from ..models.transformer_v10 import TransformerV10
from ..text.understanding.semantic_v8 import ConceptModel
from ..text.context_rank_v99 import TemporalTieRanker
from .experiment_v7 import normalized
from .experiment_v102 import prepare_split,encoded_rows,with_byte_loss
from .experiment_v104 import fit
from .experiment_v108 import quality
from .experiment_v1011 import planned_examples,evaluate,load

ROOT=Path(__file__).resolve().parents[1]


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--epochs',type=int,default=10)
    args=parser.parse_args(argv)
    if not 1<=args.epochs<=30 or args.output.exists() or args.output.resolve().is_relative_to(ROOT/'models'):
        parser.error('new experimental output outside registry and bounded epochs required')
    paths=('data/v1013-corpus.jsonl','evaluation/v1013-corpus-validation.jsonl','evaluation/v1013-corpus-holdout.jsonl')
    splits=[load_authored(ROOT/name) for name in paths]
    (new,train_rows),(valid,_),(challenge,test_rows)=splits
    split_audit=audit_splits(*splits)
    if set(split_audit[0]['categories'].values())!={8}: raise ValueError('unbalanced training corpus')
    near=near_duplicate_pairs(new+valid+challenge)
    if near: raise ValueError('high-overlap authored prompts require review')
    prior_paths=('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl','evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl',
                 'data/v108-instructions.jsonl','evaluation/v108-instruction-validation.jsonl','evaluation/v108-instruction-holdout.jsonl')
    legacy,added,v7,regression,old_test,prior_instructions,prior_val,prior_test=(load_corpus(ROOT/name) for name in prior_paths)
    old_train,old_val,_,_=prepare_split(legacy+added,v7+regression+old_test)
    context_paths=('data/v1011-context-instructions.jsonl','evaluation/v1011-context-validation.jsonl','evaluation/v1011-context-holdout.jsonl','evaluation/v1010-pipeline-holdout.jsonl')
    context_train,context_val,context_test,pipeline=(load(ROOT/name) for name in context_paths)
    prior_text={normalized(t) for row in old_train+old_val+v7+regression+old_test+prior_instructions+prior_val+prior_test for t in (row.conversation.text,row.response)}
    prior_text|={normalized(t) for row in context_train+context_val+context_test+pipeline for t in (row['query'],*row['history'],*([row['response']] if 'response' in row else []))}
    if {normalized(t) for row in new+valid+challenge for t in (row.conversation.text,row.response)}&prior_text:
        raise ValueError('authored corpus overlaps known prior data')
    concepts=ConceptModel.train((r['concept'],r['text']) for r in load(ROOT/'data/v8-concepts.jsonl'))
    ranker=TemporalTieRanker.restore(json.loads((ROOT/'evaluation/v99-context-experimental-checkpoint.json').read_text()))
    rng=Random(23); replay=tuple(rng.sample(list(old_train+prior_instructions),64))
    context_replay=planned_examples(rng.sample(context_train,12),concepts,ranker)
    context_validation=planned_examples(context_val,concepts,ranker)
    model,tokenizer,fmt=TransformerV10.load(ROOT/'evaluation/v1011-transformer-experimental.npz')
    baseline,_,_=TransformerV10.load(ROOT/'evaluation/v1011-transformer-experimental.npz')
    if fmt!='plain': raise ValueError('plain candidate required')
    tracemalloc.start(); training=fit(model,encoded_rows(tokenizer,new+replay+context_replay,model.context),
        encoded_rows(tokenizer,valid+old_val+prior_val+context_validation,model.context),epochs=args.epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(args.output,tokenizer,fmt); model,tokenizer,fmt=TransformerV10.load(args.output)
    report={'parameters':model.parameter_count,'new_authored_rows':len(new),'plain_replay_rows':len(replay),'context_replay_rows':len(context_replay),
            'split_audit':split_audit,'near_duplicate_prompt_pairs_at_0_9':len(near),'limited_identifier_screening':True,
            'training':training,'peak_traced_python_bytes':peak,'checkpoint_bytes':args.output.stat().st_size,
            'checkpoint_sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),
            'dataset_sha256':{name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in paths+prior_paths+context_paths+('data/manifests/v1013-corpus.toml',)},
            'independent_annotation_verified':False,'semantic_contamination_excluded':False,'production_authorized':False,'suites':{},
            'instruction_checks':{'v10_11':quality(baseline,tokenizer,challenge,test_rows),'v10_13':quality(model,tokenizer,challenge,test_rows)},
            'context_suite':{'v10_11':evaluate(baseline,tokenizer,context_test,concepts,ranker,True),'v10_13':evaluate(model,tokenizer,context_test,concepts,ranker,True)}}
    for name,cases in [('new_corpus',challenge),('v10',old_test),('v7',v7),('legacy',regression),('instruction',prior_test)]:
        report['suites'][name]={'v10_11':with_byte_loss(baseline,tokenizer,cases,fmt),'v10_13':with_byte_loss(model,tokenizer,cases,fmt)}
    report['candidate_improved']=all(s['v10_13']['exact_matches']>=s['v10_11']['exact_matches'] and s['v10_13']['loss_per_token']<=s['v10_11']['loss_per_token'] for s in report['suites'].values()) and report['suites']['new_corpus']['v10_13']['exact_matches']>report['suites']['new_corpus']['v10_11']['exact_matches']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
