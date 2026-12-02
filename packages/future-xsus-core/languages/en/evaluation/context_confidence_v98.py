"""Synthetic reference-candidate calibration; separate fixtures, no live use."""
import argparse
from dataclasses import asdict
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.context_reference_v93 import resolve_reference
from ..text.context_confidence_v98 import ReferenceCalibrator, annotate_reference
from ..text.understanding.semantic_v8 import terms

ROOT = Path(__file__).resolve().parents[1]


def load(path):
    return [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]


def observation(row):
    result = resolve_reference(row['query'],row['history'])
    result['candidates'] = [asdict(c) for c in result['candidates']]
    if len(result['candidates']) != 1:
        raise ValueError('benchmark expects a singleton candidate')
    return result, result['candidates'][0]['identifier'] == row['target']


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    args = parser.parse_args(argv)
    train = load(ROOT/'data/v98-reference-calibration.jsonl')
    test = load(ROOT/'evaluation/v98-reference-holdout.jsonl')
    if {terms(t) for r in train for t in (r['query'],*r['history'])} & {terms(t) for r in test for t in (r['query'],*r['history'])}:
        raise ValueError('tokenized text overlap')
    tracemalloc.start()
    started=perf_counter()
    data=[observation(r) for r in train]
    model=ReferenceCalibrator.train((result['status'],correct) for result,correct in data)
    payload=json.dumps(model.checkpoint(),sort_keys=True,separators=(',',':')).encode()
    model=ReferenceCalibrator.restore(json.loads(payload))
    training_seconds=perf_counter()-started
    baseline=[]; candidate=[]; labels=[]
    started=perf_counter()
    for row in test:
        result,correct=observation(row)
        annotation=annotate_reference(result,model)
        if annotation['confidence_estimate'] is None:
            raise ValueError('missing benchmark estimate')
        baseline.append(1.0 if result['status']=='explicit_candidate' else .5)
        candidate.append(annotation['confidence_estimate']['estimated_probability'])
        labels.append(int(correct))
    elapsed=perf_counter()-started
    brier=lambda scores:sum((p-y)**2 for p,y in zip(scores,labels))/len(labels)
    report={'training_cases':len(train),'holdout_cases':len(test),'baseline_brier':brier(baseline),
            'candidate_brier':brier(candidate),'candidate_improved':brier(candidate)<brier(baseline),
            'training_seconds':training_seconds,'evaluation_seconds':elapsed,'peak_python_bytes':tracemalloc.get_traced_memory()[1],
            'checkpoint_sha256':hashlib.sha256(payload).hexdigest(),'synthetic_format_controlled':True,
            'independent_real_world_calibration_verified':False,'production_authorized':False}
    tracemalloc.stop()
    with args.output.open('xb') as destination:
        destination.write(payload)
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
