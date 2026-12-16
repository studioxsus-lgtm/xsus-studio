"""Offline answer recovery from registered frozen parents and learned rankers."""
import argparse
import json
import pathlib
import torch
from reasoning_data import require
from recovery import RANKER_SEEDS, MAX_CAL_WRONG, P_CUTOFFS, S_CUTOFFS, load_parents, load_ranker, extract, rank_scores, proposals, apply_policy


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--parent-study',type=pathlib.Path,required=True);p.add_argument('--study',type=pathlib.Path,required=True);p.add_argument('--passage',required=True);p.add_argument('--question',required=True);a=p.parse_args();torch.set_num_threads(4)
    path=a.study/'summary.json';require(0<path.stat().st_size<=4*1024*1024,'Invalid recovery summary size');r=json.loads(path.read_text());require(r['experimental'] is True and r['productionReady'] is False and r['calibrationMaxWrong']==MAX_CAL_WRONG,'Invalid recovery summary');parents,vocab,identity=load_parents(a.parent_study);require(r['parentIdentity']==identity,'Mismatched frozen parent study')
    grid=r['calibrationGrid'];expected=[(True,1.,1.)]+[(False,p,s) for p in P_CUTOFFS for s in S_CUTOFFS];require([(x['disabled'],x['probability'],x['support']) for x in grid]==expected,'Invalid policy grid');best=max((g for g in grid if g['wrongRecovered']<=MAX_CAL_WRONG),key=lambda g:(g['correctRecovered'],-g['wrongRecovered'],g['disabled'],g['probability'],g['support']));policy={k:best[k] for k in ('disabled','probability','support')};require(policy==r['policy'],'Recovery policy mismatch')
    rankers=[load_ranker(a.study/f'ranker-{s}.pt',r['rankerRuns'][str(s)]['checkpointSha256'],s,identity) for s in RANKER_SEEDS];rows=[dict(passage=a.passage,question=a.question)];items=extract(parents,vocab,rows);result=apply_policy(proposals(rows,items,rank_scores(rankers,items)),policy)[0];print(json.dumps({k:result[k] for k in ('answer','start','end','baseline','proposal','proposalScore','supportScore','recovered','votes')}|{'experimental':True,'productionReady':False,'policy':policy},ensure_ascii=False))


if __name__=='__main__':main()
