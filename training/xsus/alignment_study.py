"""VIII.24 training, locked calibration, fresh evaluation and checkpoint audit."""
import argparse,collections,hashlib,json
from pathlib import Path
import numpy as np
from grounding_data import require
from alignment_data import splits,group_folds,make_rows,audit
from alignment_model import (SENT_DIM,Q_DIM,CLAIM_DIM,train_ranker,FeatureBank,fit_head,score,save_head,load_head)
from scope_study import calibrate,report_metrics,prediction_records

VARIANTS_Q=('answerability',)
VARIANTS_C=('span-presence','alignment-only','rank-augmented','joint-answerability')
def labels(rows):return np.asarray([r['label'] for r in rows],np.int32)
def dump(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def pair_indices(rows):
    by=collections.defaultdict(list)
    for i,r in enumerate(rows):
        if r['kind'] in ('human-supported','annotated-other-answer','authored-supported','authored-rival'):
            by[(r['question'],r['passage'])].append(i)
    pairs=[]
    for ix in by.values():
        ps=[i for i in ix if rows[i]['label']==1];ns=[i for i in ix if rows[i]['label']==0]
        pairs.extend((a,b) for a in ps for b in ns if rows[a]['answer']!=rows[b]['answer'])
    return pairs

def fit_pair(rows,x):
    pairs=pair_indices(rows);require(pairs,'Contrastive training pairs')
    delta=np.asarray([x[a]-x[b] for a,b in pairs],np.float32)
    return fit_head(np.concatenate([delta,-delta]),np.concatenate([np.ones(len(delta)),np.zeros(len(delta))])),len(pairs)
def pair_accuracy(rows,p):
    pairs=pair_indices(rows);wins=sum(float(p[a]>p[b])+0.5*float(p[a]==p[b]) for a,b in pairs)
    return dict(pairs=len(pairs),winsWithHalfTies=wins,accuracy=wins/len(pairs) if pairs else None)

def fit_train(records):
    folds=group_folds(records);qq=[];cc=[];qx=[];cx=[];fold_reports=[]
    for j,hold in enumerate(folds):
        fit=[r for i,f in enumerate(folds) if i!=j for r in f]
        require(not ({r['group'] for r in fit}&{r['group'] for r in hold}),'OOF leakage')
        ranker,info=train_ranker(fit);bank=FeatureBank(ranker)
        # Construct negative documents within the held fold only, never from
        # the ranker's training input. New headers must see OOF features.
        q,c=make_rows(hold,'train')
        qq.extend(q);cc.extend(c);qx.append(bank.qfeatures(q));x,_=bank.cfeatures(c);cx.append(x)
        fold_reports.append(dict(index=j,fitGroups=sorted({r['group'] for r in fit}),heldGroups=sorted({r['group'] for r in hold}),ranker=info,questionRows=len(q),claimRows=len(c)))
    qx=np.concatenate(qx);cx=np.concatenate(cx)
    qa=fit_head(qx,labels(qq));alignment=fit_head(cx,labels(cc));pair,n=fit_pair(cc,cx)
    ranker,info=train_ranker(records)
    return dict(ranker=ranker,qa=qa,alignment=alignment,pair=pair),dict(folds=fold_reports,finalSentence=info,answerabilityRecords=len(qq),answerabilityPositive=int(labels(qq).sum()),alignmentRecords=len(cc),alignmentPositive=int(labels(cc).sum()),contrastivePairs=n)
def evaluate_scores(model,records,mode):
    q,c=make_rows(records,mode);bank=FeatureBank(model['ranker'])
    qp=score(model['qa'],bank.qfeatures(q));cx,eligible=bank.cfeatures(c)
    ap=score(model['alignment'],cx);rp=score(model['pair'],cx)
    # Pair head provides a relative ranking logit; blend remains heuristic,
    # not a probability. Calibration is on disjoint articles.
    aug=.75*ap+.25*rp
    candidate_q=score(model['qa'],bank.qfeatures(c))
    return q,c,dict(answerability=qp),{'span-presence':eligible.astype(np.float32),'alignment-only':ap,'rank-augmented':aug,'joint-answerability':np.minimum(aug,candidate_q)},eligible

def save(directory,model,training,locked,source_audit):
    idf,ranker=model['ranker'];dump(directory/'idf.json',idf)
    heads={k:save_head(directory,k,m) for k,m in [('sentence',ranker),('answerability',model['qa']),('alignment',model['alignment']),('pair',model['pair'])]}
    meta=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,idf=dict(file='idf.json',sha256=sha(directory/'idf.json'),terms=len(idf)),heads=heads,training=training,policies=locked,audit=source_audit)
    dump(directory/'checkpoint.json',meta)
    return meta
def open_model(directory):
    meta=json.loads((directory/'checkpoint.json').read_text())
    require(meta['schema']==1 and meta['experimental'] is True and meta['productionReady'] is False and meta['sourceTruthVerified'] is False,'Experimental checkpoint')
    path=directory/'idf.json';require(path.stat().st_size<=2_000_000 and sha(path)==meta['idf']['sha256'] and meta['idf']['file']=='idf.json','IDF checksum')
    idf=json.loads(path.read_text());require(len(idf)==meta['idf']['terms'] and 0<len(idf)<=100000 and all(isinstance(k,str) and 0<len(k)<=2000 and type(v) in (float,int) and np.isfinite(v) and 1<=v<=30 for k,v in idf.items()),'IDF bounds')
    models={n:load_head(directory,n,meta['heads'][n],d) for n,d in [('sentence',SENT_DIM),('answerability',Q_DIM),('alignment',CLAIM_DIM),('pair',CLAIM_DIM)]}
    locks=meta['policies']
    require(set(locks)=={'qa','claim'} and set(locks['qa'])==set(VARIANTS_Q) and set(locks['claim'])==set(VARIANTS_C),'Policy variants')
    require(all(type(l[t]) in (float,int) and 0<=l[t]<=1.01 for part in locks.values() for l in part.values() for t in ('strict','diagnostic')),'Policy thresholds')
    return dict(ranker=(idf,models['sentence']),qa=models['answerability'],alignment=models['alignment'],pair=models['pair']),locks

