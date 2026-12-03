"""Experimental claim classification with validation-only selective abstention."""
import hashlib
import json
import tomllib
from pathlib import Path
import numpy as np

from languages.claim_verification_v1024 import LABELS,LEXICAL,features,probabilities
from languages.grounded_data_v1021 import norm

DIGESTS={'en':'d99a47881b4ff30e4c0d9f9160da52927a628ff7d3a978d7e0027dbb51051c59','sq':'fcbb9030b7983c388f29f5577b82759b60609205e3a5668ca18b217b12ad54ef'}


def load_data(root,language):
    manifest=tomllib.loads((root/'data/manifests/v1025-reasoning.toml').read_text())
    if manifest['language']!=language or manifest['sha256']!=DIGESTS[language]: raise ValueError('manifest mismatch')
    raw=(root/'data/v1025-reasoning.jsonl').read_bytes()
    if hashlib.sha256(raw).hexdigest()!=DIGESTS[language]: raise ValueError('dataset digest mismatch')
    parts={'train':[],'validation':[],'holdout':[]}; sources=set(); claims=set(); ids=set()
    for line in raw.decode('utf-8').splitlines():
        r=json.loads(line)
        if set(r)!={'id','split','source','claims'} or r['split'] not in parts or not r['id'].startswith(language+'25-') or r['id'] in ids or norm(r['source']) in sources or set(r['claims'])!=set(LABELS): raise ValueError('invalid group')
        ids.add(r['id']); sources.add(norm(r['source']))
        for label in LABELS:
            claim=r['claims'][label]; key=norm(claim)
            if not key or key in claims: raise ValueError('duplicate claim')
            claims.add(key); parts[r['split']].append({'id':r['id']+'-'+label,'source':r['source'],'claim':claim,'label':label})
    if tuple(map(len,parts.values()))!=tuple(manifest[key] for key in ('training','calibration','holdout')): raise ValueError('unexpected split size')
    return tuple(parts.values())


def normalize_features(x,width):
    x=np.asarray(x,dtype=np.float64).copy()
    if x.shape[-1]!=LEXICAL+2*width or not np.isfinite(x).all(): raise ValueError('invalid features')
    for start in (LEXICAL,LEXICAL+width):
        block=x[...,start:start+width]; block/=np.maximum(np.linalg.norm(block,axis=-1,keepdims=True),1e-12)
    return x


def normalized(data,width):
    x,y,rows=data; return normalize_features(x,width),y,rows


def calibrated_probabilities(x,w,temperature):
    if not isinstance(temperature,(int,float)) or not np.isfinite(temperature) or not .1<=temperature<=10: raise ValueError('invalid temperature')
    return probabilities(x,w/temperature)


def calibrate(data,w):
    x,y,_=data
    if not len(y): raise ValueError('empty calibration split')
    def loss(t):
        p=calibrated_probabilities(x,w,t); return float(-np.log(np.maximum(p[np.arange(len(y)),y],1e-300)).mean())
    temperature=min((.5,1.,2.,4.),key=loss); p=calibrated_probabilities(x,w,temperature)
    confidence=p.max(axis=1); correct=p.argmax(axis=1)==y
    thresholds=sorted(set(float(c) for c in confidence)); feasible=[]
    for threshold in thresholds:
        mask=confidence>=threshold; accepted=int(mask.sum()); accuracy=float(correct[mask].mean())
        if accepted>=2 and accuracy>=.8: feasible.append((accepted,accuracy,threshold))
    chosen=max(feasible,default=None)
    return {'temperature':temperature,'threshold':chosen[2] if chosen else None,'calibration_cases':len(y),'temperature_loss':loss(temperature),'uncalibrated_loss':loss(1.),'minimum_empirical_accuracy':.8,'minimum_accepted':2,'production_calibrated':False}


def selective_evaluate(data,w,policy):
    x,y,rows=data; p=calibrated_probabilities(x,w,policy['temperature']); guess=p.argmax(axis=1); confidence=p.max(axis=1)
    threshold=policy['threshold']; mask=confidence>=threshold if threshold is not None else np.zeros(len(y),dtype=bool)
    n=int(mask.sum()); correct=int(((guess==y)&mask).sum())
    def diagnostics(probs):
        conf=probs.max(axis=1); hit=probs.argmax(axis=1)==y; ece=0.
        for i in range(5):
            group=(conf>=i/5)&((conf<(i+1)/5) if i<4 else (conf<=1))
            if group.any(): ece+=float(group.mean())*abs(float(hit[group].mean())-float(conf[group].mean()))
        return {'brier':float(np.square(probs-np.eye(3)[y]).sum(axis=1).mean()),'ece_5_bins':ece,
                'negative_log_likelihood':float(-np.log(np.maximum(probs[np.arange(len(y)),y],1e-300)).mean())}
    return {'cases':len(y),'accepted':n,'abstained':len(y)-n,'correct_accepted':correct,'coverage':n/len(y),'selective_accuracy':correct/n if n else None,
            'uncalibrated_diagnostics':diagnostics(probabilities(x,w)),'temperature_scaled_diagnostics':diagnostics(p),
            'details':[{'id':r['id'],'expected':r['label'],'prediction':LABELS[int(k)] if a else None,'abstained':not bool(a)} for r,k,a in zip(rows,guess,mask,strict=True)]}


def save(path,w,policy,language,digest):
    if language not in DIGESTS or not np.isfinite(w).all(): raise ValueError('invalid head')
    with Path(path).open('x') as out: json.dump({'format':'xsus-claim-v1025','language':language,'base_checkpoint_sha256':digest,'weights':w.tolist(),'policy':policy},out,sort_keys=True,separators=(',',':'),allow_nan=False)


def restore(path,language,digest,width):
    r=json.loads(Path(path).read_text()); w=np.asarray(r['weights']); policy=r['policy']; threshold=policy['threshold']
    if r.get('format')!='xsus-claim-v1025' or r.get('language')!=language or r.get('base_checkpoint_sha256')!=digest or w.shape!=(LEXICAL+2*width,3) or not np.isfinite(w).all() or policy['temperature'] not in (.5,1.,2.,4.) or (threshold is not None and (not isinstance(threshold,(float,int)) or not 0<=threshold<=1)) or policy['production_calibrated'] is not False: raise ValueError('incompatible head')
    return w,policy


def predict(model,tok,w,policy,source,claim,language):
    x=normalize_features(features(model,tok,source,claim,language),model.width)
    if w.shape!=(len(x),3) or not np.isfinite(w).all(): raise ValueError('incompatible weights')
    p=calibrated_probabilities(x[None,:],w,policy['temperature'])[0]; threshold=policy['threshold']; accepted=threshold is not None and float(p.max())>=threshold
    return {'prediction':LABELS[int(p.argmax())] if accepted else None,'abstained':not accepted,'requires_human_review':True,'factual_truth_verified':False,'confidence_calibrated_for_production':False,'production_authorized':False}
