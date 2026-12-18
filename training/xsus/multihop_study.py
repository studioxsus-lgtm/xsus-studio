"""Fit VIII.31 on independent EntailmentBank Task 2; no prior held set fitting."""
import argparse,hashlib,json,tempfile
from pathlib import Path
import numpy as np
from sklearn.metrics import average_precision_score,roc_auc_score
from grounding_data import require
from multihop_data import DIR,select,get_sources,download_qasc
from multihop_model import LEAF_DIM,STEP_DIM,bank_for,leaf_features,examples,step_features,proof_variants,proof_eval,fit
from multilingual_semantic_study import open_model
from alignment_model import score
from scope_model import safe_save,safe_load,linear_shapes

def dump(p,v):p.write_text(json.dumps(v,indent=2,ensure_ascii=False,allow_nan=False)+'\n')
def evaluate(encoder,heads,rows):
    out=[]
    for r in rows:
        b=bank_for(encoder,r);ids=sorted(r['facts']);y=np.array([int(i in r['leaves']) for i in ids])
        x,base=leaf_features(b,r['question'],r['hypothesis'],[r['facts'][i] for i in ids])
        learned=score(heads['leaf'],x);lr={}
        for k,v in [('lexical-semantic',base),('learned',learned)]:
            order=np.argsort(-v,kind='stable');n=int(y.sum())
            lr[k]=dict(ap=float(average_precision_score(y,v)),recall5=float(y[order[:5]].sum()/n),recall10=float(y[order[:10]].sum()/n),topGoldCountExact=bool(y[order[:n]].sum()==n))
        steps=[]
        for p,c,lab,kind in examples(b,r):
            f,h=step_features(b,p,c);steps.append(dict(label=lab,kind=kind,learned=float(score(heads['step'],f[None,:])[0]),baseline=h))
        pv=[]
        for k,s in proof_variants(b,r).items():pv.append(dict(kind=k,label=int(k=='source'),**proof_eval(encoder,r['facts'],r['hypothesis'],s,heads['step'])))
        out.append(dict(id=r['id'],group=r['group'],split=r['split'],depth=r['depth'],leaf=lr,steps=steps,proofs=pv))
    return out
def lock(records):
    require(records and all(r['split']=='calibration' for r in records),'Calibration only')
    negatives=[p['score'] for r in records for p in r['proofs'] if not p['label'] and p['structure']]
    require(negatives,'Negative calibration inventory')
    return float(np.nextafter(max(negatives),np.inf))
def summarize(rows,threshold):
    n=len(rows);leaf={}
    for v in ('lexical-semantic','learned'):
        leaf[v]={k:float(np.mean([r['leaf'][v][k] for r in rows])) for k in ('ap','recall5','recall10','topGoldCountExact')}
    sx=[s for r in rows for s in r['steps']];y=[s['label'] for s in sx]
    step={v:dict(auc=float(roc_auc_score(y,[s[v] for s in sx])),ap=float(average_precision_score(y,[s[v] for s in sx]))) for v in ('baseline','learned')}
    ps=[p for r in rows for p in r['proofs']];valid=[p for p in ps if p['structure']]
    accepted=[p for p in valid if p['score']>=threshold]
    proof={}
    for v in ('baseline','score'):
        wins=0;eligible=0
        for r in rows:
            good=next(p for p in r['proofs'] if p['label']);neg=[p for p in r['proofs'] if not p['label'] and p['structure']]
            if neg:eligible+=1;wins+=int(good[v]>max(p[v] for p in neg))
        proof[v]=dict(goldBeatsAllValidCorruptions=wins,eligible=eligible)
    kinds={}
    for k in sorted({p['kind'] for p in ps}):
        rr=[p for p in ps if p['kind']==k];kinds[k]=dict(records=len(rr),structureRejected=sum(not p['structure'] for p in rr),strictAccepted=sum(p['structure'] and p['score']>=threshold for p in rr))
    return dict(records=n,distinctSourceGroups=len({r['group'] for r in rows}),leaf=leaf,steps=len(sx),positiveSteps=sum(y),step=step,proof=proof,proofVariants=len(ps),structuralRejected=len(ps)-len(valid),strict=dict(accepted=len(accepted),sourceAccepted=sum(p['label'] for p in accepted),corruptAccepted=sum(not p['label'] for p in accepted)),byKind=kinds)
def run(rows,audit,parent,out):
    out.mkdir(parents=True,exist_ok=False)
    m,_,_=open_model(parent);heads,train=fit(m,rows['train'])
    meta={}
    for k,d in [('leaf',LEAF_DIM),('step',STEP_DIM)]:
        meta[k]=safe_save(out/(k+'.npz'),heads[k]);heads[k]=safe_load(out/(k+'.npz'),meta[k],linear_shapes(d))
    print('FIT',json.dumps(train),flush=True)
    cal=evaluate(m,heads,rows['calibration']);t=lock(cal)
    dump(out/'locked-policy.json',dict(threshold=t,experimental=True,productionReady=False,sourceTruthVerified=False))
    result=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,training=train,sourceAudit=audit,
        parentCheckpointSha256=hashlib.sha256((parent/'checkpoint.json').read_bytes()).hexdigest(),models=meta,threshold=t,calibration=summarize(cal,t))
    print('CAL',json.dumps(result['calibration']),flush=True)
    test=evaluate(m,heads,rows['challenge']);result['challenge']=summarize(test,t)
    print('TEST',json.dumps(result['challenge']),flush=True)
    result['notes']='English, source hypothesis and candidate fact collection given; no intermediate generation. Gold proof trees and fixed constructed corruptions, not natural negatives. Strict gate is not proof of truth; repeated individual facts across rows allowed after exact question, hypothesis, step and source-ID split exclusion. No QASC challenge text fitted by new heads; no Belebele loaded. No production authorization.'
    dump(out/'summary.json',result);dump(out/'predictions.json',dict(calibration=cal,challenge=test))
def main():
    a=argparse.ArgumentParser();a.add_argument('--parent',required=True,type=Path);a.add_argument('--output',required=True,type=Path);a.add_argument('--root',type=Path);a.add_argument('--qasc-root',type=Path);a.add_argument('--download',action='store_true');v=a.parse_args()
    require(v.download != bool(v.root and v.qasc_root),'Select sources')
    if v.download:
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);e=p/'entailment';q=p/'qasc';get_sources(e);q.mkdir();download_qasc(q);rows,audit=select(e,q)
    else:rows,audit=select(v.root,v.qasc_root)
    require(json.loads((DIR/'provenance.json').read_text())==audit,'Pinned selection')
    run(rows,audit,v.parent,v.output)
if __name__=='__main__':main()
