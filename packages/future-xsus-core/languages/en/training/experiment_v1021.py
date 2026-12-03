"""English source-grounded instruction fine-tuning, experimental only."""
import argparse
import hashlib
import json
from pathlib import Path
import tracemalloc

from languages.grounded_data_v1021 import load_grounded,instruction,grounded_metrics,DIGESTS
from languages.neural_rehearsal_v1019 import fit_rehearsal
from ..data.preparation.corpus import parse_example
from ..models.transformer_v10 import TransformerV10
from ..text.generation.conversation_format import prompt_tokens
from .experiment_v7 import audit,normalized
from .experiment_v102 import encoded_rows,with_byte_loss
from .experiment_v104 import pretraining_rows
from .experiment_v1019 import ROOT,datasets as prior_datasets


def datasets():
    prose,pval,train,val,suites,_,_=prior_datasets(); grounded=load_grounded(ROOT,'en')
    added,validation,holdout=(tuple(parse_example(instruction(r,'en')) for r in part) for part in grounded)
    train=train+added; val=val+validation; suites={**suites,'grounded':holdout}
    evaluation=val+tuple(r for cases in suites.values() for r in cases)
    integrity=audit(train,evaluation)
    if any(integrity[k] for k in ('duplicate_conversations','conversation_overlap','evaluation_rows_with_shared_target')): raise ValueError('instruction overlap')
    if set(map(normalized,prose))&{normalized(t) for r in evaluation for t in (r.conversation.text,r.response)}: raise ValueError('prose overlap')
    return prose,pval,train,val,suites,grounded[2],integrity


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--output',type=Path,required=True); p.add_argument('--epochs',type=int,default=3); a=p.parse_args(argv)
    if not 1<=a.epochs<=10 or a.output.exists() or a.output.resolve().is_relative_to(ROOT/'models'): p.error('new experimental output outside registry required')
    prose,pval,train,val,suites,grounded,integrity=datasets()
    path=ROOT/'evaluation/v1019-en-experimental.npz'; baseline,tok,fmt=TransformerV10.load(path); model,_,_=TransformerV10.load(path)
    if fmt!='plain': raise ValueError('plain baseline required')
    tracemalloc.start(); training=fit_rehearsal(model,encoded_rows(tok,train,model.context),pretraining_rows(tok,prose,model.context),encoded_rows(tok,val,model.context),pretraining_rows(tok,pval,model.context),epochs=a.epochs); peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    model.save(a.output,tok,fmt); model,tok,fmt=TransformerV10.load(a.output)
    report={'language':'en','parameters':model.parameter_count,'vocabulary':tok.vocab_size,'split_audit':integrity,'training':training,'peak_traced_python_bytes':peak,'base_checkpoint_sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'checkpoint_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'checkpoint_bytes':a.output.stat().st_size,'grounded_dataset_sha256':DIGESTS['en'],'independent_annotation_verified':False,'production_authorized':False,'suites':{}}
    for name,cases in suites.items(): report['suites'][name]={'baseline':with_byte_loss(baseline,tok,cases,fmt),'candidate':with_byte_loss(model,tok,cases,fmt)}
    report['grounding']={name:grounded_metrics(m,tok,lambda row:prompt_tokens(tok,parse_example(row).conversation),grounded,'en') for name,m in (('baseline',baseline),('candidate',model))}
    report['candidate_improved']=all(s['candidate']['loss_per_token']<=s['baseline']['loss_per_token'] and s['candidate']['exact_matches']>=s['baseline']['exact_matches'] for s in report['suites'].values()) and report['grounding']['candidate']['exact']>report['grounding']['baseline']['exact'] and report['grounding']['candidate']['unsupported_numeric_literal']<=report['grounding']['baseline']['unsupported_numeric_literal']
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__': main()
