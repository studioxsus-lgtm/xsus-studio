"""New synthetic selective retrieval challenge; no checkpoint tuning."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.context_rank_v99 import TemporalTieRanker
from ..text.context_evidence_v911 import select_context
from ..text.understanding.semantic_v8 import terms

ROOT=Path(__file__).resolve().parents[1]


def evaluate(cases,choose):
    correct=answered=wrong_answers=correct_abstentions=0
    started=perf_counter()
    for row in cases:
        predicted=choose(row['query'],row['history'])
        correct+=predicted==row['target']
        answered+=predicted is not None
        wrong_answers+=predicted is not None and predicted!=row['target']
        correct_abstentions+=predicted is None and row['target'] is None
    return {'accuracy':correct/len(cases),'coverage':answered/len(cases),'wrong_answers':wrong_answers,
            'selective_risk':wrong_answers/answered if answered else None,'correct_abstentions':correct_abstentions,
            'cases':len(cases),'elapsed_seconds':perf_counter()-started}


def main():
    cases=[json.loads(line) for line in (ROOT/'evaluation/v911-selective-holdout.jsonl').read_text(encoding='utf-8').splitlines()]
    training=[json.loads(line) for path in (ROOT/'data').glob('v9*.jsonl') for line in path.read_text(encoding='utf-8').splitlines()]
    def training_texts(row):
        if 'query' in row and 'history' in row:
            return (row['query'],*row['history'])
        if 'left' in row and 'right' in row:
            return (row['left'],row['right'])
        raise ValueError('unsupported training row schema')
    if {terms(t) for r in training for t in training_texts(r)} & {terms(t) for r in cases for t in (r['query'],*r['history'])}:
        raise ValueError('tokenized text overlap with previous V9 training data')
    ranker=TemporalTieRanker.restore(json.loads((ROOT/'evaluation/v99-context-experimental-checkpoint.json').read_text()))
    def forced(query,history):
        ranked=ranker.rank(query,history)
        return ranked[0] if ranked else None
    tracemalloc.start()
    report={'forced_top1':evaluate(cases,forced),'selective':evaluate(cases,lambda q,h:select_context(q,h,ranker)['candidate_index']),
            'peak_python_bytes':tracemalloc.get_traced_memory()[1],'synthetic_format_controlled':True,
            'independent_generalization_verified':False,'production_authorized':False}
    tracemalloc.stop()
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
