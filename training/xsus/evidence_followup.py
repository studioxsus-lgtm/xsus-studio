"""Follow-up: conditional extraction separated from answerability and evidence replay.
Fresh eight-topic challenge after initial VIII.20 failure; initial challenge is retrospective.
"""
import argparse
import hashlib
import json
import pathlib
import numpy as np
from grounding import SEEDS,SUPPORT,MARGIN,train,save,load,split_sentences,prepare as parent_prepare,proposal,apply
from grounding_predict import open_study
from grounding_data import require,digest
from evidence_data import DIR,OLD,build,new_rows
from evidence import (enhanced,prepare,distribution,fit_verifier,save_verifier,load_verifier,verifier_scores,clean,score,summarize,VERIFY_GRID,rank)

def corpus():
    parts,prior=build();raw=(DIR/'followup-cards.json').read_bytes();ts=json.loads(raw)['topics']
    old=[t for f in [OLD/'source-facts.json',OLD/'transfer-facts.json',DIR/'source-cards.json'] for t in json.loads(f.read_text())['topics']]
    ids={t['id'] for t in old};urls={t['source'] for t in old}
    for t in ts:
        require(t['id'] not in ids and t['source'] not in urls and t['split']=='challenge' and t['source'].startswith('https://') and len(t['cards'][t['nativeLanguage']][0].split())<=25,'Fresh follow-up provenance')
        ids.add(t['id']);urls.add(t['source'])
    fresh=new_rows(ts)['challenge'];require(len(fresh)==144 and len({r['group'] for r in fresh})==8,'Fresh followup size')
    audit=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,priorAuditSha256=digest(prior),sourceManifestSha256=hashlib.sha256(raw).hexdigest(),challenge=dict(records=len(fresh),groups=8,answerable=sum(r['answer'] is not None for r in fresh),sha256=digest(fresh)),notes='Initial VIII.20 calibration reused; initial challenge now retrospective. New eight topics untouched until both follow-up policies locked.')
    return parts,fresh,audit

def cond_prepared(rows,fit=False):
    if fit:require(all(r['split']=='rankTrain' and r['answer'] is not None for r in rows),'Conditional fit needs answerable rank training only')
    out=prepare(rows,fit)
    for r in out:
        r['candidates']=r['candidates'][1:];r['x']=r['x'][1:];r['heur']=r['heur'][1:];r['conflicts']=r['conflicts'][1:];r['target']-=1
        require(r['candidates'] and (not fit or r['target']>=0),'Invalid conditional candidates')
    return out

def force_rank(models,prepared):
    out=[]
    for r in prepared:
        votes=distribution(models,r['x']);mean=votes.mean(axis=0);top=int(mean.argmax());cand=r['candidates'][top];runner=float(np.max(np.delete(mean,top))) if len(mean)>1 else 0.;v=votes[:,top]
        feat=np.r_[r['x'][top],float(mean[top]),float(mean[top])-runner,float(v.min()),float(v.max()),float(v.std()),float(np.mean(votes.argmax(axis=1)==top)),float(r['conflicts'][top]),np.log1p(len(mean))/10].astype(np.float32)
        out.append(dict(id=r['id'],**cand,confidence=float(mean[top]),margin=float(mean[top])-runner,agreement=bool(np.all(votes.argmax(axis=1)==top)),structuralConflict=bool(r['conflicts'][top]),feature=feat))
    return out

def replay(models,rows,props):
    for row,p in zip(rows,props):
        a,b=split_sentences(row['passage'])[p['sentence']];text=row['passage'][a:b];c,x,h,conf=enhanced(text,row['question'])
        r=force_rank(models,[dict(id=row['id'],candidates=c[1:],x=x[1:],heur=h[1:],conflicts=conf[1:])])[0]
        p['replayStable']=r['answer']==p['answer'] and r['start']+a==p['start'] and r['end']+a==p['end']
    return props
def decide_cond(props,pol,mode):
    out=[]
    for p in props:
        r=clean(p);reason=None
        if not p['agreement'] or p['confidence']<pol['support'] or p['margin']<pol['margin']:reason='rank-below-policy'
        elif mode=='conditionalVerified':
            if p['structuralConflict']:reason='structural-rival'
            elif not p['replayStable']:reason='evidence-replay-changed-answer'
            elif p['verification']<pol['verification']:reason='verifier-below-policy'
        if reason:r.update(answer=None,start=None,end=None,sentence=None,reason=reason)
        else:r['reason']='source-span'
        out.append(r)
    return out
