"""Offline context recovery; preserves accepted parent answer and applies registered gate."""
import argparse
import json
import pathlib
import torch
from reasoning import preprocess
from reasoning_data import require
from reliability import assess
from recovery import load_parents,extract,apply_policy,P_CUTOFFS,S_CUTOFFS,MAX_CAL_WRONG
from context_recovery import load_context,context_proposals,choose_context_strict


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--parent-study',type=pathlib.Path,required=True);p.add_argument('--study',type=pathlib.Path,required=True);p.add_argument('--passage',required=True);p.add_argument('--question',required=True);p.add_argument('--policy',choices=('primary','strict'),default='primary');a=p.parse_args();torch.set_num_threads(4)
    path=a.study/'summary.json';require(0<path.stat().st_size<=4*1024*1024,'Invalid context summary size');r=json.loads(path.read_text());require(r['experimental'] is True and r['productionReady'] is False and r['calibrationMaxWrong']==MAX_CAL_WRONG,'Invalid context study');parents,fv,identity=load_parents(a.parent_study);require(r['parentIdentity']==identity,'Mismatched frozen parent study');grid=r['calibrationGrid'];expected=[(True,1.,1.)]+[(False,p,s) for p in P_CUTOFFS for s in S_CUTOFFS];require([(x['disabled'],x['probability'],x['support']) for x in grid]==expected,'Invalid context policy grid');best=max((g for g in grid if g['wrongRecovered']<=MAX_CAL_WRONG),key=lambda g:(g['correctRecovered'],-g['wrongRecovered'],g['disabled'],g['probability'],g['support']));policy={k:best[k] for k in ('disabled','probability','support')};require(policy==r['policy'],'Context policy mismatch');strict=choose_context_strict(grid);require(strict==r['strictPolicy'] and r['strictExploratory'] is True,'Strict diagnostic policy mismatch');policy=strict if a.policy=='strict' else policy
    reader,v=load_context(a.study/'context-reader.pt',r['readerSha256'],'reader');verifier,w=load_context(a.study/'context-verifier.pt',r['verifierSha256'],'verifier');require(v==w,'Context vocabulary mismatch');rows=[dict(id='inference',group='inference',task='inference',style=-1,passageLanguage='unknown',questionLanguage='unknown',passage=a.passage,question=a.question,answer=None)];pred=apply_policy(context_proposals(rows,extract(parents,fv,rows),assess(reader,verifier,rows,preprocess(rows,v))),policy)[0];print(json.dumps({k:pred[k] for k in ('answer','start','end','baseline','proposal','proposalScore','supportScore','recovered','votes')}|{'experimental':True,'productionReady':False,'policy':policy,'strictExploratory':a.policy=='strict'},ensure_ascii=False))


if __name__=='__main__':main()
