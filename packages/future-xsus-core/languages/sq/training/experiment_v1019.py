"""Albanian instruction rehearsal, V10.19; SQ-only learned state."""
import argparse
import hashlib
import json
from pathlib import Path
from random import Random
import tracemalloc

from languages.neural_rehearsal_v1019 import load_new,fit_rehearsal
from languages.en.training.experiment_v104 import pretraining_rows
from languages.en.text.generation.response_verification_v109 import strict_json,exact_json
from .experiment_v1017 import ROOT,datasets as prior_datasets,encode,evaluate,norm
from .experiment_v1018 import licensed_data
from ..models.checkpoint_v1017 import load,save


def datasets():
    splits=prior_datasets(); old_train,old_val,old_test=splits; cv_train,cv_val=licensed_data(splits)
    new,new_val,new_test=load_new(ROOT,'sq'); train=old_train+new; val=old_val+new_val
    keys=set(); targets=set(); ids=set()
    for row in train+val+old_test+new_test:
        key=(norm(row['prompt']),tuple((t['role'],norm(t['text'])) for t in row.get('history',[])))
        if key in keys or norm(row['response']) in targets or row['id'] in ids: raise ValueError('instruction overlap')
        keys.add(key); targets.add(norm(row['response'])); ids.add(row['id'])
    excluded={norm(t) for r in val+old_test+new_test for t in (r['prompt'],r['response'])}
    if set(map(norm,cv_train))&excluded: raise ValueError('prose leakage')
    return Random(19).sample(cv_train,32),Random(20).sample(cv_val,24),train,val,{'legacy':old_test,'v1019':new_test}


def structured_check(result,rows):
    expected={r['id']:json.loads(r['response']) for r in rows if r['category']=='structured'}
    valid=correct=0
    for item in result['details']:
        if item['id'] not in expected: continue
        try: value=strict_json(item['output'])
        except (ValueError,TypeError): continue
        valid+=1; target=expected[item['id']]
        correct+=exact_json(value,target)
    return {'cases':len(expected),'valid_json':valid,'exact_structure':correct}


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--output',type=Path,required=True); p.add_argument('--epochs',type=int,default=6); a=p.parse_args(argv)
    if not 1<=a.epochs<=10 or a.output.exists() or a.output.resolve().is_relative_to(ROOT/'models'): p.error('new experimental output outside registry required')
    prose,prose_val,train,val,suites=datasets()
    path=ROOT/'evaluation/v1018-sq-bpe-experimental.npz'; baseline,tok=load(path); model,_=load(path)
    tracemalloc.start(); training=fit_rehearsal(model,encode(tok,train,model.context),pretraining_rows(tok,prose,model.context),encode(tok,val,model.context),pretraining_rows(tok,prose_val,model.context),epochs=a.epochs); peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    save(a.output,model,tok); model,tok=load(a.output)
    report={'language':'sq','parameters':model.parameter_count,'vocabulary':tok.vocab_size,'training':training,'validation_rows':len(val),'peak_traced_python_bytes':peak,'base_checkpoint_sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'checkpoint_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'checkpoint_bytes':a.output.stat().st_size,'english_weights_used':False,'independent_annotation_verified':False,'production_authorized':False,'suites':{}}
    for name,cases in suites.items(): report['suites'][name]={'baseline':evaluate(baseline,tok,cases),'candidate':evaluate(model,tok,cases)}
    report['structured_checks']={name:structured_check(result,suites['v1019']) for name,result in report['suites']['v1019'].items()}
    report['candidate_improved']=all(s['candidate']['loss_per_token']<=s['baseline']['loss_per_token'] and s['candidate']['exact_matches']>=s['baseline']['exact_matches'] and s['candidate']['required_terms_present']>=s['baseline']['required_terms_present'] for s in report['suites'].values()) and report['suites']['v1019']['candidate']['exact_matches']>report['suites']['v1019']['baseline']['exact_matches']
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
