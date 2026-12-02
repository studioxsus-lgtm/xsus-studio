"""Synthetic benchmark for historical explicit-intent retention."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.intent_v6 import classify_intent
from ..text.context_intent_v94 import track_intents


def latest(row):
    result = classify_intent(row['history'][-1])
    if result.intent in ('unknown', 'question', 'clarify') or result.requires_clarification:
        return None, None, result.requires_clarification
    return result.intent, len(row['history']), result.requires_clarification


def timeline(row):
    result = track_intents(row['history'], truncated=row.get('truncated', False))
    return result['candidate_task_intent'], result['candidate_task_revision'], result['requires_clarification']


def evaluate(cases, candidate):
    start = perf_counter()
    intent_matches = revision_matches = clarify_matches = exact = 0
    for row in cases:
        intent, revision, clarify = candidate(row)
        intent_matches += intent == row['expected']
        revision_matches += revision == row['revision']
        clarify_matches += clarify == row['clarify']
        exact += (intent, revision, clarify) == (row['expected'], row['revision'], row['clarify'])
    return {'intent_matches': intent_matches, 'revision_matches': revision_matches,
            'clarification_matches': clarify_matches, 'exact_matches': exact,
            'cases': len(cases), 'elapsed_seconds': perf_counter()-start}


def main():
    rows = [json.loads(line) for line in Path(__file__).with_name('v94-intent-holdout.jsonl').read_text(encoding='utf-8').splitlines()]
    tracemalloc.start()
    report = {'latest_only': evaluate(rows, latest), 'timeline': evaluate(rows, timeline),
              'peak_python_bytes': tracemalloc.get_traced_memory()[1], 'synthetic_format_controlled': True,
              'execution_state_verified': False, 'production_authorized': False}
    tracemalloc.stop()
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == '__main__':
    main()