def calibrate_all(model,records):
    q,c,qp,cp,eligible=evaluate_scores(model,records,'calibration');allq=np.ones(len(q),bool)
    locks={'qa':{k:calibrate(q,p,allq,'label') for k,p in qp.items()},'claim':{k:calibrate(c,p,eligible,'label') for k,p in cp.items()}}
    return locks,(q,c,qp,cp,eligible)
def evaluate_partition(value,locks,mode):
    q,c,qp,cp,elig=value;qq=np.ones(len(q),bool);reports={};preds={}
    for task,rows,probs,eligible in [('qa',q,qp,qq),('claim',c,cp,elig)]:
        reports[task]={};preds[task]={}
        for v,p in probs.items():
            lock=locks[task][v];r=report_metrics(rows,p,eligible,'label',lock,['kind','source','language'])
            if task=='claim':r['candidatePairRanking']=pair_accuracy(rows,p)
            reports[task][v]=r;preds[task][v]=prediction_records(rows,p,eligible,'label',lock)
            def concise(m):return {k:m[k] for k in ('correctAccepted','wrongAccepted','positiveCoverage','negativeAcceptance')}
            row=dict(split=mode,task=task,variant=v,records=r['records'],positive=r['positive'],negative=r['negative'],auc=r['auc'],raw=concise(r['rawAtHalf']),strict=concise(r['strict']),diagnostic=concise(r['diagnostic']))
            if task=='claim':row['candidatePairRanking']=r['candidatePairRanking']
            row['byKind']={k:dict(records=m['records'],positive=m['positive'],negative=m['negative'],strict=concise(m['strict']),raw=concise(m['rawAtHalf'])) for k,m in r['byKind'].items()}
            print('XSUS_ALIGNMENT_RESULT '+json.dumps(row,allow_nan=False),flush=True)
    return reports,preds

def predict(state,question,passage,answer=None):
    model,locks=state;bank=FeatureBank(model['ranker']);q=bank.query(question,passage)[3]
    qa=float(score(model['qa'],q[None,:])[0])
    result=dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,answerability=dict(score=qa,eligibleForReview=bool(qa>=locks['qa']['answerability']['strict'])),claim=None)
    if answer is not None:
        x,e=bank.candidate(question,passage,answer);x=x[None,:]
        a=float(score(model['alignment'],x)[0]);p=float(score(model['pair'],x)[0]);joint=min(.75*a+.25*p,qa)
        result['claim']=dict(score=joint,exactSentenceSpan=bool(e),supportedCandidateForReview=answer if e and joint>=locks['claim']['joint-answerability']['strict'] else None,decision='review-only' if e and joint>=locks['claim']['joint-answerability']['strict'] else 'abstain')
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=False)
    parts=splits();source_audit=audit(parts)
    model,tr=fit_train(parts['train']);print('XSUS_ALIGNMENT_FIT '+json.dumps({k:v for k,v in tr.items() if k!='folds'}),flush=True)
    locked,cal=calibrate_all(model,parts['calibration'])
    dump(args.output/'locked-policies.json',locked)
    print('XSUS_ALIGNMENT_LOCK '+json.dumps({k:{n:{x:l[x] for x in ('strict','diagnostic')} for n,l in ls.items()} for k,ls in locked.items()}),flush=True)
    checkpoint=save(args.output,model,tr,locked,source_audit)
    # Checkpoint re-open verifies all tensors and IDF before scoring.
    reopened=open_model(args.output);model=reopened[0]
    report=dict(checkpoint=checkpoint,partitions={},notes='All new heads CPU fitted; no external model API or pretrained weights. Strict maximises true accepts with zero false accepts in calibration only. Secondary diagnostic allows <=2% false acceptance on calibration only. Old challenge/SQ are regression; fresh source-disjoint EN/FR, French negatives constructed. Pair scores are not probabilities; support of an answer in a document is not real-world truth.')
    predictions={};report['partitions']['calibration'],predictions['calibration']=evaluate_partition(cal,locked,'calibration')
    for split in ('challenge','sqChallenge','freshChallenge'):
        # No challenge scores before the locks and checkpoint are written.
        v=evaluate_scores(model,parts[split],split)
        report['partitions'][split],predictions[split]=evaluate_partition(v,locked,split)
        if split=='freshChallenge':
            row=v[1][0];actual=predict(reopened,row['question'],row['passage'],row['answer'])
            expected=float(v[3]['joint-answerability'][0]);require(abs(actual['claim']['score']-expected)<1e-5,'Runtime score drift')
            require(actual['generatedAnswer'] is None and not actual['productionReady'] and not actual['sourceTruthVerified'],'No generated answer')
            dump(args.output/'runtime.json',actual)
    dump(args.output/'summary.json',report);dump(args.output/'predictions.json',predictions)
    print('XSUS_ALIGNMENT_STUDY_COMPLETE',flush=True)
if __name__=='__main__':main()
