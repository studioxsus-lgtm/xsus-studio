"""Offline-only contextual candidate-document retrieval. No answer generation."""
import argparse
import json
import pathlib
import numpy as np
from contextual_data import DIR,LANGS,audit
from contextual_encoder import SEEDS,load
from contextual_eval import Similarity,load_binary,binary_predict,THRESHOLDS,MARGINS
from grounding_data import require
def open_study(fitdir,evaldir,variant):
    require(variant in ('parallel','adapted','scratch','hybrid'),'Experimental learned variant')
    p=fitdir/'fit.json';q=evaldir/'summary.json';require(0<p.stat().st_size<=100000 and 0<q.stat().st_size<=2_000_000,'Report bounds')
    f=json.loads(p.read_text());e=json.loads(q.read_text());a=audit();require(f['schema']==e['schema']==1 and f['audit']==e['audit']==a and e['fit']==f and f['experimental'] is True and e['experimental'] is True and f['productionReady'] is False and e['productionReady'] is False,'Study provenance')
    v=e['variants'][variant];kind='adapted' if variant=='hybrid' else variant
    ms=[load(fitdir/f'{kind}-{s}.npz',f['models'][f'{kind}-{s}']) for s in SEEDS];m=load_binary(evaldir/v['retrievalVerifier']['file'],v['retrievalVerifier']);pol=v['policy']
    require(set(pol)=={'threshold','margin'} and pol['threshold'] in THRESHOLDS and pol['margin'] in MARGINS,'Invalid policy')
    return Similarity(ms,variant),m,pol
def predict(engine,vm,policy,question,language,documents):
    require(isinstance(question,str) and 0<len(question)<=500 and language in LANGS and isinstance(documents,list) and 2<=len(documents)<=32,'Input bounds')
    require(all(isinstance(d,dict) and set(d)=={'id','language','text'} and isinstance(d['id'],str) and 0<len(d['id'])<=100 and d['language'] in LANGS and isinstance(d['text'],str) and 0<len(d['text'])<=1000 for d in documents),'Document format')
    require(len({d['id'] for d in documents})==len(documents) and len({d['language'] for d in documents})==1,'Candidate pool must use unique IDs and one language')
    docs=[d['text'] for d in documents];s=engine.matrix([question],docs)[0];lex=engine.lexical([question],docs)[0];o=np.argsort(-s,kind='stable');top=int(o[0]);margin=float(s[top]-s[o[1]])
    feat=[float(s[top]),margin,float(s[top]-s.mean()),float(s.std()),float(lex[top]),float(lex[top]-np.max(np.delete(lex,top))),float(language==documents[top]['language']),min(len(question),200)/200,min(len(docs[top]),500)/500]
    verification=float(binary_predict(vm,[feat])[0]);accept=verification>=policy['threshold'] and margin>=policy['margin']
    return dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,candidateEvidence=documents[top] if accept else None,score=float(s[top]),margin=margin,verification=verification,reason='experimental-candidate' if accept else 'below-locked-policy')
def main():
 a=argparse.ArgumentParser(description=__doc__);a.add_argument('--fit',type=pathlib.Path,required=True);a.add_argument('--study',type=pathlib.Path,required=True);a.add_argument('--variant',required=True);a.add_argument('--question',required=True);a.add_argument('--language',choices=LANGS,required=True);a.add_argument('--documents',type=pathlib.Path,required=True);args=a.parse_args();require(0<args.documents.stat().st_size<=50_000,'Candidate file bounds');engine,m,p=open_study(args.fit,args.study,args.variant);print(json.dumps(predict(engine,m,p,args.question,args.language,json.loads(args.documents.read_text())),ensure_ascii=False,indent=2))
if __name__=='__main__':main()
