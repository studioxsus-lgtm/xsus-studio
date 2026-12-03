"""Separate EN/SQ offline span head experiments; no production routing."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc
import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.sq.models.checkpoint_v1017 import load as load_sq
from languages.grounded_data_v1021 import load_grounded,DIGESTS
from languages.grounded_span_v1022 import prepare,train,metrics,save,restore

ROOT=Path(__file__).resolve().parent


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--language',choices=('en','sq'),required=True); p.add_argument('--output',type=Path,required=True); a=p.parse_args(argv)
    root=ROOT/a.language; path=root/f'evaluation/v1021-{a.language}-experimental.npz'
    if a.output.exists() or a.output.resolve().is_relative_to(root/'models'): p.error('new experimental output outside registry required')
    if a.language=='en': model,tok,_=TransformerV10.load(path)
    else: model,tok=load_sq(path)
    digest=hashlib.sha256(path.read_bytes()).hexdigest(); splits=load_grounded(root,a.language)
    tracemalloc.start(); started=perf_counter(); tr,val,test=(prepare(model,tok,s) for s in splits)
    lexical,lex_report=train(tr,val,lexical_only=True); learned,head_report=train(tr,val)
    save(a.output,learned,a.language,digest); learned=restore(a.output,a.language,digest,model.width)
    report={'language':a.language,'base_checkpoint_sha256':digest,'dataset_sha256':DIGESTS[a.language],'head_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'head_parameters':len(learned),'frozen_backbone_parameters':model.parameter_count,'training_rows':len(tr),'validation_rows':len(val),'holdout_rows':len(test),'lexical_training':lex_report,'head_training':head_report,'validation':{'lexical':metrics(val,lexical),'learned':metrics(val,learned)},'holdout':{'null_baseline':metrics(test,np.zeros_like(learned)),'lexical':metrics(test,lexical),'learned':metrics(test,learned)},'seconds':perf_counter()-started,'peak_traced_python_bytes':tracemalloc.get_traced_memory()[1],'production_authorized':False,'independent_annotation_verified':False}
    tracemalloc.stop(); report['candidate_improved']=report['holdout']['learned']['exact']>max(report['holdout']['lexical']['exact'],report['holdout']['null_baseline']['exact']) and report['holdout']['learned']['correct_abstentions']>=report['holdout']['lexical']['correct_abstentions']
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
