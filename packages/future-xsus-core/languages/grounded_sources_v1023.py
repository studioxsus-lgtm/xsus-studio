"""Offline multi-source span selection with exact source provenance."""
from dataclasses import dataclass
import hashlib
import json
import tomllib
from pathlib import Path
import numpy as np

from languages.grounded_data_v1021 import norm,span
from languages.grounded_span_v1022 import feature_rows,terms,train,probabilities,token_f1

DIGESTS={'en':'939e46e59e0cbeb5a3358467f61411a7a0d146e04c08e1704d0d8edc7bc57c51','sq':'691f648f119c2ca63c127cb3d051417463cbae7f1d443a7906ecc4b5976702f2'}


@dataclass(frozen=True)
class Evidence:
    source_index:int
    start:int
    end:int
    text:str


def load_sources(root,language):
    manifest=tomllib.loads((root/'data/manifests/v1023-sources.toml').read_text())
    if manifest['language']!=language or manifest['sha256']!=DIGESTS[language]: raise ValueError('manifest mismatch')
    raw=(root/'data/v1023-sources.jsonl').read_bytes()
    if hashlib.sha256(raw).hexdigest()!=DIGESTS[language]: raise ValueError('source corpus digest mismatch')
    splits={'train':[],'validation':[],'holdout':[]}; ids=set(); seen=set(); questions=set()
    for line in raw.decode('utf-8').splitlines():
        r=json.loads(line); sources=r['sources']; relevant=r['relevant']; answer=r['answer']
        if set(r)!={'id','split','question','sources','relevant','answer'} or r['split'] not in splits or not r['id'].startswith(language+'23-') or r['id'] in ids or norm(r['question']) in questions: raise ValueError('invalid row or overlap')
        if not isinstance(sources,list) or len(sources)!=2 or any(not isinstance(s,str) or not norm(s) for s in sources): raise ValueError('invalid sources')
        if len(set(map(norm,sources)))!=len(sources) or seen&set(map(norm,sources)): raise ValueError('source overlap')
        if relevant is None:
            if answer is not None: raise ValueError('invalid abstention')
        elif type(relevant) is not int or not 0<=relevant<len(sources) or not isinstance(answer,str) or not span(answer,sources[relevant]) or any(span(answer,s) for i,s in enumerate(sources) if i!=relevant): raise ValueError('invalid or ambiguous source answer')
        ids.add(r['id']); questions.add(norm(r['question'])); seen.update(map(norm,sources)); splits[r['split']].append(r)
    if tuple(map(len,splits.values()))!=tuple(manifest[key] for key in ('training','validation','holdout')): raise ValueError('unexpected split size')
    return tuple(splits.values())


def from_single(row):
    return {'id':row['id'],'question':row['question'],'sources':[row['source']],
            'relevant':0 if row['supported'] else None,'answer':row['response'] if row['supported'] else None}


def feature_matrix(model,tok,sources,question):
    if not isinstance(sources,(list,tuple)) or not 1<=len(sources)<=8: raise ValueError('bounded sources required')
    q=terms(question); evidence=[Evidence(-1,-1,-1,'')]; features=[np.r_[1.,np.zeros(8+2*model.width)]]
    for index,source in enumerate(sources):
        spans,x=feature_rows(model,tok,source,question); words=terms(source)
        coverage=len(q&words)/max(1,len(q)); jaccard=len(q&words)/max(1,len(q|words))
        for s,row in zip(spans[1:],x[1:],strict=True):
            evidence.append(Evidence(index,s.start,s.end,s.text)); features.append(np.r_[row[:7],coverage,jaccard,row[7:]])
    return evidence,np.asarray(features,dtype=np.float64)


def prepare(model,tok,rows):
    result=[]
    for r in rows:
        evidence,x=feature_matrix(model,tok,r['sources'],r['question'])
        targets=(0,) if r['relevant'] is None else tuple(i for i,s in enumerate(evidence) if s.source_index==r['relevant'] and norm(s.text)==norm(r['answer']))
        if not targets: raise ValueError('missing annotated span')
        result.append((evidence,x,targets,r['id']))
    return result


def fit(train_data,val_data,*,lexical=False):
    if lexical:
        strip=lambda rows:[(s,x[:,:9],t,i) for s,x,t,i in rows]
        weights,report=train(strip(train_data),strip(val_data))
        weights=np.pad(weights,(0,train_data[0][1].shape[1]-9))
    else: weights,report=train(train_data,val_data)
    return weights,report


def evaluate(data,w):
    result=[]; loss=0.
    for evidence,x,targets,id_ in data:
        p=probabilities(x,w); idx=int(np.argmax(p)); s=evidence[idx]; target=evidence[targets[0]]
        loss-=np.log(max(float(p[list(targets)].sum()),1e-300)); result.append({'id':id_,'source_index':s.source_index,'start':s.start,'end':s.end,'answer':s.text or None,'exact':idx in targets,'source_correct':s.source_index==target.source_index,'correct_abstention':idx==0 and targets==(0,),'abstained':idx==0,'token_f1':max(token_f1(s.text,evidence[t].text) for t in targets) if s.source_index==target.source_index else 0.})
    return {'cases':len(result),'exact':sum(r['exact'] for r in result),'source_correct':sum(r['source_correct'] for r in result),'mean_token_f1':sum(r['token_f1'] for r in result)/len(result),'correct_abstentions':sum(r['correct_abstention'] for r in result),'abstentions':sum(r['abstained'] for r in result),'loss':loss/len(result),'details':result}


def extract(model,tok,weights,sources,question):
    evidence,x=feature_matrix(model,tok,sources,question)
    if weights.shape!=(x.shape[1],) or not np.isfinite(weights).all(): raise ValueError('incompatible weights')
    s=evidence[int(np.argmax(probabilities(x,weights)))]
    return {'answer':s.text or None,'source_index':s.source_index,'start':s.start,'end':s.end,'abstained':s.source_index<0,'requires_human_review':True,'factual_truth_verified':False,'production_authorized':False}


def save(path,w,language,base_sha):
    if language not in DIGESTS or not np.isfinite(w).all(): raise ValueError('invalid head')
    with Path(path).open('x') as out: json.dump({'format':'xsus-multi-source-v1023','language':language,'base_checkpoint_sha256':base_sha,'weights':w.tolist()},out,sort_keys=True,separators=(',',':'),allow_nan=False)


def restore(path,language,base_sha,width):
    data=json.loads(Path(path).read_text()); w=np.asarray(data['weights'],dtype=np.float64)
    if data.get('format')!='xsus-multi-source-v1023' or data.get('language')!=language or data.get('base_checkpoint_sha256')!=base_sha or w.shape!=(9+2*width,) or not np.isfinite(w).all(): raise ValueError('incompatible head')
    return w
