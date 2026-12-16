"""Offline-only inference using a checksum-verified VIII.19 study checkpoint."""
import argparse
import json
import pathlib
from grounding import DIR,SEEDS,SUPPORT,MARGIN,candidates,load,proposal,apply,require

def open_study(path,stage,variant):
    allowed={'first':('linear','mlp'),'transfer':('sourceAdapted',)}
    require(stage in allowed and variant in allowed[stage],'Experimental variant required')
    p=path/'summary.json'
    require(0<p.stat().st_size<=2_000_000,'Report size')
    r=json.loads(p.read_text())
    audit='audit.json' if stage=='first' else 'transfer-audit.json'
    require(r['schema']==1 and r['experimental'] is True and r['productionReady'] is False and r['audit']==json.loads((DIR/audit).read_text()),'Study provenance mismatch')
    v=r['variants'][variant];m=v['models'];pol=v['policy'];arch=variant if stage=='first' else 'mlp'
    require([x['seed'] for x in m]==list(SEEDS) and all(x['variant']==arch and x['file']==f'{arch}-{x["seed"]}.npz' for x in m),'Checkpoint identity mismatch')
    require(set(pol)=={'support','margin'} and pol['support'] in SUPPORT and pol['margin'] in MARGIN,'Invalid policy')
    return [load(path/x['file'],x) for x in m],pol

def predict(models,policy,passage,question):
    c,x,h=candidates(passage,question)
    require(all(len(m['mean'])==x.shape[1] for m in models),'Feature count mismatch')
    result=apply(proposal(models,[dict(id='input',candidates=c,x=x,heur=h)]),policy)[0]
    if result['answer'] is not None:
        require(passage[result['start']:result['end']]==result['answer'],'Invalid source span')
    return dict(experimental=True,productionReady=False,sourceTruthVerified=False,**result)

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('--study',type=pathlib.Path,required=True)
    a.add_argument('--stage',choices=['first','transfer'],required=True)
    a.add_argument('--variant',required=True)
    a.add_argument('--passage',required=True);a.add_argument('--question',required=True)
    args=a.parse_args();m,p=open_study(args.study,args.stage,args.variant)
    print(json.dumps(predict(m,p,args.passage,args.question),ensure_ascii=False,indent=2))
if __name__=='__main__':main()
