"""English instruction rehearsal, V10.19; offline and non-promoting."""
import argparse
import hashlib
import json
from pathlib import Path
from random import Random
import tracemalloc

from languages.neural_rehearsal_v1019 import load_new,fit_rehearsal
from ..data.preparation.corpus import parse_example
from ..models.transformer_v10 import TransformerV10
from .experiment_v7 import audit,normalized
from .experiment_v102 import encoded_rows,with_byte_loss
from .experiment_v104 import pretraining_rows
from .experiment_v108 import quality
from .experiment_v1016 import ROOT,datasets as prior_datasets


def datasets():
    docs,prose_val,train,val,suites,_=prior_datasets()
    new,new_val,new_test=load_new(ROOT,'en')
    added,validation,holdout=(tuple(map(parse_example,rows)) for rows in (new,new_val,new_test))
    train=train+added; val=val+validation; suites={**suites,'v1019':holdout}
    evaluation=val+tuple(r for cases in suites.values() for r in cases)
    integrity=audit(train,evaluation)
    if any(integrity[k] for k in ('duplicate_conversations','conversation_overlap','evaluation_rows_with_shared_target')): raise ValueError('instruction leakage')
    excluded={normalized(t) for r in evaluation for t in (r.conversation.text,r.response)}
    if {normalized(t) for t in docs}&excluded: raise ValueError('prose leakage')
    return Random(19).sample(docs,32),Random(20).sample(prose_val,24),train,val,suites,new_test,integrity


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--output',type=Path,required=True); p.add_argument('--epochs',type=int,default=3); a=p.parse_args(argv)
    if not 1<=a.epochs<=10 or a.output.exists() or a.output.resolve().is_relative_to(ROOT/'models'): p.error('new experimental output outside registry required')
    prose,prose_val,train,val,suites,rows,integrity=datasets()
    path=ROOT/'evaluation/v1016-micro-experimental.npz'; baseline,tok,fmt=TransformerV10.load(path); model,_,_=TransformerV10.load(path)
    if fmt!='plain': raise ValueError('plain baseline required')
    tracemalloc.start(); training=fit_rehearsal(model,encoded_rows(tok,train,model.context),pretraining_rows(tok,prose,model.context),encoded_rows(tok,val,model.context),pretraining_rows(tok,prose_val,model.context),epochs=a.epochs); peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(a.output,tok,fmt); model,tok,fmt=TransformerV10.load(a.output)
    report={'language':'en','parameters':model.parameter_count,'vocabulary':tok.vocab_size,'split_audit':integrity,'training':training,'peak_traced_python_bytes':peak,'base_checkpoint_sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'checkpoint_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'checkpoint_bytes':a.output.stat().st_size,'independent_annotation_verified':False,'production_authorized':False,'suites':{},'instruction_checks':{'baseline':quality(baseline,tok,suites['v1019'],rows),'candidate':quality(model,tok,suites['v1019'],rows)}}
    for name,cases in suites.items(): report['suites'][name]={'baseline':with_byte_loss(baseline,tok,cases,fmt),'candidate':with_byte_loss(model,tok,cases,fmt)}
    report['candidate_improved']=all(s['candidate']['loss_per_token']<=s['baseline']['loss_per_token'] and s['candidate']['exact_matches']>=s['baseline']['exact_matches'] for s in report['suites'].values()) and report['suites']['v1019']['candidate']['exact_matches']>report['suites']['v1019']['baseline']['exact_matches']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__': main()
