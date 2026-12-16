"""Follow-up context-grounded recovery using independent raw-text reader/verifier."""
import argparse
import hashlib
import io
import json
import pathlib
import re
import torch
from reasoning import Config,EvidencePointer,preprocess,vocabulary
from reasoning_data import digest,require
from reliability import assess,fit,save_checkpoint
from recovery import load_parents,extract,apply_policy,recovery_metrics,detailed,paired,P_CUTOFFS,S_CUTOFFS,MAX_CAL_WRONG
from context_recovery_data import DIR,build
from scale import atomic_write


def context_proposals(rows,frozen,context):
    require(len(rows)==len(frozen)==len(context),'Context alignment mismatch');out=[]
    for r,f,c in zip(rows,frozen,context):
        require(c['id']==r['id'],'Context row mismatch');b=f['candidates'][f['baseline']];raw=f['candidates'][f['rawBaseline']];p=dict(word=c['answer'],start=c['start'],end=c['end']);out.append(dict(id=r['id'],group=r['group'],task=r['task'],style=r['style'],passageLanguage=r['passageLanguage'],questionLanguage=r['questionLanguage'],passage=r['passage'],question=r['question'],reference=r['answer'],baseline=b,rawBaseline=raw,proposal=p,proposalScore=c['confidence'],supportScore=0. if c['supportScore'] is None else c['supportScore'],rankerExact=c['exact'],baselineExact=b['word']==r['answer'],votes=[f['candidates'][k]['word'] for k in f['votes']]))
    return out


def context_details(rows):
    return {**detailed(rows),'unseenStyle':recovery_metrics([r for r in rows if r['style']==6]),'style5':recovery_metrics([r for r in rows if r['style']==5])}


def choose_context(rows):
    require(rows and all(r['id'].startswith('v6b-calibration-') for r in rows),'Only independent context calibration can fit policy');grid=[]
    for disabled,p,s in [(True,1.,1.)]+[(False,p,s) for p in P_CUTOFFS for s in S_CUTOFFS]:
        policy=dict(disabled=disabled,probability=p,support=s);m=recovery_metrics(apply_policy(rows,policy));grid.append({**policy,**m})
    feasible=[g for g in grid if g['wrongRecovered']<=MAX_CAL_WRONG];best=max(feasible,key=lambda g:(g['correctRecovered'],-g['wrongRecovered'],g['disabled'],g['probability'],g['support']));return {k:best[k] for k in ('disabled','probability','support')},grid


def choose_context_strict(grid):
    # Exploratory follow-up fixed after initial context result was inspected. Fit only
    # on calibration grid; do not treat fresh challenge as untouched for this variant.
    require([(r['disabled'],r['probability'],r['support']) for r in grid]==[(True,1.,1.)]+[(False,p,s) for p in P_CUTOFFS for s in S_CUTOFFS],'Invalid context calibration grid')
    best=max((r for r in grid if r['wrongRecovered']<=MAX_CAL_WRONG and (r['disabled'] or r['support']>=.05)),key=lambda r:(r['correctRecovered'],-r['wrongRecovered'],r['disabled'],r['probability'],r['support']))
    return {k:best[k] for k in ('disabled','probability','support')}


