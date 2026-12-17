"""Fit domain scope gates and independent natural-text claim verifiers.
All decisions locked on calibration before fresh/held-out scoring."""
import argparse,collections,hashlib,json
from pathlib import Path
import numpy as np
from scipy.stats import beta
from sklearn.metrics import roc_auc_score
from grounding_data import require
from domain_eval import load_models
from scope_data import DIR,audit,datasets
from scope_model import (POLICIES,LEX_DIM,FEATURE_DIM,gate_matrix,fit_gate,gate_predict,
                         claim_features,fit_linear,linear_predict,fit_mlp,mlp_predict,safe_save)
GATES=('relation-confidence','text-gate','hybrid-gate')
CLAIMS=('span-presence','lexical-logistic','hybrid-logistic','hybrid-mlp')
SEEDS=(823,1823)
def rows_labels(rows,field):return np.array([r[field] for r in rows],bool)
def decisions(p,eligible,threshold):return (np.asarray(p)>=threshold)&np.asarray(eligible,bool)
def calibrate(rows,p,eligible,field):
    require(rows and all(r['split']=='calibration' for r in rows),'Calibration restricted')
    y=rows_labels(rows,field);require(y.any() and (~y).any(),'Calibration classes')
    grid=[]
    for t in POLICIES:
        pred=decisions(p,eligible,t);correct=int((pred&y).sum());wrong=int((pred&~y).sum())
        grid.append(dict(threshold=t,correct=correct,wrong=wrong,falseAcceptanceOfNegative=wrong/int((~y).sum())))
    strict=max((g for g in grid if g['wrong']==0),key=lambda g:(g['correct'],g['threshold']))
    diagnostic=max((g for g in grid if g['falseAcceptanceOfNegative']<=.02),key=lambda g:(g['correct'],-g['wrong'],g['threshold']))
    return dict(strict=strict['threshold'],diagnostic=diagnostic['threshold'],grid=grid)
def metrics(rows,p,eligible,field,policy):
    y=rows_labels(rows,field);p=np.asarray(p);eligible=np.asarray(eligible,bool);n=len(y);pos=int(y.sum());neg=n-pos
    def m(t):
        pred=decisions(p,eligible,t);tp=int((pred&y).sum());fp=int((pred&~y).sum());tn=neg-fp;fn=pos-tp
        groups={r['group'] for r,a in zip(rows,pred) if a};errors={r['group'] for r,a,v in zip(rows,pred,y) if a and not v};g=len(groups);e=len(errors)
        return dict(correctAccepted=tp,wrongAccepted=fp,falseAbstentions=fn,correctAbstentions=tn,accepted=tp+fp,positiveCoverage=tp/pos if pos else None,negativeAcceptance=fp/neg if neg else None,precision=tp/(tp+fp) if tp+fp else None,acceptedGroups=g,errorGroups=e,diagnosticUpper95=float(beta.ppf(.95,e+1,g-e)) if g and e<g else 1.)
    raw=m(.5)
    return dict(records=n,positive=pos,negative=neg,eligible=int(eligible.sum()),auc=float(roc_auc_score(y,p)) if pos and neg else None,rawAtHalf=raw,strict=m(policy['strict']),diagnostic=m(policy['diagnostic']))
def report_metrics(rows,p,eligible,field,policy,by):
    result=metrics(rows,p,eligible,field,policy)
    for k in by:
        vals={r[k] for r in rows};result['by'+k.capitalize()]={}
        for v in sorted(vals):
            ix=np.array([i for i,r in enumerate(rows) if r[k]==v],int)
            result['by'+k.capitalize()][v]=metrics([rows[i] for i in ix],np.asarray(p)[ix],np.asarray(eligible)[ix],field,policy)
    return result
def prediction_records(rows,p,eligible,field,policy):
    return [dict(id=r['id'],group=r['group'],kind=r['kind'],language=r['language'],label=int(r[field]),score=float(v),eligible=bool(e),strict=bool(e and v>=policy['strict']),diagnostic=bool(e and v>=policy['diagnostic'])) for r,v,e in zip(rows,p,eligible)]
def gate_scores(rows,relation,models):
    x,confidence=gate_matrix(rows,relation,False);x2,_=gate_matrix(rows,relation,True)
    return {'relation-confidence':confidence,'text-gate':gate_predict(models['text-gate'],x),'hybrid-gate':gate_predict(models['hybrid-gate'],x2)}
