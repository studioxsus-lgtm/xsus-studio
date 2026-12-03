"""Albanian source-grounded instruction fine-tuning, experimental only."""
import argparse
import hashlib
import json
from pathlib import Path
import tracemalloc

from languages.grounded_data_v1021 import load_grounded,instruction,grounded_metrics,DIGESTS
from languages.neural_rehearsal_v1019 import fit_rehearsal
from languages.en.training.experiment_v104 import pretraining_rows
from .experiment_v1017 import ROOT,encode,evaluate,norm,prompt_tokens
from .experiment_v1019 import datasets as prior_datasets
from ..models.checkpoint_v1017 import load,save


def datasets():
    prose,pval,train,val,suites=prior_datasets(); grounded=load_grounded(ROOT,'sq')
    added,validation,holdout=([instruction(r,'sq') for r in part] for part in grounded)
    train=train+added; val=val+validation; suites={**suites,'grounded':holdout}
    keys=set(); targets=set(); ids=set()
    for row in train+val+[r for cases in suites.values() for r in cases]:
        key=(norm(row['prompt']),tuple((t['role'],norm(t['text'])) for t in row.get('history',[])))
        if key in keys or norm(row['response']) in targets or row['id'] in ids: raise ValueError('instruction overlap')
        keys.add(key); targets.add(norm(row['response'])); ids.add(row['id'])
    return prose,pval,train,val,suites,grounded[2]


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--output',type=Path,required=True); p.add_argument('--epochs',type=int,default=6); a=p.parse_args(argv)
    if not 1<=a.epochs<=10 or a.output.exists() or a.output.resolve().is_relative_to(ROOT/'models'): p.error('new experimental output outside registry required')
    prose,pval,train,val,suites,grounded=datasets()
    path=ROOT/'evaluation/v1019-sq-experimental.npz'; baseline,tok=load(path); model,_=load(path)
    tracemalloc.start(); training=fit_rehearsal(model,encode(tok,train,model.context),pretraining_rows(tok,prose,model.context),encode(tok,val,model.context),pretraining_rows(tok,pval,model.context),epochs=a.epochs); peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    save(a.output,model,tok); model,tok=load(a.output)
    report={'language':'sq','parameters':model.parameter_count,'vocabulary':tok.vocab_size,'training':training,'validation_rows':len(val),'peak_traced_python_bytes':peak,'base_checkpoint_sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'checkpoint_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'checkpoint_bytes':a.output.stat().st_size,'grounded_dataset_sha256':DIGESTS['sq'],'english_weights_used':False,'independent_annotation_verified':False,'production_authorized':False,'suites':{}}
    for name,cases in suites.items(): report['suites'][name]={'baseline':evaluate(baseline,tok,cases),'candidate':evaluate(model,tok,cases)}
    report['grounding']={name:grounded_metrics(m,tok,lambda row:prompt_tokens(tok,row),grounded,'sq') for name,m in (('baseline',baseline),('candidate',model))}
    report['candidate_improved']=all(s['candidate']['loss_per_token']<=s['baseline']['loss_per_token'] and s['candidate']['exact_matches']>=s['baseline']['exact_matches'] for s in report['suites'].values()) and report['grounding']['candidate']['exact']>report['grounding']['baseline']['exact'] and report['grounding']['candidate']['unsupported_numeric_literal']<=report['grounding']['baseline']['unsupported_numeric_literal']
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
