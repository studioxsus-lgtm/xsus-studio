"""Train baseline and expanded corpora from scratch against the same frozen evaluation."""
import argparse
import json
import pathlib
from corpus import ROOT, build
from scale import Config, atomic_write, digest, load_dataset, require, run


def compact(report):
    g=report['generatedEvaluation']
    return {k:report[k] for k in ('identity','trainingRecords','evaluationRecords','trainingTokens','trainingWindows','parameters','completedEpochs','steps','trainingLoss','baselineEvaluation','evaluation','checkpointSha256')} | {'generatedEvaluation':{k:g[k] for k in ('metric','records','exact','invalidUtf8','meanWordF1','languages','fluencyVerified','factualAccuracyVerified')},'examples':[{k:r[k] for k in ('id','language','prompt','reference','text','wordF1','invalidUtf8')} for r in g['samples'] if r['id'] in ('eval-001','eval-004','eval-007')]}


def comparison(old,new,audit):
    require(old['evaluationRecords']==new['evaluationRecords']==audit['evaluation']['records'],'Evaluation count changed')
    require(old['evaluation']['bytes']==new['evaluation']['bytes']==audit['evaluation']['utf8Bytes'],'Evaluation byte count changed')
    require(old['parameters']==new['parameters'],'Model parameter counts differ')
    require(old['identity']['config']==new['identity']['config'] and old['identity']['plan']==new['identity']['plan'],'Training settings differ')
    def delta(a,b):
        return {'baseline':a,'expanded':b,'relativeChangePct':100*(b-a)/a if a else None}
    return dict(experimental=True,productionReady=False,method='Same held-out records, architecture, seed, optimizer and epochs; independently fitted training-only tokenizers and different token/optimizer-step counts. Bits per UTF-8 byte is the primary descriptive comparison, not a controlled equal-compute ablation.',evaluationSha256=audit['evaluationSha256'],datasetAudit=audit,baseline=compact(old),expanded=compact(new),changes=dict(bitsPerByte=delta(old['evaluation']['bitsPerByte'],new['evaluation']['bitsPerByte']),meanWordF1=delta(old['generatedEvaluation']['meanWordF1'],new['generatedEvaluation']['meanWordF1']),exact=dict(baseline=old['generatedEvaluation']['exact'],expanded=new['generatedEvaluation']['exact']),byLanguage={lang:delta(old['evaluation']['languages'][lang]['bitsPerByte'],new['evaluation']['languages'][lang]['bitsPerByte']) for lang in ('sq','en','fr')}))


def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--output',type=pathlib.Path,required=True); p.add_argument('--epochs',type=int,default=12); a=p.parse_args()
    require(not a.output.exists(),'Use a new experiment output directory')
    base_path=ROOT/'data/xsus-progressive-corpus.json'; manifest=ROOT/'data/xsus-corpus-v2/manifest.json'
    old=load_dataset(base_path); raw,audit=build(manifest,base_path); new={k:raw[k] for k in ('training','evaluation')}
    require(old['evaluation']==new['evaluation'] and digest(old['evaluation'])==audit['evaluationSha256'],'Evaluation was not frozen')
    cfg=Config(); plan=dict(epochs=a.epochs,batch=8,lr=0.003,seed=42,device='cpu',precision='fp32',threads=2)
    a.output.mkdir(parents=True); print('BASELINE',flush=True); x=run(old,cfg,plan,a.output/'baseline'); print('EXPANDED',flush=True); y=run(new,cfg,plan,a.output/'expanded')
    report=comparison(x,y,audit); atomic_write(a.output/'comparison.json',lambda f:f.write((json.dumps(report,ensure_ascii=False,indent=2)+'\n').encode())); print('XSUS_CORPUS_COMPARISON '+json.dumps(report['changes']),flush=True)


if __name__=='__main__': main()
