"""Offline-only conditional evidence extraction with strict locked policy."""
import argparse
import json
import pathlib
from evidence import DIR,SEEDS,SUPPORT,MARGIN,VERIFY_GRID,load_verifier,enhanced,verifier_scores
from evidence_followup import force_rank,replay,decide_cond
from grounding import load,split_sentences
from grounding_data import require

def open_study(path):
    p=path/'summary.json';require(0<p.stat().st_size<=5_000_000,'Invalid study size')
    r=json.loads(p.read_text());require(r['schema']==1 and r['experimental'] is True and r['productionReady'] is False and r['audit']==json.loads((DIR/'followup-audit.json').read_text()),'Study provenance mismatch')
    m=r['rankModels'];require([v['seed'] for v in m]==list(SEEDS) and all(v['variant']=='mlp' and v['file']==f'mlp-{v["seed"]}.npz' for v in m),'Model identity mismatch')
    pol=r['variants']['conditionalVerified-budget0']['policy'];require(set(pol)=={'support','margin','verification'} and pol['support'] in SUPPORT and pol['margin'] in MARGIN and pol['verification'] in VERIFY_GRID,'Invalid strict policy')
    return [load(path/v['file'],v) for v in m],load_verifier(path/'verifier.npz',r['verifier']),pol

def predict(models,vm,policy,passage,question):
    c,x,h,conf=enhanced(passage,question);require(all(len(m['mean'])==x.shape[1] for m in models),'Feature count mismatch')
    p=force_rank(models,[dict(id='input',candidates=c[1:],x=x[1:],heur=h[1:],conflicts=conf[1:])]);p[0]['verification']=float(verifier_scores(vm,p)[0])
    replay(models,[dict(id='input',passage=passage,question=question)],p)
    o=decide_cond(p,policy,'conditionalVerified')[0];evidence=None
    if o['answer'] is not None:
        a,b=split_sentences(passage)[o['sentence']];require(a<=o['start']<o['end']<=b and passage[o['start']:o['end']]==o['answer'],'Invalid source offset');evidence=dict(start=a,end=b,text=passage[a:b])
    return dict(experimental=True,productionReady=False,sourceTruthVerified=False,evidence=evidence,**o)
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--study',type=pathlib.Path,required=True);a.add_argument('--passage',required=True);a.add_argument('--question',required=True);args=a.parse_args();m,v,p=open_study(args.study);print(json.dumps(predict(m,v,p,args.passage,args.question),ensure_ascii=False,indent=2))
if __name__=='__main__':main()