def calibrate_cond(rows,props,mode):
    require(rows and all(r['split']=='calibration' and r['id'].startswith('v10-calibration-') for r in rows),'Calibration restricted')
    grid=[]
    for s in SUPPORT:
      for m in MARGIN:
       for v in (VERIFY_GRID if mode=='conditionalVerified' else (0.,)):
        pol=dict(support=s,margin=m,verification=v);grid.append({**pol,**score(rows,decide_cond(props,pol,mode))})
    # Two predeclared policies, strict zero-error and diagnostic at-most-one-error calibration.
    locks={}
    for budget in (0,1):
        chosen=max((r for r in grid if r['wrongAnswers']<=budget),key=lambda r:(r['correctAnswers'],-r['wrongAnswers'],r['support'],r['margin'],r['verification']))
        locks[str(budget)]={k:chosen[k] for k in ('support','margin','verification')}
    return locks,grid

def evaluate(models,verifier,rows):
    p=force_rank(models,cond_prepared(rows))
    for r,v in zip(p,verifier_scores(verifier,p)):r['verification']=float(v)
    return replay(models,rows,p)

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--parent-first',type=pathlib.Path,required=True);a.add_argument('--parent-transfer',type=pathlib.Path,required=True);a.add_argument('--output',type=pathlib.Path,required=True);args=a.parse_args()
    parts,fresh,audit=corpus();require(audit==json.loads((DIR/'followup-audit.json').read_text()),'Pinned follow-up audit mismatch');args.output.mkdir(parents=True,exist_ok=False)
    rows=[r for r in parts['rankTrain'] if r['answer'] is not None];p=cond_prepared(rows,True);byid={r['id']:r for r in rows};weighted=p+[r for r in p if byid[r['id']]['kind']=='development-source']*3
    fit=[train(weighted,'mlp',s) for s in SEEDS];meta=[save(args.output/f'mlp-{m["seed"]}.npz',m,t) for m,t in fit];models=[load(args.output/v['file'],v) for v in meta]
    print('XSUS_CONDITIONAL_TRAINED '+json.dumps({'models':meta}),flush=True)
    vp=force_rank(models,cond_prepared(parts['verifyTrain']));vm,vmeta=fit_verifier(parts['verifyTrain'],vp);vmeta=save_verifier(args.output/'verifier.npz',vm,vmeta);vm=load_verifier(args.output/'verifier.npz',vmeta)
    report=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,audit=audit,rankModels=meta,rankUsable=len(p),rankWeighted=len(weighted),verifier=vmeta,variants={});cp=evaluate(models,vm,parts['calibration']);locked={}
    for mode in ('conditionalRank','conditionalVerified'):
        locks,grid=calibrate_cond(parts['calibration'],cp,mode)
        for budget,pol in locks.items():
            key=mode+'-budget'+budget;locked[key]=(mode,pol);report['variants'][key]=dict(policy=pol,calibration=score(parts['calibration'],decide_cond(cp,pol,mode)),grid=grid if budget=='0' else [])
            print('XSUS_CONDITIONAL_LOCK '+json.dumps({'variant':key,**report['variants'][key]['calibration'],'policy':pol}),flush=True)
    # No fresh topic scoring before lock. Initial VIII.20 challenge is retrospective.
    tests={'fresh':fresh,'firstRetrospective':parts['challenge']};prepared={k:evaluate(models,vm,r) for k,r in tests.items()};details={}
    for key,(mode,pol) in locked.items():
        pred={k:decide_cond(v,pol,mode) for k,v in prepared.items()};details[key]=pred;report['variants'][key]['results']={k:summarize(tests[k],v) for k,v in pred.items()}
    for key,stage,variant,dir in [('frozenV819','first','mlp',args.parent_first),('adaptedV819','transfer','sourceAdapted',args.parent_transfer)]:
        m,pol=open_study(dir,stage,variant);pred={k:apply(proposal(m,parent_prepare(v)),pol) for k,v in tests.items()};details[key]=pred;report['variants'][key]=dict(policy=pol,results={k:summarize(tests[k],v) for k,v in pred.items()})
    report['rawConditionalDiagnostic']={k:summarize(tests[k],[clean(p) for p in v]) for k,v in prepared.items()}
    report['notes']='Positive-only conditional ranker chooses a candidate even on unsupported questions. Independent verifier learns correctness across all verifier training rows; evidence replay and literal structural-rival guard are bounded diagnostics, not semantic proof. Strict and relaxed policies locked on previous calibration; independent fresh test eight topics. No promotion.'
    for k,v in report['variants'].items():print('XSUS_CONDITIONAL_RESULT '+json.dumps({'variant':k,**v['results']['fresh']['total'],'topicRisk':v['results']['fresh']['topicRisk'],'pairs':v['results']['fresh']['paired']}),flush=True)
    (args.output/'summary.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');(args.output/'predictions.json').write_text(json.dumps(details,ensure_ascii=False,indent=2)+'\n');print('XSUS_CONDITIONAL_COMPLETE',flush=True)
if __name__=='__main__':main()
