"""Experimental, offline document and claim diagnostics. Never generates answers."""
import argparse
import json
from pathlib import Path
import numpy as np
from contextual_eval import load_binary,binary_predict
from domain_data import LANGS,audit,DIR
from domain_eval import (VARIANTS,THRESHOLDS,MARGINS,PAIR_THRESHOLDS,Bank,load_models,sentence_scores)
from grounding_data import require
def open_study(fitdir,evaldir,variant):
    require(variant in VARIANTS,'Unknown variant')
    p=fitdir/'fit.json';q=evaldir/'summary.json'
    require(0<p.stat().st_size<=100000 and 0<q.stat().st_size<=1000000,'Report bounds')
    f=json.loads(p.read_text());e=json.loads(q.read_text())
    require(e['schema']==1 and e['audit']==f['audit']==audit()==json.loads((DIR/'audit.json').read_text()) and e['fit']==f and e['experimental'] is True and e['productionReady'] is False,'Study provenance')
    models,relation=load_models(fitdir,f);ranker=load_binary(evaldir/e['ranker']['file'],e['ranker'])
    v=e['variants'][variant];vm=load_binary(evaldir/v['retrievalVerifier']['file'],v['retrievalVerifier']);cm=load_binary(evaldir/v['claimVerifier']['file'],v['claimVerifier'])
    policy=v['policy'];pt=v['claimThreshold']
    require(set(policy)=={'threshold','margin'} and policy['threshold'] in THRESHOLDS and policy['margin'] in MARGINS and pt in PAIR_THRESHOLDS,'Policy contract')
    return models,relation,ranker,vm,cm,policy,pt,variant

def predict(study,question,language,documents,answer=None):
    models,relation,ranker,vm,cm,policy,pt,variant=study
    require(isinstance(question,str) and 0<len(question)<=500 and question.strip() and language in LANGS,'Question bounds')
    # This runtime intentionally enforces the study's 3–4 candidates and two
    # sentences each; changing candidate count/format invalidates calibration.
    require(isinstance(documents,list) and len(documents) in (3,4),'Evaluated candidate counts only')
    for d in documents:
        require(isinstance(d,dict) and set(d)=={'id','language','sentences'} and isinstance(d['id'],str) and 0<len(d['id'])<=160 and d['language'] in LANGS and isinstance(d['sentences'],list) and len(d['sentences'])==2 and all(isinstance(s,str) and 0<len(s)<=1000 and s.strip() for s in d['sentences']),'Document format')
    require(len({d['id'] for d in documents})==len(documents) and len({d['language'] for d in documents})==1,'Unique IDs and one document language')
    require(answer is None or isinstance(answer,str) and 0<len(answer)<=120 and answer.strip(),'Proposed answer bounds')
    texts=[question,*[s for d in documents for s in d['sentences']]]
    if answer is not None:texts.append(answer)
    bank=Bank(texts,models,relation);n=len(documents);q=np.repeat(bank.index[question],n*2);s=bank.ix(texts[1:1+n*2]).reshape(n,2)
    fs=bank.similarities(q,s.reshape(-1)).reshape(1,n,2,-1)
    ss=sentence_scores(fs,variant,ranker)[0];ds=ss.max(axis=1);order=sorted(range(n),key=lambda j:(-float(ds[j]),j));j,j2=order[:2];best=int(ss[j].argmax());other=1-best;score=float(ds[j]);margin=score-float(ds[j2]);same=float(language==documents[j]['language'])
    rf=[score,margin,float(ds.mean()),float(ds.std()),float(ss[j,other]),*map(float,fs[0,j,best]),same];prob=float(binary_predict(vm,[rf])[0]);accept=prob>=policy['threshold'] and margin>=policy['margin']
    candidate=documents[j] if accept else None
    claim=None
    if answer is not None:
        a=[bank.index[answer]]*2;si=[int(s[j,best]),int(s[j,other])]
        sim=bank.similarities(a,si);exact=bank.exact(a,si)
        cf=[*map(float,fs[0,j,best]),*map(float,fs[0,j,other]),float(ss[j,best]),float(ss[j,other]),*map(float,sim[0]),*map(float,sim[1]),*map(float,exact),same]
        cp=float(binary_predict(cm,[cf])[0])
        claim=dict(proposal=answer,rawProbability=cp,acceptedForReview=bool(accept and cp>=pt),reason='experimental-candidate-only' if accept and cp>=pt else 'abstained')
    return dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,variant=variant,candidateEvidence=candidate,retrievalProbability=prob,score=score,margin=margin,claimDiagnostic=claim,reason='experimental-candidate-only' if accept else 'below-locked-policy')
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--fit',required=True,type=Path);a.add_argument('--study',required=True,type=Path);a.add_argument('--variant',choices=VARIANTS,default='hybrid');a.add_argument('--question',required=True);a.add_argument('--language',choices=LANGS,required=True);a.add_argument('--documents',type=Path,required=True);a.add_argument('--proposed-answer');args=a.parse_args()
    require(0<args.documents.stat().st_size<=50_000,'Document file bounds')
    result=predict(open_study(args.fit,args.study,args.variant),args.question,args.language,json.loads(args.documents.read_text()),args.proposed_answer)
    print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
