"""Offline reproducible benchmark; concept similarity is not entailment."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.understanding.semantic_v8 import ConceptModel, terms

ROOT = Path(__file__).resolve().parents[1]


def load(path):
    rows = [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]
    return tuple((row['concept'], row['text']) for row in rows)


def jaccard(first, second):
    left, right = set(terms(first)), set(terms(second))
    return len(left & right) / len(left | right) if left or right else 0


def scores(expected, predicted, labels):
    per_class = {}
    for label in labels:
        tp = sum(a == b == label for a, b in zip(expected, predicted))
        fp = sum(b == label and a != label for a, b in zip(expected, predicted))
        fn = sum(a == label and b != label for a, b in zip(expected, predicted))
        p, r = tp/(tp+fp) if tp+fp else 0, tp/(tp+fn) if tp+fn else 0
        per_class[label] = {'precision': p, 'recall': r, 'f1': 2*p*r/(p+r) if p+r else 0}
    return {'accuracy': sum(a == b for a, b in zip(expected, predicted))/len(expected),
            'macro_precision': sum(s['precision'] for s in per_class.values())/len(labels),
            'macro_recall': sum(s['recall'] for s in per_class.values())/len(labels),
            'macro_f1': sum(s['f1'] for s in per_class.values())/len(labels),
            'coverage': sum(b is not None for b in predicted)/len(expected)}


def run(training, holdout):
    # Exact token sequences and unordered token bags must be disjoint.
    if {frozenset(terms(t)) for _, t in training} & {frozenset(terms(t)) for _, t in holdout}:
        raise ValueError('training and holdout overlap')
    if len({terms(t) for _, t in holdout}) != len(holdout) or not holdout:
        raise ValueError('invalid holdout')
    tracemalloc.start()
    start = perf_counter()
    model = ConceptModel.train(training)
    training_seconds = perf_counter() - start
    model = ConceptModel.restore(json.loads(json.dumps(model.checkpoint())))
    expected = [label for label, _ in holdout]
    baseline = []
    start = perf_counter()
    for _, text in holdout:
        ranked = sorted(((jaccard(text, other), label) for label, other in training), reverse=True)
        best = {label for score, label in ranked if score == ranked[0][0]}
        baseline.append(next(iter(best)) if ranked[0][0] > 0 and len(best) == 1 else None)
    baseline_seconds = perf_counter() - start
    start = perf_counter()
    results = [model.classify(text) for _, text in holdout]
    candidate_seconds = perf_counter() - start
    candidate = [r['concept'] for r in results]
    # Pair labels indicate category membership only, not sentence equivalence.
    pair_expected, pair_candidate, pair_baseline = [], [], []
    for i, (label, text) in enumerate(holdout):
        for other_label, other in holdout[i+1:]:
            pair_expected.append('same' if label == other_label else 'different')
            sim = model.similarity(text, other)
            pair_candidate.append(None if sim is None else 'same' if sim >= .8 else 'different')
            pair_baseline.append('same' if jaccard(text, other) >= .2 else 'different')
    peak = tracemalloc.get_traced_memory()[1]
    tracemalloc.stop()
    report = {'training_cases': len(training), 'holdout_cases': len(holdout),
              'baseline': scores(expected, baseline, model.labels),
              'candidate': scores(expected, candidate, model.labels),
              'pair_count': len(pair_expected),
              'baseline_concept_pair': scores(pair_expected, pair_baseline, ('same', 'different')),
              'candidate_concept_pair': scores(pair_expected, pair_candidate, ('same', 'different')),
              'training_seconds': training_seconds, 'baseline_seconds': baseline_seconds,
              'candidate_seconds': candidate_seconds, 'peak_python_bytes': peak,
              'exact_bag_overlap': False, 'semantic_leakage_excluded': False,
              'calibration_verified': False, 'production_authorized': False}
    return model, report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args(argv)
    model, report = run(load(ROOT/'data/v8-concepts.jsonl'), load(ROOT/'evaluation/v8-concepts-holdout.jsonl'))
    payload = json.dumps(model.checkpoint(), sort_keys=True, separators=(',', ':')).encode()
    with args.output.open('xb') as destination:
        destination.write(payload)
    report['checkpoint_sha256'] = hashlib.sha256(payload).hexdigest()
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == '__main__':
    main()
