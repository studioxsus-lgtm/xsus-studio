"""Measure candidate sets and clarification on format-controlled synthetic cases."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.context_reference_v93 import resolve_reference
from ..text.context_state_v92 import extract_state


def evaluate(cases, candidate):
    tp = fp = fn = exact = clarify = 0
    started = perf_counter()
    for row in cases:
        expected = set(row['expected'])
        actual, asks = candidate(row)
        tp += len(expected & actual)
        fp += len(actual - expected)
        fn += len(expected - actual)
        exact += actual == expected
        clarify += asks == row['clarify']
    p = tp/(tp+fp) if tp+fp else 0
    r = tp/(tp+fn) if tp+fn else 0
    return {'precision': p, 'recall': r, 'f1': 2*p*r/(p+r) if p+r else 0,
            'exact_candidate_sets': exact, 'clarification_matches': clarify,
            'cases': len(cases), 'elapsed_seconds': perf_counter()-started}


def recency(row):
    entries, _ = extract_state(row['history'])
    entities = [entry for entry in entries if entry.kind == 'entity']
    if not entities:
        return set(), True
    latest = max(entities, key=lambda e: max(r for a in e.assertions for r in a.revisions))
    return {latest.identifier}, False


def reference(row):
    result = resolve_reference(row['query'], row['history'], truncated=row.get('truncated', False))
    return {c.identifier for c in result['candidates']}, result['requires_clarification']


def main():
    rows = [json.loads(line) for line in Path(__file__).with_name('v93-reference-holdout.jsonl').read_text(encoding='utf-8').splitlines()]
    tracemalloc.start()
    report = {'recency_only': evaluate(rows, recency), 'candidate': evaluate(rows, reference),
              'peak_python_bytes': tracemalloc.get_traced_memory()[1], 'synthetic_format_controlled': True,
              'identity_verified': False, 'production_authorized': False}
    tracemalloc.stop()
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == '__main__':
    main()
