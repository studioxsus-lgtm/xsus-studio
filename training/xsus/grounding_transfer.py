"""Fresh source-domain adaptation after first failed factual transfer.
Separate new source training/calibration/challenge groups; old factual challenge
is retrospective only. No public activation.
"""
import argparse
import hashlib
import json
import pathlib
from grounding_data import DIR,LANGS,build as first,make_row,digest,require
from grounding import SEEDS,SUPPORT,MARGIN,prepare,train,save,load,proposal,apply,metrics,stats,factual_pairs,paired

def build():
    parts,prior=first();orig=json.loads((DIR/'source-facts.json').read_text());raw=(DIR/'transfer-facts.json').read_bytes();s=json.loads(raw);ids={t['id'] for t in orig['topics']};urls={t['source'] for t in orig['topics']};new={k:[] for k in ('sourceTrain','sourceCalibration','sourceChallenge')}
    for t in s['topics']:
        require(t['id'] not in ids and t['source'] not in urls and t['source'].startswith('https://') and t['split'] in new and set(t['cards'])==set(LANGS),'Source split/provenance collision');ids.add(t['id']);urls.add(t['source'])
        for l,(p,q,qp,y,missing) in t['cards'].items():
            for kind,question,answer in [('direct',q,y),('paraphrase',qp,y),('missing',missing,None)]:
                new[t['split']].append(make_row(f'transfer-{t["id"]}-{l}-{kind}',t['id'],t['split'],l,p,question,answer,'source-factual',kind,t['source']))
    require({k:len(v) for k,v in new.items()}=={'sourceTrain':54,'sourceCalibration':36,'sourceChallenge':45},'Unexpected source records')
    audit=dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,priorAuditSha256=digest(prior),sourceManifestSha256=hashlib.sha256(raw).hexdigest(),splits={k:dict(records=len(v),topics=len({x['group'] for x in v}),answerable=sum(x['answer'] is not None for x in v),sha256=digest(v)) for k,v in new.items()},notes='Fresh source topics and URLs, authored paraphrases/translations. SourceTrain only in fitting, sourceCalibration only in policy fit, sourceChallenge independent. Related concepts may recur; no human audit. Original first factual set retrospective.')
    return parts,new,audit

def calibrate(rows,p):
    require(rows and all(r['split']=='sourceCalibration' for r in rows),'Source calibration only');grid=[]
    for s in SUPPORT:
      for m in MARGIN:
        pol=dict(support=s,margin=m);pr=apply(p,pol);v=metrics(rows,pr);pairs=factual_pairs(rows,pr);grid.append({**pol,**v,**pairs})
    best=max((r for r in grid if r['wrongAnswers']<=1),key=lambda r:(r['correctAnswers'],r['bothCorrectAnswered'],-r['wrongAnswers'],r['support'],r['margin']))
    return {k:best[k] for k in ('support','margin')},grid

def parent(study):
    p=pathlib.Path(study)/'summary.json';require(0<p.stat().st_size<=2_000_000,'Invalid parent report');r=json.loads(p.read_text());require(r['experimental'] is True and r['productionReady'] is False and r['audit']==json.loads((DIR/'audit.json').read_text()),'Parent provenance mismatch');v=r['variants']['mlp'];require([m['seed'] for m in v['models']]==list(SEEDS) and all(m['variant']=='mlp' and m['file']==f'mlp-{m["seed"]}.npz' for m in v['models']),'Parent identity mismatch')
    return [load(pathlib.Path(study)/m['file'],m) for m in v['models']],v['models'],v['policy']

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--parent-study',type=pathlib.Path,required=True);a.add_argument('--output',type=pathlib.Path,required=True);args=a.parse_args();prior,new,audit=build();require(audit==json.loads((DIR/'transfer-audit.json').read_text()),'Pinned transfer audit mismatch');args.output.mkdir(parents=True,exist_ok=False)
    frozen,fmeta,oldpol=parent(args.parent_study)
    # Same prior training rows plus fresh factual training rows, repeated with a
    # declared weight 12. Repetition is weighting, not new independent examples.
    trainrows=prior['train']+prior['knowledgeTrain']+new['sourceTrain']*12;tr=prepare(trainrows,True);cal=prepare(new['sourceCalibration']);fit=[train(tr,'mlp',s) for s in SEEDS];meta=[save(args.output/f'mlp-{m["seed"]}.npz',m,t) for m,t in fit];models=[load(args.output/m['file'],m) for m in meta]
    report=dict(schema=1,experimental=True,productionReady=False,audit=audit,sourceWeight=12,trainingUniqueRows=len(prior['train'])+len(prior['knowledgeTrain'])+len(new['sourceTrain']),trainingRequestedRows=len(trainrows),trainingCandidateRows=len(tr),variants={});fitted={}
    for variant,mod,metadata in [('frozenLocked',frozen,fmeta),('frozenRecalibrated',frozen,fmeta),('sourceAdapted',models,meta)]:
        prop=proposal(mod,cal)
        if variant=='frozenLocked':policy,grid=oldpol,[]
        else:policy,grid=calibrate(new['sourceCalibration'],prop)
        fitted[variant]=(mod,policy);cp=apply(prop,policy);report['variants'][variant]=dict(models=metadata,policy=policy,grid=grid,calibration=metrics(new['sourceCalibration'],cp),calibrationPairs=factual_pairs(new['sourceCalibration'],cp))
        print('XSUS_GROUNDING_TRANSFER_LOCK '+json.dumps(dict(variant=variant,policy=policy,calibration=report['variants'][variant]['calibration'])),flush=True)
    # All policies locked before evaluating fresh five-topic factual challenge.
    parts={'sourceChallenge':new['sourceChallenge'],'firstFactualRetrospective':prior['factual'],'fictionalChallenge':prior['challenge']};prepared={k:prepare(r) for k,r in parts.items()};details={}
    report['candidateCoverage']={k:dict(answerable=sum(r['answer'] is not None for r in parts[k]),goldAvailable=sum(r['answer'] is not None and x['target']>=0 for r,x in zip(parts[k],v))) for k,v in prepared.items()}
    for variant,(m,policy) in fitted.items():
        pred={k:apply(proposal(m,v),policy) for k,v in prepared.items()};v=report['variants'][variant];v['results']={k:stats(parts[k],p) for k,p in pred.items()};v['sourcePairs']=factual_pairs(parts['sourceChallenge'],pred['sourceChallenge']);details[variant]=pred
        print('XSUS_GROUNDING_TRANSFER_RESULT '+json.dumps(dict(variant=variant,source=v['results']['sourceChallenge']['total'],retrospective=v['results']['firstFactualRetrospective']['total'],fictional=v['results']['fictionalChallenge']['total'],pairs=v['sourcePairs'])),flush=True)
    report['notes']='Follow-up designed after first factual failure. New source groups for fitting/calibration/challenge; six source training topics, four calibration topics and five challenge topics, each 3 languages. Same MLP architecture and optimizer, source training weight 12, fresh random starts. Calibration bound <=1 wrong answer over 36 correlated rows, not guarantee. No universal factual knowledge or production readiness. First factual and fictional tests retrospective for follow-up.'
    (args.output/'summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');(args.output/'predictions.json').write_text(json.dumps(details,indent=2,ensure_ascii=False)+'\n');print('XSUS_GROUNDING_TRANSFER_COMPLETE',flush=True)
if __name__=='__main__':main()
