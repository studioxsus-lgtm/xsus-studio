"""Independent bilingual reasoning contrast and abstention evaluation."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import tracemalloc

from languages.en.models.transformer_v10 import TransformerV10
from languages.sq.models.checkpoint_v1017 import load as load_sq
from languages.claim_verification_v1024 import load_data as old_data,prepare,train,evaluate,restore as old_restore
from languages.claim_reasoning_v1025 import load_data,normalized,calibrate,selective_evaluate,save,restore,DIGESTS
from languages.grounded_data_v1021 import norm

ROOT=Path(__file__).resolve().parent


def datasets(root,language):
    old=old_data(root,language); new=load_data(root,language)
    if {norm(r['source']) for part in old for r in part}&{norm(r['source']) for part in new for r in part}: raise ValueError('source overlap')
    return old[0]+new[0],old[1],new[1],{'legacy':old[2],'reasoning':new[2]}


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--language',choices=('en','sq'),required=True); p.add_argument('--output',type=Path,required=True); a=p.parse_args(argv)
    root=ROOT/a.language; path=root/f'evaluation/v1021-{a.language}-experimental.npz'
    if a.output.exists() or a.output.resolve().is_relative_to(root/'models'): p.error('new experimental output outside registry required')
    if a.language=='en': model,tok,_=TransformerV10.load(path)
    else: model,tok=load_sq(path)
    digest=hashlib.sha256(path.read_bytes()).hexdigest(); old=old_restore(root/'evaluation/v1024-claim-experimental.json',a.language,digest,model.width)
    tr,val,cal,suites=datasets(root,a.language); started=perf_counter(); tracemalloc.start()
    tr,val,cal=(normalized(prepare(model,tok,r,a.language),model.width) for r in (tr,val,cal))
    lexical,lrep=train(tr,val,lexical=True); learned,rep=train(tr,val); policy=calibrate(cal,learned)
    save(a.output,learned,policy,a.language,digest); learned,policy=restore(a.output,a.language,digest,model.width)
    report={'language':a.language,'base_checkpoint_sha256':digest,'dataset_sha256':DIGESTS[a.language],'head_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'head_parameters':learned.size,'training_rows':len(tr[1]),'model_selection_rows':len(val[1]),'calibration_rows':len(cal[1]),'head_training':rep,'lexical_training':lrep,'calibration_policy':policy,'calibration':selective_evaluate(cal,learned,policy),'suites':{},'production_authorized':False,'independent_annotation_verified':False}
    for name,rows in suites.items():
        raw=prepare(model,tok,rows,a.language); data=normalized(raw,model.width); report['suites'][name]={'v1024':evaluate(raw,old),'lexical':evaluate(data,lexical),'learned':evaluate(data,learned),'selective':selective_evaluate(data,learned,policy)}
    report['seconds']=perf_counter()-started; report['peak_traced_python_bytes']=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    report['candidate_improved']=all(s['learned']['macro_f1']>=max(s['v1024']['macro_f1'],s['lexical']['macro_f1']) and all(s['learned']['per_label'][label]['recall']>=max(s['v1024']['per_label'][label]['recall'],s['lexical']['per_label'][label]['recall']) for label in s['learned']['per_label']) for s in report['suites'].values()) and report['suites']['reasoning']['learned']['macro_f1']>max(report['suites']['reasoning'][k]['macro_f1'] for k in ('v1024','lexical'))
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
