"""Synthetic chronology retention benchmark for explicitly dated assertions."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.context_temporal_v96 import temporal_state


def evaluate(cases, *, last_eight=False):
    tp = fp = fn = exact = clarify = 0
    started = perf_counter()
    for row in cases:
        history = [f'General note {i+1}.' for i in range(row['length'])]
        for index, text in row['declarations']:
            history[index] = text
        if last_eight:
            history = history[-8:]
        result = temporal_state(history, as_of=row['as_of'], truncated=last_eight and row['length'] > 8)
        actual = [(e.kind,e.identifier,e.asserted_date,e.relative_to_reference) for e in result['chronology']]
        expected = list(map(tuple,row['expected']))
        tp += len(set(actual)&set(expected))
        fp += len(set(actual)-set(expected))
        fn += len(set(expected)-set(actual))
        exact += actual == expected
        clarify += result['requires_clarification'] == row['clarify']
    p = tp/(tp+fp) if tp+fp else 0
    r = tp/(tp+fn) if tp+fn else 0
    return {'precision':p,'recall':r,'f1':2*p*r/(p+r) if p+r else 0,
            'exact_chronologies':exact,'clarification_matches':clarify,'cases':len(cases),
            'elapsed_seconds':perf_counter()-started}


def main():
    cases = [json.loads(line) for line in Path(__file__).with_name('v96-temporal-holdout.jsonl').read_text(encoding='utf-8').splitlines()]
    tracemalloc.start()
    report = {'last_eight':evaluate(cases,last_eight=True),'full_retained_history':evaluate(cases),
              'peak_python_bytes':tracemalloc.get_traced_memory()[1],'synthetic_format_controlled':True,
              'event_occurrence_verified':False,'production_authorized':False}
    tracemalloc.stop()
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__ == '__main__':
    main()
