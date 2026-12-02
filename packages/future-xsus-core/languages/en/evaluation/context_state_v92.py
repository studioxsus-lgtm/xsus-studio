"""Synthetic, length-controlled evaluation of explicit state retention."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.context_state_v92 import extract_state, compress_state


def evaluate(cases, *, last_eight=False):
    tp = fp = fn = conflicts = expected_conflicts = predicted_conflicts = 0
    start = perf_counter()
    for case in cases:
        history = [f'General conversation note {i+1}.' for i in range(case['length'])]
        for index, text in case['declarations']:
            history[index] = text
        if last_eight:
            history = history[-8:]
        entries, _ = extract_state(history)
        entries, _ = compress_state(entries)
        expected = set(map(tuple, case['expected']))
        actual = {(entry.kind, entry.identifier, assertion.value) for entry in entries for assertion in entry.assertions}
        tp += len(expected & actual)
        fp += len(actual - expected)
        fn += len(expected - actual)
        truth = set(map(tuple, case['conflicts']))
        found = {(entry.kind, entry.identifier) for entry in entries if entry.status == 'conflicting_assertions'}
        expected_conflicts += len(truth)
        predicted_conflicts += len(found)
        conflicts += len(truth & found)
    p = tp/(tp+fp) if tp+fp else 0
    r = tp/(tp+fn) if tp+fn else 0
    return {'precision': p, 'recall': r, 'f1': 2*p*r/(p+r) if p+r else 0,
            'correct_values': tp, 'expected_values': tp+fn, 'conflicts_detected': conflicts,
            'predicted_conflicts': predicted_conflicts, 'expected_conflicts': expected_conflicts,
            'elapsed_seconds': perf_counter()-start}


def main():
    cases = [json.loads(line) for line in Path(__file__).with_name('v92-state-holdout.jsonl').read_text(encoding='utf-8').splitlines()]
    tracemalloc.start()
    report = {'last_eight': evaluate(cases, last_eight=True), 'full_retained_history': evaluate(cases),
              'cases': len(cases), 'synthetic_explicit_declarations': True, 'production_authorized': False,
              'peak_python_bytes': tracemalloc.get_traced_memory()[1]}
    tracemalloc.stop()
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == '__main__':
    main()
