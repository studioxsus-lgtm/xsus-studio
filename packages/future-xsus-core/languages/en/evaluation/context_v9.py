"""Reproducible, offline ranking benchmark on authored length-controlled fixtures."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.context_rank_v9 import ContextRanker, features
from ..text.understanding.semantic_v8 import terms

ROOT = Path(__file__).resolve().parents[1]


def load(path):
    return [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]


def expand(row):
    history = [f'{row["distractors"][i % len(row["distractors"])]} Note {i+1}.' for i in range(row['length'])]
    for index, text in row['evidence']:
        history[index] = text
    return row['query'], tuple(history), {i for i, _ in row['evidence']}


def evaluate(cases, rank):
    tp = fp = fn = hit = 0
    started = perf_counter()
    for query, history, relevant in cases:
        ranking = rank(query, history)
        chosen = set(ranking[:3])
        tp += len(chosen & relevant)
        fp += len(chosen - relevant)
        fn += len(relevant - chosen)
        hit += bool(ranking and ranking[0] in relevant)
    elapsed = perf_counter() - started
    p, r = tp/(tp+fp), tp/(tp+fn)
    return {'precision_at_3': p, 'recall_at_3': r, 'f1_at_3': 2*p*r/(p+r) if p+r else 0,
            'top1_accuracy': hit/len(cases), 'elapsed_seconds': elapsed, 'cases': len(cases)}


def run(training, cases):
    train_texts = {terms(text) for q, history, _ in training for text in (q, *history)}
    test_texts = {terms(text) for q, history, _ in cases for text in (q, *history)}
    if train_texts & test_texts:
        raise ValueError('text overlap between training and holdout')
    tracemalloc.start()
    started = perf_counter()
    model = ContextRanker.train(training)
    training_seconds = perf_counter() - started
    model = ContextRanker.restore(json.loads(json.dumps(model.checkpoint())))
    recency = lambda q, h: list(reversed(range(len(h))))
    lexical = lambda q, h: sorted(range(len(h)), key=lambda i: (features(q,h[i],i,len(h))[1], i), reverse=True)
    learned = lambda q, h: [i for i, _ in model.rank(q,h)]
    report = {'training_cases': len(training), 'holdout_cases': len(cases), 'training_seconds': training_seconds,
              'recency': evaluate(cases, recency), 'lexical': evaluate(cases, lexical), 'candidate': evaluate(cases, learned),
              'by_length': {str(n): evaluate([c for c in cases if len(c[1]) == n], learned) for n in (10,25,50,100)},
              'peak_python_bytes': tracemalloc.get_traced_memory()[1], 'authored_synthetic_fixtures': True,
              'independent_annotation_verified': False, 'confidence_calibrated': False, 'production_authorized': False}
    tracemalloc.stop()
    report['candidate_improved'] = (report['candidate']['f1_at_3'] > report['lexical']['f1_at_3']
                                    and report['candidate']['top1_accuracy'] >= report['lexical']['top1_accuracy'])
    return model, report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args(argv)
    training = [(r['query'], r['history'], r['relevant']) for r in load(ROOT/'data/v9-context-train.jsonl')]
    cases = [expand(r) for r in load(ROOT/'evaluation/v9-context-holdout.jsonl')]
    model, report = run(training, cases)
    payload = json.dumps(model.checkpoint(), sort_keys=True, separators=(',', ':')).encode()
    with args.output.open('xb') as destination:
        destination.write(payload)
    report['checkpoint_sha256'] = hashlib.sha256(payload).hexdigest()
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == '__main__':
    main()
