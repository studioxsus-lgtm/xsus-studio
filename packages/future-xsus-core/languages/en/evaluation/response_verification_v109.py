"""Evaluate literal contract checks and the actual frozen V10.8 outputs."""
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from ..text.generation.response_verification_v109 import ResponseContract,verify_response

ROOT=Path(__file__).resolve().parents[1]


def load(path):
    return [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]


def contract(row):
    return ResponseContract(required_phrases=tuple(row.get('required_phrases',())),forbidden_phrases=tuple(row.get('forbidden_phrases',())),
                            allowed_numbers=tuple(row['allowed_numbers']) if 'allowed_numbers' in row else None,expected_json=row.get('expected_json'))


def evaluate(cases,check):
    tp=fp=fn=tn=0; started=perf_counter()
    for row in cases:
        actual=check(row); expected=row['expected_pass']
        tp+=actual and expected; fp+=actual and not expected; fn+=not actual and expected; tn+=not actual and not expected
    precision=tp/(tp+fp) if tp+fp else 0; recall=tp/(tp+fn) if tp+fn else 0
    return {'accuracy':(tp+tn)/len(cases),'precision':precision,'recall':recall,'f1':2*precision*recall/(precision+recall) if precision+recall else 0,
            'false_accepts':fp,'false_rejects':fn,'cases':len(cases),'elapsed_seconds':perf_counter()-started}


def main():
    rows=load(ROOT/'evaluation/v109-verification-holdout.jsonl')
    challenge=load(ROOT/'evaluation/v108-instruction-holdout.jsonl')
    actual=json.loads((ROOT/'evaluation/v108-transformer-experimental-report.json').read_text())['instruction_checks']['v10_8']['details']
    if len(actual)!=len(challenge): raise ValueError('incomplete measured generation report')
    tracemalloc.start()
    generated=[]
    for row,result in zip(challenge,actual,strict=True):
        spec=ResponseContract(expected_json=row['response']) if row['json'] else ResponseContract(required_phrases=tuple(row['required']))
        generated.append(verify_response(result['output'],spec)['status'])
    report={'nonempty_baseline':evaluate(rows,lambda row:bool(row['output'].strip())),
            'verification':evaluate(rows,lambda row:verify_response(row['output'],contract(row))['status']=='literal_contract_satisfied'),
            'v10_8_frozen_generated_cases':len(generated),'v10_8_contract_satisfied':generated.count('literal_contract_satisfied'),
            'v10_8_rejected':generated.count('rejected'),'peak_traced_python_bytes':tracemalloc.get_traced_memory()[1],
            'synthetic_format_controlled':True,'factual_truth_verified':False,'production_authorized':False}
    tracemalloc.stop()
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