def load_context(path,sha,role):
    path=pathlib.Path(path);require(role in ('reader','verifier') and isinstance(sha,str) and re.fullmatch(r'[0-9a-f]{64}',sha) and 0<path.stat().st_size<=16*1024*1024,'Invalid context checkpoint identity');raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==sha,'Context checksum mismatch');s=torch.load(io.BytesIO(raw),map_location='cpu',weights_only=True);require(s['schema']==1 and s['experimental'] is True and s['productionReady'] is False and s['role']==role and s['training']['role']==role and s['audit']==json.loads((DIR/'context-audit.json').read_text()),'Context provenance mismatch');cfg=Config(**s['config']);v=s['vocab'];require(cfg.graph and len(v)==cfg.vocab and v[:2]==['<pad>','<unk>'] and len(set(v))==len(v) and v[2:]==sorted(v[2:]) and digest(v)==s['vocabSha256'],'Invalid context vocabulary');m=EvidencePointer(cfg);expected=m.state_dict();ws=s['model'];require(set(ws)==set(expected) and all(isinstance(w,torch.Tensor) and w.dtype==expected[k].dtype and w.shape==expected[k].shape and torch.isfinite(w).all() for k,w in ws.items()),'Invalid context tensors');m.load_state_dict(ws,strict=True);m.eval();return m,v


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--parent-study',type=pathlib.Path,required=True);p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--epochs',type=int,default=20);p.add_argument('--threads',type=int,default=4);a=p.parse_args();torch.set_num_threads(a.threads);parts,audit=build();require(audit==json.loads((DIR/'context-audit.json').read_text()),'Pinned context audit mismatch');frozen,fv,identity=load_parents(a.parent_study);v=vocabulary(parts['train']);items=preprocess(parts['train'],v);print('XSUS_CONTEXT_DATA '+json.dumps(dict(vocab=len(v),audit=audit)),flush=True);require(not a.output.exists(),'Use a new output directory');a.output.mkdir(parents=True)
    reader,rt=fit(items,v,'reader',62,a.epochs,a.threads);verifier,vt=fit(items,v,'verifier',1062,a.epochs,a.threads);rs=save_checkpoint(a.output/'context-reader.pt',reader,v,rt,audit);vs=save_checkpoint(a.output/'context-verifier.pt',verifier,v,vt,audit)
    def evaluate(k):
        rows=parts[k];return context_proposals(rows,extract(frozen,fv,rows),assess(reader,verifier,rows,preprocess(rows,v)))
    cal=evaluate('calibration');policy,grid=choose_context(cal);strict=choose_context_strict(grid);print('XSUS_CONTEXT_POLICY '+json.dumps(dict(policy=policy,strictPolicy=strict,calibration=recovery_metrics(apply_policy(cal,policy)),strictCalibration=recovery_metrics(apply_policy(cal,strict)))),flush=True);reports={};predictions={}
    for k in ('challenge','counterfactual','firstChallenge'):
        p=evaluate(k);b=apply_policy(p,dict(disabled=True,probability=1.,support=1.));r=apply_policy(p,policy);sr=apply_policy(p,strict);predictions[k]=dict(baseline=b,context=r,strictContext=sr);reports[k]=dict(baseline=context_details(b),context=context_details(r),strictContext=context_details(sr),standaloneContextExact=sum(x['rankerExact'] for x in p),standaloneContextAnswerableExact=sum(x['rankerExact'] and x['reference'] is not None for x in p),standaloneContextWrongNonNull=sum(x['proposal']['word'] is not None and not x['rankerExact'] for x in p))
    pairs={k:paired(predictions['challenge'][k],predictions['counterfactual'][k]) for k in ('baseline','context','strictContext')};report=dict(experimental=True,productionReady=False,backend='cpu',torchVersion=torch.__version__,audit=audit,parentIdentity=identity,vocabSize=len(v),vocabSha256=digest(v),readerTraining=rt,verifierTraining=vt,readerSha256=rs,verifierSha256=vs,policy=policy,strictPolicy=strict,strictExploratory=True,calibrationMaxWrong=MAX_CAL_WRONG,calibrationGrid=grid,reports=reports,paired=pairs,notes='Follow-up prompted by first ranker failure. New context reader/verifier start from independent random weights and train on raw passage/question, on previous training plus fresh isolated supplement. Context pair has one seed per role, no multi-seed robustness claim. Policy calibrated only on new separate worlds, never replaces accepted frozen baseline. First challenge retrospective, fresh challenge held out for primary policy. Strict support-positive variant was specified after inspecting primary challenge, so exploratory only; it is selected on calibration without challenge-score selection. Synthetic claims only. No public promotion.')
    for name,val in [('summary.json',report),('report.json',{**report,'calibration':cal,'predictions':predictions})]:atomic_write(a.output/name,lambda f:f.write((json.dumps(val,ensure_ascii=False,indent=2)+'\n').encode()))
    print('XSUS_CONTEXT_RESULT '+json.dumps(dict(challenge=reports['challenge'],firstChallenge=reports['firstChallenge'],paired=pairs,policy=policy,strictPolicy=strict)),flush=True);print('XSUS_CONTEXT_COMPLETE',flush=True)


if __name__=='__main__':main()