def claim_scores(x,span,models):
    return {'span-presence':span.astype(np.float32),'lexical-logistic':linear_predict(models['lexical-logistic'],x[:,:LEX_DIM]),'hybrid-logistic':linear_predict(models['hybrid-logistic'],x),'hybrid-mlp':np.mean([mlp_predict(m,x) for m in models['hybrid-mlp']],axis=0)}
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--parent',required=True,type=Path);a.add_argument('--output',required=True,type=Path);args=a.parse_args()
    a0=audit();require(a0==json.loads((DIR/'audit.json').read_text()),'Pinned scope audit')
    args.output.mkdir(parents=True,exist_ok=False);parent=json.loads((args.parent/'fit.json').read_text());m,relation=load_models(args.parent,parent);enc={k:m[k] for k in ('parent','hard')}
    _,sc,cl=datasets();require(all(r['split']=='train' for r in sc['train']+cl['train']),'Training restricted')
    report=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,audit=a0,parent=parent,gateModels={},claimModels={},gate={},claim={})
    x,_=gate_matrix(sc['train'],relation,False);x2,_=gate_matrix(sc['train'],relation,True);gy=rows_labels(sc['train'],'known');gms={}
    for variant,features in [('text-gate',x),('hybrid-gate',x2)]:
        gms[variant]=fit_gate(features,gy);report['gateModels'][variant]=safe_save(args.output/(variant+'.npz'),gms[variant])
    print('XSUS_SCOPE_GATE_FIT '+json.dumps(dict(records=len(gy),known=int(gy.sum()))),flush=True)
    fx,span=claim_features(cl['train'],enc);y=rows_labels(cl['train'],'label');cms={}
    cms['lexical-logistic']=fit_linear(fx[:,:LEX_DIM],y);cms['hybrid-logistic']=fit_linear(fx,y)
    for n in ('lexical-logistic','hybrid-logistic'):report['claimModels'][n]=safe_save(args.output/(n+'.npz'),cms[n])
    cms['hybrid-mlp']=[]
    for seed in SEEDS:
        model,tr=fit_mlp(fx,y,seed=seed);cms['hybrid-mlp'].append(model);name=f'hybrid-mlp-{seed}';report['claimModels'][name]={**safe_save(args.output/(name+'.npz'),model),'training':tr};print('XSUS_SCOPE_CLAIM_FIT '+json.dumps(dict(seed=seed,records=len(y),initialLoss=tr['initialLoss'],lastLoss=tr['lastLoss'],steps=tr['steps'])),flush=True)
    # Calibration only. Do not construct challenge feature banks before locks.
    gr=sc['calibration'];gp=gate_scores(gr,relation,gms);ge=np.ones(len(gr),bool)
    cr=cl['calibration'];cx,ce=claim_features(cr,enc);cp=claim_scores(cx,ce,cms)
    locksG={};locksC={}
    for v in GATES:
        lock=calibrate(gr,gp[v],ge,'known');locksG[v]=lock;report['gate'][v]=dict(policy=lock,calibration=report_metrics(gr,gp[v],ge,'known',lock,['kind','language']));print('XSUS_SCOPE_LOCK '+json.dumps(dict(variant=v,strict=lock['strict'],diagnostic=lock['diagnostic'],result=report['gate'][v]['calibration']['strict'])),flush=True)
    for v in CLAIMS:
        lock=calibrate(cr,cp[v],ce,'label');locksC[v]=lock;report['claim'][v]=dict(policy=lock,calibration=report_metrics(cr,cp[v],ce,'label',lock,['kind','source','language']));print('XSUS_CLAIM_LOCK '+json.dumps(dict(variant=v,strict=lock['strict'],diagnostic=lock['diagnostic'],result=report['claim'][v]['calibration']['strict'])),flush=True)
    (args.output/'locked-policies.json').write_text(json.dumps(dict(gate=locksG,claim=locksC),indent=2))
    predictions={}
    for split in ('challenge','freshKnown','sqChallenge'):
        rows=sc[split];scores=gate_scores(rows,relation,gms);eligible=np.ones(len(rows),bool);predictions['gate:'+split]={}
        for v in GATES:
            lock=locksG[v];p=scores[v];r=report_metrics(rows,p,eligible,'known',lock,['kind','language']);report['gate'][v][split]=r;predictions['gate:'+split][v]=prediction_records(rows,p,eligible,'known',lock)
            print('XSUS_SCOPE_CHALLENGE '+json.dumps(dict(split=split,variant=v,records=r['records'],raw=r['rawAtHalf'],strict=r['strict'],diagnostic=r['diagnostic'])),flush=True)
    for split in ('challenge','sqChallenge'):
        rows=cl[split];x,eligible=claim_features(rows,enc);scores=claim_scores(x,eligible,cms);predictions['claim:'+split]={}
        for v in CLAIMS:
            lock=locksC[v];p=scores[v];r=report_metrics(rows,p,eligible,'label',lock,['kind','language','source']);report['claim'][v][split]=r;predictions['claim:'+split][v]=prediction_records(rows,p,eligible,'label',lock)
            print('XSUS_CLAIM_CHALLENGE '+json.dumps(dict(split=split,variant=v,records=r['records'],auc=r['auc'],raw=r['rawAtHalf'],strict=r['strict'],diagnostic=r['diagnostic'])),flush=True)
    report['notes']='Gate scope is catalog applicability, not document truth; article-disjoint authentic EN/FR QA and new authored SQ probes, no independent review of SQ/constructed negatives. Fixed exact-span requirement for claim acceptance. Strict zero calibration wrong acceptance; diagnostic allows at most 2% negative acceptance on calibration only. All challenge policies frozen before scoring, no deployment.'
    (args.output/'summary.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    (args.output/'predictions.json').write_text(json.dumps(predictions,ensure_ascii=False,separators=(',',':'))+'\n')
    print('XSUS_SCOPE_STUDY_COMPLETE',flush=True)
if __name__=='__main__':main()
