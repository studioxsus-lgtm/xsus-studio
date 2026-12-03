"""Trainable source-span ranking on frozen XSUS representations; offline only."""
from dataclasses import dataclass
from collections import Counter
import re
import json
from pathlib import Path
import numpy as np

from languages.grounded_data_v1021 import norm
from languages.neural_decoding_v1020 import byte_pieces

WORD=re.compile(r'[^\W_]+(?::\d+)*',re.UNICODE)


@dataclass(frozen=True)
class Span:
    start:int
    end:int
    text:str


def candidates(source):
    if not isinstance(source,str) or not source.strip() or len(source)>1200: raise ValueError('bounded source required')
    words=list(WORD.finditer(source)); result=[Span(-1,-1,'')]
    for i,first in enumerate(words):
        for j,last in enumerate(words[i:i+5],i):
            if j>i and not source[words[j-1].end():last.start()].isspace(): break
            result.append(Span(first.start(),last.end(),source[first.start():last.end()]))
    return result


def terms(text): return set(WORD.findall(norm(text)))


def feature_rows(model,tok,source,question):
    if not isinstance(question,str) or not question.strip() or len(question)>500: raise ValueError('bounded question required')
    spans=candidates(source); st=tok.encode(source); qt=tok.encode(question)
    if not st or not qt or max(len(st),len(qt))>model.context: raise ValueError('context exceeds model limit')
    sh=model.forward(st)[1][2].astype(np.float64); qh=model.forward(qt)[1][2].astype(np.float64).mean(axis=0)
    pieces=byte_pieces(tok); offsets=[]; at=0
    for token in st:
        end=at+len(pieces[token]); offsets.append((at,end)); at=end
    charbytes=[0]
    for c in source: charbytes.append(charbytes[-1]+len(c.encode('utf-8')))
    q=terms(question); rows=[]
    for s in spans:
        if s.start<0:
            rows.append(np.r_[1.,np.zeros(6+model.width*2)]); continue
        a,b=charbytes[s.start],charbytes[s.end]; idx=[i for i,(l,r) in enumerate(offsets) if l<b and r>a]
        vec=sh[idx].mean(axis=0); t=terms(s.text)
        left=max(source.rfind('.',0,s.start),source.rfind('!',0,s.start),source.rfind('?',0,s.start))+1
        right=min((i for i in (source.find('.',s.end),source.find('!',s.end),source.find('?',s.end)) if i>=0),default=len(source))
        sentence=terms(source[left:right]); overlap=len(q&sentence)/max(1,len(q))
        rows.append(np.r_[0.,len(t)/5,len(q&t)/max(1,len(t)),overlap,s.start/len(source),float(any(c.isdigit() for c in s.text)),float(s.text[0].isupper()),vec,vec*qh])
    return spans,np.asarray(rows,dtype=np.float64)


def prepare(model,tok,rows):
    result=[]
    for row in rows:
        spans,x=feature_rows(model,tok,row['source'],row['question'])
        matches=[i for i,s in enumerate(spans) if norm(s.text)==norm(row['response'])] if row['supported'] else [0]
        if not matches: raise ValueError(f'no candidate span: {row["id"]}')
        result.append((spans,x,tuple(matches),row['id']))
    return result


def probabilities(x,w):
    logits=x@w; logits-=logits.max(); p=np.exp(logits); return p/p.sum()


def extract(model,tok,weights,source,question):
    spans,x=feature_rows(model,tok,source,question)
    if weights.shape!=(x.shape[1],) or not np.isfinite(weights).all(): raise ValueError('incompatible weights')
    p=probabilities(x,weights); s=spans[int(np.argmax(p))]
    return {'answer':s.text or None,'evidence_start':s.start,'evidence_end':s.end,'abstained':s.start<0,
            'requires_human_review':True,'factual_truth_verified':False,'production_authorized':False}


def token_f1(left,right):
    a,b=Counter(WORD.findall(norm(left))),Counter(WORD.findall(norm(right)))
    if not a or not b: return float(a==b)
    overlap=sum((a&b).values())
    return 2*overlap/(sum(a.values())+sum(b.values()))


def metrics(data,w):
    details=[]; loss=0.
    for spans,x,targets,id_ in data:
        p=probabilities(x,w); idx=int(np.argmax(p)); loss-=np.log(max(float(p[list(targets)].sum()),1e-300))
        s=spans[idx]; details.append({'id':id_,'text':s.text or None,'start':s.start,'end':s.end,'exact':idx in targets,'abstained':idx==0,'target_abstention':targets==(0,),
                                    'token_f1':max(token_f1(s.text,spans[t].text) for t in targets)})
    return {'cases':len(details),'exact':sum(r['exact'] for r in details),'mean_token_f1':sum(r['token_f1'] for r in details)/len(details),'correct_abstentions':sum(r['abstained'] and r['target_abstention'] for r in details),'abstentions':sum(r['abstained'] for r in details),'loss':loss/len(details),'details':details}


def train(train_data,val_data,*,epochs=160,lr=.08,lexical_only=False):
    size=train_data[0][1].shape[1]; w=np.zeros(size); best=w.copy(); best_loss=float('inf'); selected=0
    for epoch in range(epochs):
        grad=np.zeros(size)
        for _,x,targets,_ in train_data:
            p=probabilities(x,w); positive=p[list(targets)]; positive/=positive.sum()
            grad+=x.T@p-x[list(targets)].T@positive
        grad=grad/len(train_data)+.01*w
        if lexical_only: grad[7:]=0
        w-=lr*grad
        score=metrics(val_data,w)['loss']
        if score<best_loss: best_loss=score; best=w.copy(); selected=epoch+1
    return best,{'selected_epoch':selected,'updates':epochs,'validation_loss':best_loss,'lexical_only':lexical_only}


def save(path,weights,language,base_sha):
    if language not in ('en','sq') or not np.isfinite(weights).all(): raise ValueError('invalid ranker')
    payload={'format':'xsus-source-span-v1022','language':language,'base_checkpoint_sha256':base_sha,'weights':weights.tolist()}
    with Path(path).open('x',encoding='utf-8') as out: json.dump(payload,out,sort_keys=True,separators=(',',':'),allow_nan=False)


def restore(path,language,base_sha,width):
    payload=json.loads(Path(path).read_text()); weights=np.asarray(payload['weights'],dtype=np.float64)
    if payload.get('format')!='xsus-source-span-v1022' or payload.get('language')!=language or payload.get('base_checkpoint_sha256')!=base_sha or weights.shape!=(7+2*width,) or not np.isfinite(weights).all(): raise ValueError('incompatible ranker')
    return weights
