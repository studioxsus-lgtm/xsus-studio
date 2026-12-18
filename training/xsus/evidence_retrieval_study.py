"""Replay VIII.29 closed-collection QASC retrieval with frozen QA checkpoint."""
import argparse,hashlib,json,tempfile,urllib.request
from pathlib import Path
import numpy as np
from grounding_data import require
from contextual_data import norm
from multilingual_semantic_data import manifest,qasc,describe,split_check
from multilingual_semantic_study import open_model
from multilingual_semantic_model import qa_scores
from natural_evidence_model import top_score
from scope_model import safe_save,safe_load,linear_shapes
from evidence_retrieval_model import FactIndex,FEATURES,fit_idf,corpus,fit_pairs,fact_id

def dump(p,v):p.write_text(json.dumps(v,indent=2,ensure_ascii=False,allow_nan=False)+'\n')
def load_sources(root):
    m=manifest()
    for f in m['files']:
        if not f['file'].endswith('.parquet'):continue
        b=(root/f['file']).read_bytes()
        require(len(b)==f['bytes'] and hashlib.sha256(b).hexdigest()==f['sha256'],'QASC source integrity')
    rows=qasc(root)
    split_check(rows,lambda r:[norm(r['question']),*[norm(x) for x in r['facts']]])
    require(describe(rows)==m['selection']['qasc'],'Pinned QASC selection')
    return rows
def download(root):
    for f in manifest()['files']:
        if not f['file'].endswith('.parquet'):continue
        with urllib.request.urlopen(f['url'],timeout=60) as response:b=response.read(f['bytes']+1)
        (root/f['file']).write_bytes(b)
def evaluate(index,m,h,head,rows,remove=False):
    results=[];requests=[]
    for r in rows:
        gold={fact_id(t) for t in r['facts']}
        x=index.result(r['question'],r['options'],head,exclude=gold if remove else ())
        require(x is not None,'No candidate pair')
        # All retrieval calls above receive question/options and shared fact bank only.
        pair=x['learned'];ids=set(index.fact_ids(pair))
        res=dict(id=r['id'],group=r['group'],split=r['split'],gold=r['gold'],removed=remove,exactPair=ids==gold,oneFact=bool(ids&gold),
            shortlistBoth=gold.issubset({index.ids[i] for i in x['shortlist']}),
            top5Exact=any(set(index.fact_ids(p))==gold for p in x['top5']),
            lexicalExact=set(index.fact_ids(x['lexical']))==gold,heuristicExact=set(index.fact_ids(x['heuristic']))==gold,
            retrievedFactIds=list(index.fact_ids(pair)),confidence=x['confidence'],retrievalMargin=x['margin'])
        results.append(res)
        requests.append(dict(question=r['question'],options=r['options'],language='en',passage=index.passage(pair)))
    sc,_=qa_scores(m,h,requests);pos=0
    for r,req in zip(results,requests):
        n=len(req['options']);choice,confidence,margin=top_score(sc['ensemble'][pos:pos+n]);pos+=n
        r.update(choice=choice,correct=choice==r['gold'],answerConfidence=confidence,answerMargin=margin,
                 jointCorrect=bool(r['exactPair'] and choice==r['gold'] and not remove),
                 # Product is a ranking score, not a calibrated probability.
                 gateScore=float(r['confidence']*confidence*np.sqrt(max(0.,r['retrievalMargin']*margin))))
    return results
def lock(cal,control):
    require(cal and control and all(x['split']=='calibration' and not x['removed'] for x in cal) and all(x['split']=='calibration' and x['removed'] for x in control),'Calibration partitions')
    vals=cal+control;wrong=[x['gateScore'] for x in vals if not x['jointCorrect']]
    # Strictly exceed largest calibration error. No challenge threshold tuning.
    return float(np.nextafter(max(wrong,default=0.),np.inf))
def summary(rows,threshold):
    n=len(rows);keys=('exactPair','oneFact','shortlistBoth','top5Exact','lexicalExact','heuristicExact','correct','jointCorrect')
    accepted=[r for r in rows if r['gateScore']>=threshold and r['retrievalMargin']>0 and r['answerMargin']>0]
    return dict(records=n,**{k:sum(r[k] for r in rows) for k in keys},
        strict=dict(accepted=len(accepted),correctSupported=sum(r['jointCorrect'] for r in accepted),wrongOrUnsupported=sum(not r['jointCorrect'] for r in accepted),abstained=n-len(accepted)))
def run(rows,parent,output):
    output.mkdir(parents=True,exist_ok=False)
    m,h,pol=open_model(parent)
    tr=[r for r in rows if r['split']=='train'];ca=[r for r in rows if r['split']=='calibration']
    idf=fit_idf(tr);idx=FactIndex(corpus(tr),m,idf)
    head,training=fit_pairs(idx,tr)
    print('FIT',json.dumps(training),flush=True)
    info=safe_save(output/'retriever.npz',{**head,'idf':idf})
    rebuilt=safe_load(output/'retriever.npz',info,{**linear_shapes(FEATURES),'idf':idf.shape})
    idf=rebuilt.pop('idf');head=rebuilt
    cidx=FactIndex(corpus(tr+ca),m,idf)
    cal=evaluate(cidx,m,h,head,ca);control=evaluate(cidx,m,h,head,ca,True)
    threshold=lock(cal,control)
    dump(output/'locked-policy.json',dict(threshold=threshold,gate='exact annotated pair and answer on calibration',productionReady=False))
    print('LOCK',threshold,json.dumps(summary(cal,threshold)),flush=True)
    report=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,training=training,
        retriever=info,parentCheckpointSha256=hashlib.sha256((parent/'checkpoint.json').read_bytes()).hexdigest(),
        sourceSelection=describe(rows),threshold=threshold,results={'calibration':summary(cal,threshold),'calibration-no-gold':summary(control,threshold)},
        corpusSizes={'train':len(idx.ids),'calibration':len(cidx.ids)})
    predictions={'calibration':cal,'calibration-no-gold':control}
    for official,key in [('train','reserved-train'),('validation','official-validation')]:
        held=[r for r in rows if r['split']=='challenge' and r['official']==official]
        bank=FactIndex(corpus(tr+ca+held),m,idf)
        report['corpusSizes'][key]=len(bank.ids)
        pred=evaluate(bank,m,h,head,held);bad=evaluate(bank,m,h,head,held,True)
        for k,rs in [(key,pred),(key+'-no-gold',bad)]:
            report['results'][k]=summary(rs,threshold);predictions[k]=rs
            print(k,json.dumps(report['results'][k]),flush=True)
    report['notes']='Closed retrieval against deduplicated annotated fact collections; no per-question oracle fact supplied. The bank includes held source facts, not held questions or labels. Alternative valid facts can be counted as unsupported, and gold removal is a diagnostic not independently annotated unanswerability. English only; no Belebele. No full QASC corpus or production claims.'
    dump(output/'summary.json',report);dump(output/'predictions.json',predictions)
def main():
    a=argparse.ArgumentParser();a.add_argument('--parent',required=True,type=Path);a.add_argument('--output',required=True,type=Path);a.add_argument('--root',type=Path);a.add_argument('--download',action='store_true');args=a.parse_args()
    require(bool(args.root)^args.download,'Select source')
    if args.download:
        with tempfile.TemporaryDirectory() as t:root=Path(t);download(root);rows=load_sources(root)
    else:rows=load_sources(args.root)
    run(rows,args.parent,args.output)
if __name__=='__main__':main()
