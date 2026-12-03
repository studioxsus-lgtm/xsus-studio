"""Compare existing greedy drafts and bounded beam drafts on frozen cases."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from core.contracts.request import Conversation
from ..models.transformer_v10 import TransformerV10
from ..text.understanding.semantic_v8 import ConceptModel
from ..text.context_rank_v99 import TemporalTieRanker
from ..text.generation.response_verification_v109 import ResponseContract
from ..text.generation.verified_draft_v109 import generate_verified_draft
from ..text.generation.decoding_v1012 import select_verified_beam
from ..training.experiment_v1011 import plan,load

ROOT=Path(__file__).resolve().parents[1]


def evaluate(cases,choose,*,beam=False):
    accepted=completed=total=0; started=perf_counter()
    for conversation,contract in cases:
        result=choose(conversation,contract)
        accepted+=result['draft'] is not None
        if beam:
            completed+=result['completed_examined']; total+=result['candidate_count']
    return {'cases':len(cases),'literal_contract_drafts':accepted,'completed_beam_candidates_examined':completed if beam else None,
            'beam_candidates':total if beam else None,'elapsed_seconds':perf_counter()-started}


def main():
    model,tokenizer,fmt=TransformerV10.load(ROOT/'evaluation/v1011-transformer-experimental.npz')
    concepts=ConceptModel.train((r['concept'],r['text']) for r in load(ROOT/'data/v8-concepts.jsonl'))
    ranker=TemporalTieRanker.restore(json.loads((ROOT/'evaluation/v99-context-experimental-checkpoint.json').read_text()))
    suites={}
    for name,file in [('context','v1011-context-holdout.jsonl'),('pipeline','v1010-pipeline-holdout.jsonl')]:
        suites[name]=[(plan(row,concepts,ranker)[0],ResponseContract(required_phrases=tuple(row.get('required',row.get('required_phrases'))),
                       allowed_numbers=tuple(row['allowed_numbers']) if 'allowed_numbers' in row else None)) for row in load(ROOT/'evaluation'/file)]
    suites['instruction']=[(Conversation(row['prompt']),ResponseContract(expected_json=row['response']) if row['json'] else ResponseContract(required_phrases=tuple(row['required']))) for row in load(ROOT/'evaluation/v108-instruction-holdout.jsonl')]
    tracemalloc.start(); results={}
    for name,cases in suites.items():
        results[name]={'greedy':evaluate(cases,lambda c,s:generate_verified_draft(model,tokenizer,c,s,prompt_format=fmt)),
                       'beam':evaluate(cases,lambda c,s:select_verified_beam(model,tokenizer,c,s,prompt_format=fmt),beam=True)}
    report={'suites':results,'peak_traced_python_bytes':tracemalloc.get_traced_memory()[1],
            'beam_width':4,'length_normalization_alpha':.6,'new_training':False,'production_authorized':False}
    tracemalloc.stop(); print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
