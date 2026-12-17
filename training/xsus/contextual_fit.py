"""Fit VIII.21 multilingual encoders; no evaluation text enters the optimizer."""
import argparse
import json
from pathlib import Path
from contextual_data import DIR,parallel,evidence,audit
from contextual_encoder import SEEDS,init,train_parallel,train_evidence,save,load
from grounding_data import require
def main():
 a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=Path,required=True);args=a.parse_args();a0=audit();require(a0==json.loads((DIR/'audit.json').read_text()),'Pinned corpus mismatch');args.output.mkdir(parents=True,exist_ok=False)
 p,_=parallel();e=evidence();tr=[{**r,'split':'parallelTrain'} for r in p['parallelTrain']];topics=[{**t,'fitSplit':'evidenceTrain'} for t in e['evidenceTrain']]
 report=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,audit=a0,models={})
 for seed in SEEDS:
    m=init(seed);base=train_parallel(m,tr,seed);key=f'parallel-{seed}';report['models'][key]={**save(args.output/(key+'.npz'),m),'training':base,'seed':seed};print('XSUS_CONTEXTUAL_PARALLEL '+json.dumps({'seed':seed,**base}),flush=True)
    ad=train_evidence(m,topics,seed);key=f'adapted-{seed}';report['models'][key]={**save(args.output/(key+'.npz'),m),'training':ad,'seed':seed};print('XSUS_CONTEXTUAL_ADAPTED '+json.dumps({'seed':seed,**ad}),flush=True)
    scratch=init(seed);st=train_evidence(scratch,topics,seed);key=f'scratch-{seed}';report['models'][key]={**save(args.output/(key+'.npz'),scratch),'training':st,'seed':seed};print('XSUS_CONTEXTUAL_SCRATCH '+json.dumps({'seed':seed,**st}),flush=True)
 (args.output/'fit.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');print('XSUS_CONTEXTUAL_FIT_COMPLETE',flush=True)
if __name__=='__main__':main()
