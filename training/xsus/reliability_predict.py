"""Offline paired reader/verifier inference with registered study checkpoints."""
import argparse
import json
import pathlib
from reliability import SEEDS, THRESHOLDS, load_checkpoint, predict_pair
from reasoning_data import require


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--study',type=pathlib.Path,required=True);p.add_argument('--seed',type=int,choices=SEEDS,required=True);p.add_argument('--passage',required=True);p.add_argument('--question',required=True);a=p.parse_args()
    summary=a.study/'summary.json';require(summary.stat().st_size<=4*1024*1024,'Study summary size limit');r=json.loads(summary.read_text());require(r['experimental'] is True and r['productionReady'] is False,'Invalid study');run=r['runs'][str(a.seed)];t=run['threshold'];grid=run['calibrationGrid'];require(t in THRESHOLDS and [x['threshold'] for x in grid]==list(THRESHOLDS) and t==max(grid,key=lambda m:(m['balancedExact'],-m['falseAnswers'],-m['threshold']))['threshold'],'Invalid policy grid')
    reader,v=load_checkpoint(a.study/f'reader-{a.seed}.pt',run['readerSha256'],'reader'); verifier,w=load_checkpoint(a.study/f'verifier-{a.seed}.pt',run['verifierSha256'],'verifier');require(v==w,'Mismatched reader/verifier vocabularies');print(json.dumps(predict_pair(reader,verifier,v,a.passage,a.question,t),ensure_ascii=False))


if __name__=='__main__':main()
