"""Offline learned tie-break comparison; separate authored fixtures."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from .context_v9 import evaluate, load, expand
from ..text.context_rank_v9 import ContextRanker, features
from ..text.context_rank_v95 import LexicalFirstRanker
from ..text.understanding.semantic_v8 import terms

ROOT = Path(__file__).resolve().parents[1]


def rows(path):
    return [(r['query'], r['history'], set(r['relevant'])) for r in load(path)]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args(argv)
    training = rows(ROOT/'data/v95-context-train.jsonl')
    holdout = rows(ROOT/'evaluation/v95-context-holdout.jsonl')
    legacy = [expand(row) for row in load(ROOT/'evaluation/v9-context-holdout.jsonl')]
    tr = {terms(text) for q,h,_ in training for text in (q,*h)}
    te = {terms(text) for q,h,_ in holdout + legacy for text in (q,*h)}
    if tr & te:
        raise ValueError('tokenized text overlap')
    tracemalloc.start()
    started = perf_counter()
    model = LexicalFirstRanker.train(training)
    training_seconds = perf_counter()-started
    payload = json.dumps(model.checkpoint(), sort_keys=True, separators=(',', ':')).encode()
    model = LexicalFirstRanker.restore(json.loads(payload))
    previous = ContextRanker.restore(json.loads((ROOT/'evaluation/v9-context-experimental-checkpoint.json').read_text()))
    lexical = lambda q,h: sorted(range(len(h)), key=lambda i:(features(q,h[i],i,len(h))[1],i), reverse=True)
    old = lambda q,h: [i for i,_ in previous.rank(q,h)]
    report = {'training_cases':len(training), 'training_seconds':training_seconds,
              'holdout':{'lexical':evaluate(holdout,lexical), 'v9_1':evaluate(holdout,old), 'v9_5':evaluate(holdout,model.rank)},
              'legacy':{'lexical':evaluate(legacy,lexical), 'v9_1':evaluate(legacy,old), 'v9_5':evaluate(legacy,model.rank)},
              'peak_python_bytes':tracemalloc.get_traced_memory()[1], 'checkpoint_sha256':hashlib.sha256(payload).hexdigest(),
              'synthetic_format_controlled':True, 'production_authorized':False}
    tracemalloc.stop()
    report['candidate_improved'] = (report['holdout']['v9_5']['top1_accuracy'] > report['holdout']['lexical']['top1_accuracy']
                                    and report['holdout']['v9_5']['f1_at_3'] >= report['holdout']['lexical']['f1_at_3']
                                    and report['legacy']['v9_5']['top1_accuracy'] >= report['legacy']['lexical']['top1_accuracy']
                                    and report['legacy']['v9_5']['f1_at_3'] >= report['legacy']['lexical']['f1_at_3'])
    with args.output.open('xb') as destination:
        destination.write(payload)
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__ == '__main__':
    main()
