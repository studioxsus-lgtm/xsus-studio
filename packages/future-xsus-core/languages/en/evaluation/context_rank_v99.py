"""Offline comparison with frozen V9.1 and V9.5 regression fixtures."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from .context_v9 import evaluate,load,expand
from .context_rank_v95 import rows
from ..text.context_rank_v9 import ContextRanker,features
from ..text.context_rank_v95 import LexicalFirstRanker
from ..text.context_rank_v99 import TemporalTieRanker
from ..text.understanding.semantic_v8 import terms

ROOT=Path(__file__).resolve().parents[1]


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args(argv)
    train=rows(ROOT/'data/v99-context-train.jsonl')
    suites={'new':rows(ROOT/'evaluation/v99-context-holdout.jsonl'),
            'v9_1':[expand(r) for r in load(ROOT/'evaluation/v9-context-holdout.jsonl')],
            'v9_5':rows(ROOT/'evaluation/v95-context-holdout.jsonl')}
    tr={terms(t) for q,h,_ in train for t in (q,*h)}
    te={terms(t) for cases in suites.values() for q,h,_ in cases for t in (q,*h)}
    if tr&te:
        raise ValueError('tokenized text overlap')
    tracemalloc.start()
    started=perf_counter()
    model=TemporalTieRanker.train(train)
    payload=json.dumps(model.checkpoint(),sort_keys=True,separators=(',',':')).encode()
    model=TemporalTieRanker.restore(json.loads(payload))
    training_seconds=perf_counter()-started
    old=ContextRanker.restore(json.loads((ROOT/'evaluation/v9-context-experimental-checkpoint.json').read_text()))
    hybrid=LexicalFirstRanker.restore(json.loads((ROOT/'evaluation/v95-context-experimental-checkpoint.json').read_text()))
    lexical=lambda q,h:sorted(range(len(h)),key=lambda i:(features(q,h[i],i,len(h))[1],i),reverse=True)
    result={name:{'lexical':evaluate(cases,lexical),'v9_1':evaluate(cases,lambda q,h:[i for i,_ in old.rank(q,h)]),
                  'v9_5':evaluate(cases,hybrid.rank),'v9_9':evaluate(cases,model.rank)} for name,cases in suites.items()}
    report={'training_cases':len(train),'training_seconds':training_seconds,'suites':result,
            'peak_python_bytes':tracemalloc.get_traced_memory()[1],'checkpoint_sha256':hashlib.sha256(payload).hexdigest(),
            'synthetic_format_controlled':True,'production_authorized':False}
    tracemalloc.stop()
    report['candidate_improved']=(result['new']['v9_9']['top1_accuracy']>result['new']['lexical']['top1_accuracy'] and
        all(s['v9_9']['f1_at_3']>=s['lexical']['f1_at_3'] and s['v9_9']['top1_accuracy']>=s['lexical']['top1_accuracy'] for s in result.values()))
    with args.output.open('xb') as destination:
        destination.write(payload)
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
