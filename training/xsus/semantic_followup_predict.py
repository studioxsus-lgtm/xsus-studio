"""Offline-only inference for the second experimental semantic study."""
import argparse
import json
import pathlib
from semantic_followup import CLASSES,SEEDS,VARIANTS,THRESHOLDS,DIR,STEMS,digest,load,predict,apply,require

def run(study,variant,passage,question):
    study=pathlib.Path(study);path=study/'summary.json';require(0<path.stat().st_size<=2_000_000,'Invalid manifest size');s=json.loads(path.read_text())
    require(s['schema']==1 and s['experimental'] is True and s['productionReady'] is False and tuple(s['classes'])==CLASSES and s['conceptSha256']==digest(STEMS) and s['audit']==json.loads((DIR/'followup-audit.json').read_text()),'Invalid study provenance')
    require(variant in VARIANTS,'Unknown variant');v=s['variants'][variant]
    require(v['threshold'] in THRESHOLDS and [m['seed'] for m in v['models']]==list(SEEDS) and all(m['variant']==variant and m['file']==f'{variant}-{m["seed"]}.npz' for m in v['models']),'Invalid policy/model identity')
    models=[load(study/m['file'],m) for m in v['models']];r=apply(predict(models,[dict(passage=passage,question=question)]),v['threshold'])[0]
    return {**r,'experimental':True,'productionReady':False,'variant':variant,'threshold':v['threshold']}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--study',type=pathlib.Path,required=True);p.add_argument('--variant',choices=VARIANTS,default='concept');p.add_argument('--passage',required=True);p.add_argument('--question',required=True);a=p.parse_args();print(json.dumps(run(a.study,a.variant,a.passage,a.question),ensure_ascii=False))
