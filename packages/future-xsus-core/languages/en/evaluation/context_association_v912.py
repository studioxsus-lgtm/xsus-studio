"""Offline association candidate comparison against V9.11 and frozen fixtures."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from .context_evidence_v911 import evaluate
from ..text.context_rank_v99 import TemporalTieRanker
from ..text.context_evidence_v911 import select_context
from ..text.context_association_v912 import AssociationModel,select_associated_context
from ..text.understanding.semantic_v8 import terms

ROOT=Path(__file__).resolve().parents[1]


def load(path):
    return [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args(argv)
    train=load(ROOT/'data/v912-association-train.jsonl')
    suites={'new':load(ROOT/'evaluation/v912-association-holdout.jsonl'),
            'v9_11':load(ROOT/'evaluation/v911-selective-holdout.jsonl')}
    if {terms(r[k]) for r in train for k in ('left','right')} & {terms(t) for rows in suites.values() for r in rows for t in (r['query'],*r['history'])}:
        raise ValueError('tokenized text overlap')
    tracemalloc.start()
    started=perf_counter()
    model=AssociationModel.train((r['left'],r['right'],r['positive']) for r in train)
    payload=json.dumps(model.checkpoint(),sort_keys=True,separators=(',',':')).encode()
    model=AssociationModel.restore(json.loads(payload))
    training_seconds=perf_counter()-started
    ranker=TemporalTieRanker.restore(json.loads((ROOT/'evaluation/v99-context-experimental-checkpoint.json').read_text()))
    baseline=lambda q,h:select_context(q,h,ranker)['candidate_index']
    candidate=lambda q,h:select_associated_context(q,h,ranker,model)['candidate_index']
    result={name:{'baseline':evaluate(rows,baseline),'candidate':evaluate(rows,candidate)} for name,rows in suites.items()}
    report={'training_cases':len(train),'learned_links':len(model.links),'training_seconds':training_seconds,'suites':result,
            'peak_python_bytes':tracemalloc.get_traced_memory()[1],'checkpoint_sha256':hashlib.sha256(payload).hexdigest(),
            'synthetic_format_controlled':True,'production_authorized':False}
    tracemalloc.stop()
    report['candidate_improved']=result['new']['candidate']['accuracy']>result['new']['baseline']['accuracy'] and all(s['candidate']['accuracy']>=s['baseline']['accuracy'] and s['candidate']['wrong_answers']<=s['baseline']['wrong_answers'] for s in result.values())
    with args.output.open('xb') as destination:
        destination.write(payload)
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
