"""Offline-only inference using verified experimental VIII.18 checkpoints."""
import argparse
import json
import pathlib
from consistency import CLASSES,SEEDS,VARIANTS,SUPPORT,AMBIGUITY,PAIR_WEIGHT,DIR,STEMS,digest,load,prepare,predict,require

def run(study,variant,passage,question):
    study=pathlib.Path(study);path=study/'summary.json';require(0<path.stat().st_size<=3_000_000,'Invalid manifest size');r=json.loads(path.read_text())
    require(r['schema']==1 and r['experimental'] is True and r['productionReady'] is False and tuple(r['classes'])==CLASSES and r['conceptSha256']==digest(STEMS) and r['audit']==json.loads((DIR/'audit.json').read_text()),'Invalid study identity')
    require(variant in VARIANTS,'Unknown variant');v=r['variants'][variant];pol=v['policy'];require(set(pol)=={'support','ambiguity'} and pol['support'] in SUPPORT and pol['ambiguity'] in AMBIGUITY and [m['seed'] for m in v['models']]==list(SEEDS) and all(m['variant']==variant and m['pairWeight']==PAIR_WEIGHT[variant] and m['file']==f'{variant}-{m["seed"]}.npz' for m in v['models']),'Invalid policy/model identity')
    models=[load(study/m['file'],m) for m in v['models']];result=predict(prepare(models,[dict(passage=passage,question=question)]),pol)[0]
    return {**result,'experimental':True,'productionReady':False,'variant':variant,'policy':pol}

if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--study',type=pathlib.Path,required=True);a.add_argument('--variant',choices=VARIANTS,required=True);a.add_argument('--passage',required=True);a.add_argument('--question',required=True);p=a.parse_args();print(json.dumps(run(p.study,p.variant,p.passage,p.question),ensure_ascii=False))
