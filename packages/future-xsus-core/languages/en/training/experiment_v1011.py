"""Offline evidence-conditioned fine-tuning using the V10.10 prompt planner."""
import argparse
import hashlib
import json
from pathlib import Path
from random import Random
from time import perf_counter
import tracemalloc

from ..data.preparation.corpus import Example,load_corpus
from ..models.transformer_v10 import TransformerV10
from ..text.generation.unified_pipeline_v1010 import Ablation,plan_prompt
from ..text.understanding.semantic_v8 import ConceptModel
from ..text.context_rank_v99 import TemporalTieRanker
from ..text.generation.response_verification_v109 import ResponseContract
from ..text.generation.verified_draft_v109 import generate_verified_draft
from ..text.generation.conversation_format import prompt_tokens
from .experiment_v7 import audit,normalized
from .experiment_v102 import prepare_split,encoded_rows,with_byte_loss
from .experiment_v104 import fit

ROOT=Path(__file__).resolve().parents[1]


def load(path):
    return [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]


def plan(row,concepts,ranker,enabled=True):
    return plan_prompt(row['query'],row['history'],concept_model=concepts,ranker=ranker,targets=tuple(row.get('targets',())),
                       ablation=Ablation(enabled,enabled,enabled))


def planned_examples(rows,concepts,ranker):
    examples=[]
    for row in rows:
        conversation,metadata=plan(row,concepts,ranker)
        # Author declares the first historical turn as the evidence source.
        if metadata['context_revision']!=1:
            raise ValueError('failed supervised evidence selection')
        examples.append(Example(conversation,row['response']))
    return tuple(examples)


def evaluate(model,tokenizer,rows,concepts,ranker,enabled):
    started=perf_counter(); accepted=exact=selected=total_targets=0; total_loss=0.
    for row in rows:
        conversation,metadata=plan(row,concepts,ranker,enabled)
        if len(prompt_tokens(tokenizer,conversation))>model.context: raise ValueError('planned prompt exceeds context')
        selected+=metadata['context_revision'] is not None
        if 'response' in row:
            x,y,m=encoded_rows(tokenizer,(Example(conversation,row['response']),),model.context)[0]
            loss,_=model.loss_and_gradients(x,y,m,gradients=False)
            total_loss+=loss*sum(m); total_targets+=sum(m)
        contract=ResponseContract(required_phrases=tuple(row.get('required',row.get('required_phrases',()))),
                                  allowed_numbers=tuple(row['allowed_numbers']) if 'allowed_numbers' in row else None)
        result=generate_verified_draft(model,tokenizer,conversation,contract,prompt_format='plain')
        accepted+=result['draft'] is not None
        if 'response' in row and result['draft'] is not None: exact+=normalized(result['draft'])==normalized(row['response'])
    return {'cases':len(rows),'literal_contract_drafts':accepted,'exact_matches':exact if total_targets else None,
            'loss_per_token':total_loss/total_targets if total_targets else None,'retrieved_context':selected,'elapsed_seconds':perf_counter()-started}


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--epochs',type=int,default=10)
    args=parser.parse_args(argv)
    if not 1<=args.epochs<=30 or args.output.exists() or args.output.resolve().is_relative_to(ROOT/'models'):
        parser.error('new experimental output outside registry and bounded epochs required')
    paths=('data/v1011-context-instructions.jsonl','evaluation/v1011-context-validation.jsonl','evaluation/v1011-context-holdout.jsonl','evaluation/v1010-pipeline-holdout.jsonl')
    train,val,test,legacy_context=(load(ROOT/name) for name in paths)
    text=lambda rows:{normalized(t) for r in rows for t in (r['query'],*r['history'],*([r['response']] if 'response' in r else []))}
    # Repeated query/answer inside one row is legitimate; split-level overlap is not.
    if text(train)&text(val+test+legacy_context) or text(val)&text(test+legacy_context):
        raise ValueError('context split overlap')
    legacy,added,v7,regression,old_test=(load_corpus(ROOT/name) for name in ('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl','evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl'))
    old_train,old_val,_,_=prepare_split(legacy+added,v7+regression+old_test)
    prior_instructions=load_corpus(ROOT/'data/v108-instructions.jsonl')
    prior_val=load_corpus(ROOT/'evaluation/v108-instruction-validation.jsonl')
    prior_test=load_corpus(ROOT/'evaluation/v108-instruction-holdout.jsonl')
    prior_text={normalized(t) for row in old_train+old_val+prior_instructions+prior_val+prior_test+v7+regression+old_test for t in (row.conversation.text,row.response)}
    if text(train+val+test)&prior_text: raise ValueError('overlap with known prior data')
    concepts=ConceptModel.train((r['concept'],r['text']) for r in load(ROOT/'data/v8-concepts.jsonl'))
    ranker=TemporalTieRanker.restore(json.loads((ROOT/'evaluation/v99-context-experimental-checkpoint.json').read_text()))
    new=planned_examples(train,concepts,ranker); valid=planned_examples(val,concepts,ranker)
    replay=tuple(Random(23).sample(list(old_train+prior_instructions),32))
    model,tokenizer,fmt=TransformerV10.load(ROOT/'evaluation/v108-transformer-experimental.npz')
    baseline,_,_=TransformerV10.load(ROOT/'evaluation/v108-transformer-experimental.npz')
    if fmt!='plain': raise ValueError('plain candidate required')
    if any(len(prompt_tokens(tokenizer,row.conversation))>model.context for row in new+valid): raise ValueError('planned prompt exceeds context')
    tracemalloc.start(); training=fit(model,encoded_rows(tokenizer,new+replay,model.context),encoded_rows(tokenizer,valid+old_val+prior_val,model.context),epochs=args.epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(args.output,tokenizer,fmt)
    model,tokenizer,fmt=TransformerV10.load(args.output)
    report={'parameters':model.parameter_count,'context_instruction_rows':len(train),'replay_rows':len(replay),'context_validation_rows':len(val),
            'training':training,'peak_traced_python_bytes':peak,'checkpoint_bytes':args.output.stat().st_size,'checkpoint_sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),
            'dataset_sha256':{name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in paths+('data/manifests/v1011-context.toml',)},
            'independent_annotation_verified':False,'semantic_contamination_excluded':False,'production_authorized':False,'context_suites':{},'plain_suites':{}}
    for name,cases in [('new',test),('v1010',legacy_context)]:
        report['context_suites'][name]={label:evaluate(m,tokenizer,cases,concepts,ranker,hints) for label,m,hints in [('v10_8_plain',baseline,False),('v10_8_evidence',baseline,True),('v10_11_plain',model,False),('v10_11_evidence',model,True)]}
    for name,cases in [('new',old_test),('v7',v7),('legacy',regression),('instruction',prior_test)]:
        report['plain_suites'][name]={'v10_8':with_byte_loss(baseline,tokenizer,cases,fmt),'v10_11':with_byte_loss(model,tokenizer,cases,fmt)}
    report['candidate_improved']=report['context_suites']['new']['v10_11_evidence']['literal_contract_drafts']>report['context_suites']['new']['v10_8_evidence']['literal_contract_drafts'] and all(s['v10_11']['exact_matches']>=s['v10_8']['exact_matches'] and s['v10_11']['loss_per_token']<=s['v10_8']['loss_per_token'] for s in report['plain_suites'].values())
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
