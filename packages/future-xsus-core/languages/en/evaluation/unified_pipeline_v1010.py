"""Run actual neural draft ablations on new synthetic scoped conversations."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from core.conversation.context_v9 import ContextReaderV9
from core.sessions.session_store import InMemorySessionStore
from ..models.transformer_v10 import TransformerV10
from ..text.context_rank_v9 import ContextRanker
from ..text.context_rank_v99 import TemporalTieRanker
from ..text.understanding.semantic_v8 import ConceptModel
from ..text.generation.unified_pipeline_v1010 import Ablation
from ..text.generation.response_verification_v109 import ResponseContract

ROOT=Path(__file__).resolve().parents[1]


def load(path):
    return [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]


def main():
    rows=load(ROOT/'evaluation/v1010-pipeline-holdout.jsonl')
    concepts=ConceptModel.train((r['concept'],r['text']) for r in load(ROOT/'data/v8-concepts.jsonl'))
    ranker=TemporalTieRanker.restore(json.loads((ROOT/'evaluation/v99-context-experimental-checkpoint.json').read_text()))
    model,tokenizer,format_name=TransformerV10.load(ROOT/'evaluation/v108-transformer-experimental.npz')
    if format_name!='plain': raise ValueError('plain candidate required')
    store=InMemorySessionStore(max_exchanges=100,max_history_chars=100000)
    ids=[]
    for row in rows:
        session=store.create('owner').session_id; ids.append(session)
        for revision,text in enumerate(row['history']):
            store.append_exchange('owner',session,expected_revision=revision,user_text=text,assistant_text='Acknowledged.')
    reader=ContextReaderV9(store,lambda o,p,s:o=='owner' and p=='project' and s in ids,ContextRanker((1,1,0,0,0)))
    variants={'neural_only':Ablation(False,False,False),'all_hints':Ablation(),
              'without_v7':Ablation(False,True,True),'without_v8':Ablation(True,False,True),'without_v9':Ablation(True,True,False)}
    tracemalloc.start(); results={}
    for name,flags in variants.items():
        started=perf_counter(); details=[]
        for row,session in zip(rows,ids,strict=True):
            response=reader.unified_draft(owner_id='owner',project_id='project',session_id=session,query=row['query'],model=model,
                tokenizer=tokenizer,concept_model=concepts,ranker=ranker,targets=tuple(row['targets']),ablation=flags,
                response_contract=ResponseContract(required_phrases=tuple(row['required_phrases']),allowed_numbers=tuple(row['allowed_numbers'])))
            details.append({'accepted':response['draft'] is not None,'analysis':response['analysis'],'prompt_tokens':response['prompt_tokens'],
                            'generated_tokens':response['generated_tokens'],'verification_status':response['verification']['status']})
        results[name]={'cases':len(details),'accepted_drafts':sum(r['accepted'] for r in details),'prompt_tokens':sum(r['prompt_tokens'] for r in details),
                       'generated_tokens':sum(r['generated_tokens'] for r in details),'context_candidates':sum(r['analysis']['context_revision'] is not None for r in details),
                       'elapsed_seconds':perf_counter()-started,'details':details}
    report={'variants':results,'peak_traced_python_bytes':tracemalloc.get_traced_memory()[1],
            'synthetic_format_controlled':True,'independent_quality_verified':False,'production_authorized':False}
    tracemalloc.stop(); print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
