"""Independent bilingual multi-source training and frozen regression."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc
import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.sq.models.checkpoint_v1017 import load as load_sq
from languages.grounded_data_v1021 import load_grounded,norm
from languages.grounded_span_v1022 import restore as restore_old
from languages.grounded_sources_v1023 import load_sources,from_single,prepare,fit,evaluate,save,restore,DIGESTS

ROOT=Path(__file__).resolve().parent


def datasets(root,language):
    old=load_grounded(root,language); new=load_sources(root,language)
    if {norm(r['source']) for part in old for r in part}&{norm(s) for part in new for r in part for s in r['sources']}: raise ValueError('historical source overlap')
    return [from_single(r) for r in old[0]]+new[0],[from_single(r) for r in old[1]]+new[1],{'legacy':[from_single(r) for r in old[2]],'multi_source':new[2]}


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--language',choices=('en','sq'),required=True); p.add_argument('--output',type=Path,required=True); p.add_argument('--lexical-output',type=Path); a=p.parse_args(argv)
    root=ROOT/a.language; path=root/f'evaluation/v1021-{a.language}-experimental.npz'
    if a.output.exists() or a.output.resolve().is_relative_to(root/'models'): p.error('new experimental output outside registry required')
    if a.lexical_output and (a.lexical_output.exists() or a.lexical_output.resolve()==a.output.resolve() or a.lexical_output.resolve().is_relative_to(root/'models')): p.error('new distinct lexical output outside registry required')
    if a.language=='en': model,tok,_=TransformerV10.load(path)
    else: model,tok=load_sq(path)
    digest=hashlib.sha256(path.read_bytes()).hexdigest(); old=restore_old(root/'evaluation/v1022-span-experimental.json',a.language,digest,model.width); old=np.r_[old[:7],0.,0.,old[7:]]
    tr,val,suites=datasets(root,a.language); tracemalloc.start(); started=perf_counter(); tr=prepare(model,tok,tr); val=prepare(model,tok,val)
    lexical,lex_report=fit(tr,val,lexical=True); learned,head_report=fit(tr,val)
    save(a.output,learned,a.language,digest); learned=restore(a.output,a.language,digest,model.width)
    models={'v1022':old,'lexical':lexical,'learned':learned}; report={'language':a.language,'base_checkpoint_sha256':digest,'dataset_sha256':DIGESTS[a.language],'head_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'head_parameters':len(learned),'training_rows':len(tr),'validation_rows':len(val),'head_training':head_report,'lexical_training':lex_report,'validation':{k:evaluate(val,w) for k,w in models.items()},'suites':{},'production_authorized':False,'independent_annotation_verified':False}
    if a.lexical_output:
        save(a.lexical_output,lexical,a.language,digest)
        report['lexical_head_sha256']=hashlib.sha256(a.lexical_output.read_bytes()).hexdigest()
    for name,rows in suites.items():
        data=prepare(model,tok,rows); report['suites'][name]={k:evaluate(data,w) for k,w in models.items()}
    report['seconds']=perf_counter()-started; report['peak_traced_python_bytes']=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    report['candidate_improved']=all(all(s['learned'][m]>=max(s['v1022'][m],s['lexical'][m]) for m in ('exact','mean_token_f1','source_correct','correct_abstentions')) for s in report['suites'].values()) and report['suites']['multi_source']['learned']['exact']>max(report['suites']['multi_source'][k]['exact'] for k in ('v1022','lexical'))
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
