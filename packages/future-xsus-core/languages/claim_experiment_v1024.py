"""Independent bilingual claim-verification head experiment."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc
import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.sq.models.checkpoint_v1017 import load as load_sq
from languages.claim_verification_v1024 import load_data,prepare,train,evaluate,save,restore,DIGESTS

ROOT=Path(__file__).resolve().parent


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--language',choices=('en','sq'),required=True); p.add_argument('--output',type=Path,required=True); a=p.parse_args(argv)
    root=ROOT/a.language; path=root/f'evaluation/v1021-{a.language}-experimental.npz'
    if a.output.exists() or a.output.resolve().is_relative_to(root/'models'): p.error('new experimental output outside registry required')
    if a.language=='en': model,tok,_=TransformerV10.load(path)
    else: model,tok=load_sq(path)
    digest=hashlib.sha256(path.read_bytes()).hexdigest(); splits=load_data(root,a.language)
    tracemalloc.start(); started=perf_counter(); tr,val,test=(prepare(model,tok,s,a.language) for s in splits)
    lexical,lrep=train(tr,val,lexical=True); learned,rep=train(tr,val); save(a.output,learned,a.language,digest); learned=restore(a.output,a.language,digest,model.width)
    models={'constant':np.zeros_like(learned),'lexical':lexical,'learned':learned}; report={'language':a.language,'base_checkpoint_sha256':digest,'dataset_sha256':DIGESTS[a.language],'head_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'head_parameters':learned.size,'training_rows':len(tr[1]),'validation_rows':len(val[1]),'head_training':rep,'lexical_training':lrep,'validation':{k:evaluate(val,w) for k,w in models.items()},'holdout':{k:evaluate(test,w) for k,w in models.items()},'seconds':perf_counter()-started,'peak_traced_python_bytes':tracemalloc.get_traced_memory()[1],'production_authorized':False,'independent_annotation_verified':False,'factual_truth_verified':False}
    tracemalloc.stop(); h=report['holdout']; report['candidate_improved']=h['learned']['macro_f1']>max(h['lexical']['macro_f1'],h['constant']['macro_f1']) and all(h['learned']['per_label'][label]['recall']>=h['lexical']['per_label'][label]['recall'] for label in h['lexical']['per_label'])
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
