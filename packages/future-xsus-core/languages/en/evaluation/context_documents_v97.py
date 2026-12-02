"""Synthetic benchmark for literal cross-document assertions and conflicts."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.context_documents_v97 import DocumentSnapshot, map_documents


def evaluate(cases, *, first_only=False):
    tp = fp = fn = exact = clarify = 0
    started = perf_counter()
    for row in cases:
        docs = [DocumentSnapshot('owner','project',f'doc-{i}',1,text) for i,text in enumerate(row['documents'])]
        result = map_documents(docs[:1] if first_only else docs)
        actual = {(r['kind'],r['identifier'],r['status']) for r in result['records']}
        expected = set(map(tuple,row['expected']))
        tp += len(actual & expected)
        fp += len(actual - expected)
        fn += len(expected - actual)
        exact += actual == expected
        clarify += result['requires_clarification'] == row['clarify']
    p = tp/(tp+fp) if tp+fp else 0
    r = tp/(tp+fn) if tp+fn else 0
    return {'precision':p,'recall':r,'f1':2*p*r/(p+r) if p+r else 0,
            'exact_matches':exact,'clarification_matches':clarify,'cases':len(cases),
            'elapsed_seconds':perf_counter()-started}


def main():
    cases = [json.loads(line) for line in Path(__file__).with_name('v97-documents-holdout.jsonl').read_text(encoding='utf-8').splitlines()]
    tracemalloc.start()
    report = {'first_document_only':evaluate(cases,first_only=True),'all_documents':evaluate(cases),
              'peak_python_bytes':tracemalloc.get_traced_memory()[1],'synthetic_format_controlled':True,
              'semantic_equivalence_verified':False,'production_authorized':False}
    tracemalloc.stop()
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__ == '__main__':
    main()
