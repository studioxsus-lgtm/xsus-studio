"""Experimental paired semantic classifiers and support-local graph verification."""
import argparse
import collections
import hashlib
import io
import json
import pathlib
import re
import zipfile
import numpy as np
from scipy.special import softmax
from semantic_generalization import CLASSES,SEEDS,DIM,masked,split_text,apply,metrics,groups,pair,require,ENTITY,VALUE
from semantic_followup import matrix,eligibility,N_EXTRA,STEMS,load as load_parent,predict as parent_predict
from semantic_followup_data import DIR as PARENT_DIR
from consistency_data import DIR,build,digest

VARIANTS=('independent','paired')
PAIR_WEIGHT={'independent':0.,'paired':.10}
STEPS=260
SUPPORT=(.55,.65,.75,.85,.90,.95,.98,1.01)
AMBIGUITY=(.10,.20,.30,.40,.50)
MAX_WRONG=2
N_CLASSES=len(CLASSES)
SIZE=2*DIM+N_EXTRA
CI={k:i for i,k in enumerate(CLASSES)}

def training_matrix(rows):
    require(rows and all(r['split']=='train' and r['id'].startswith('v8-train-') and len(r['factIds'])==len(r['sentences'])==len(r['labels']) for r in rows),'Only new paired training records')
    index={};texts=[];masks=[];targets=[];edges=collections.Counter();pairs={}
    def add(text,label,q):
        key=masked(text);allowed=eligibility(text,q);require(label in allowed,'Label incompatible with shape')
        if key not in index:index[key]=len(texts);texts.append(text);masks.append([k in allowed for k in CLASSES]);targets.append(np.zeros(N_CLASSES))
        i=index[key];require(masks[i]==[k in allowed for k in CLASSES],'Mask collision across shapes');targets[i][CI[label]]+=1;return i
    for r in rows:
        views={j:add(t,k,False) for j,t,k in zip(r['factIds'],r['sentences'],r['labels'])};views['question']=add(r['question'],r['questionLabel'],True)
        g=r['group']
        if g in pairs:
            o=pairs.pop(g);require(set(views)==set(o),'Pair alignment mismatch')
            for j,i in views.items():
                a,b=sorted((i,o[j]));edges[a,b]+=1
        else:pairs[g]=views
    require(not pairs and edges,'Missing paired views');counts=np.array(targets);weights=counts/np.maximum(counts.sum(axis=0),1.)[None,:];weights/=weights.sum();assert np.isfinite(weights).all()
    e=np.array(list(edges),dtype=int);ew=np.array(list(edges.values()),dtype=np.float64);ew/=ew.sum()
    return matrix(texts,'concept'),np.array(masks,dtype=bool),weights,e,ew,int(counts.sum())

def loss_gradient(x,mask,target,edges,ew,w,b,lam):
    logits=np.asarray(x@w+b);p=softmax(np.where(mask,logits,-1e9),axis=1);ce=-float(np.sum(target*np.log(np.maximum(p,1e-30))));g=p*target.sum(axis=1,keepdims=True)-target
    i,j=edges[:,0],edges[:,1];em=mask[i]&mask[j];d=(logits[i]-logits[j])*em;d=(d-d.sum(axis=1,keepdims=True)/em.sum(axis=1,keepdims=True))*em
    pl=float(np.sum(ew[:,None]*d*d)/2);gd=lam*d*ew[:,None];np.add.at(g,i,gd);np.add.at(g,j,-gd);reg=.0001
    return ce+lam*pl+reg*float(np.sum(w*w))/2,np.asarray(x.T@g)+reg*w,g.sum(axis=0),ce,pl

def fit(rows,variant,seed,steps=STEPS,prepared=None):
    require(variant in VARIANTS and seed in SEEDS and 1<=steps<=STEPS,'Invalid fit config')
    require(rows and all(r['split']=='train' and r['id'].startswith('v8-train-') for r in rows),'Fit restricted to new training')
    x,mask,target,edges,ew,examples=prepared if prepared is not None else training_matrix(rows)
    rng=np.random.default_rng(seed);w=rng.normal(0,.005,(x.shape[1],N_CLASSES));b=np.zeros(N_CLASSES);m=np.zeros_like(w);v=np.zeros_like(w);mb=np.zeros_like(b);vb=np.zeros_like(b);lam=PAIR_WEIGHT[variant]
    initial=loss_gradient(x,mask,target,edges,ew,w,b,lam);start=initial[0:1]+initial[3:]
    for step in range(1,steps+1):
        loss,dw,db,ce,pl=loss_gradient(x,mask,target,edges,ew,w,b,lam);m=.9*m+.1*dw;v=.999*v+.001*dw*dw;mb=.9*mb+.1*db;vb=.999*vb+.001*db*db
        w-=.025*(m/(1-.9**step))/(np.sqrt(v/(1-.999**step))+1e-8);b-=.025*(mb/(1-.9**step))/(np.sqrt(vb/(1-.999**step))+1e-8)
    end=loss_gradient(x,mask,target,edges,ew,w,b,lam);require(np.isfinite(w).all() and np.isfinite(b).all(),'Invalid learned weights')
    return dict(variant=variant,seed=seed,coef=w.T,intercept=b,examples=examples,uniqueMasked=x.shape[0],uniquePairEdges=len(edges),pairWeight=lam,updates=steps,parameters=w.size+b.size,initialLoss=start[0],initialCE=start[1],initialPairLoss=start[2],loss=end[0],crossEntropy=end[3],pairLoss=end[4])

def prepare(models,rows):
    require(models and len({m['variant'] for m in models})==1,'Invalid model ensemble')
    all_texts=[];lengths=[];masks=[]
    for r in rows:
        t=split_text(r['passage'],r['question']);all_texts+=t;lengths.append(len(t));masks += [[k in eligibility(s,i==len(t)-1) for k in CLASSES] for i,s in enumerate(t)]
    mask=np.array(masks,dtype=bool);x=matrix(all_texts,'concept')
    probs=np.stack([softmax(np.where(mask,x@m['coef'].T+m['intercept'],-1e9),axis=1)*mask for m in models]);lo=probs.min(axis=0);hi=probs.max(axis=0);mean=probs.mean(axis=0)
    out=[];offset=0
    for r,size in zip(rows,lengths):
        end=offset+size;t=all_texts[offset:end];a=lo[offset:end];b=hi[offset:end];m=mean[offset:end]
        out.append(dict(id=r.get('id','query'),passage=r['passage'],question=r['question'],sentences=t[:-1],low=a,high=b,mean=m));offset=end
    return out

def decode(prepared,policy):
    s=policy['support'];amb=policy['ambiguity'];q=prepared['question'];subjects=ENTITY.findall(q)
    blank=dict(id=prepared['id'],answer=None,start=None,end=None,confidence=0.,reason='unresolved',evidence=[])
    if s>1:return {**blank,'reason':'disabled-policy'}
    if len(subjects)!=1 or VALUE.search(q):return {**blank,'reason':'unsupported-question-shape'}
    lo=prepared['low'];hi=prepared['high'];m=prepared['mean'];question=[k for k in ('qkey','qbox','qbridge') if lo[-1,CI[k]]>=s]
    if len(question)!=1 or any(hi[-1,CI[k]]>=amb for k in ('qkey','qbox','qbridge') if k not in question):return {**blank,'reason':'ambiguous-intent'}
    qkind=question[0];target=subjects[0];evidence=[];scores=[float(lo[-1,CI[qkind]])];owner=target
    parsed=[]
    for i,txt in enumerate(prepared['sentences']):
        n=ENTITY.findall(txt);v=VALUE.findall(txt);parsed.append((i,n,v))
    def choose(candidates):
        # Multiple distinct plausible alternatives are an ambiguity, even if only
        # one clears support. Duplicated agreeing values can share evidence.
        strong={x for x,i,l,h in candidates if l>=s};risk={x for x,i,l,h in candidates if h>=amb}
        if len(strong)!=1 or risk!=strong:return None
        value=next(iter(strong));best=max((z for z in candidates if z[0]==value),key=lambda z:z[2]);return value,best[1],float(best[2])
    if qkind=='qbridge':
        links=[]
        for i,n,v in parsed:
            if target not in n:continue
            if (len(n),len(v))==(2,0):
                if n[0]==target:links.append((n[1],i,lo[i,CI['assignf']],hi[i,CI['assignf']]))
                if n[1]==target:links.append((n[0],i,lo[i,CI['assignr']],hi[i,CI['assignr']]))
            elif (len(n),len(v))!=(1,1):return {**blank,'reason':'unsupported-relevant-shape'}
        link=choose(links)
        if link is None:return {**blank,'reason':'missing-or-conflicting-link'}
        owner,i,conf=link;evidence.append(i);scores.append(conf);kind='label'
    else:kind=qkind[1:]
    candidates=[]
    for i,n,v in parsed:
        if owner not in n:continue
        if (len(n),len(v))==(1,1):
            candidates.append((v[0],i,lo[i,CI[kind]],hi[i,CI[kind]]))
        elif (len(n),len(v))!=(2,0):return {**blank,'reason':'unsupported-relevant-shape'}
    value=choose(candidates)
    if value is None:return {**blank,'reason':'missing-or-conflicting-value'}
    ans,i,conf=value;evidence.append(i);scores.append(conf)
    hits=list(re.finditer(r'(?<!\w)'+re.escape(ans)+r'(?!\w)',prepared['passage']))
    if len(hits)!=1:return {**blank,'reason':'nonunique-source-span'}
    return dict(id=prepared['id'],answer=ans,start=hits[0].start(),end=hits[0].end(),confidence=min(scores),reason='support-local-graph',evidence=evidence)

def predict(prepared,policy):return [decode(p,policy) for p in prepared]

def paired_calibration(rows,pred):
    a=[(r,p) for r,p in zip(rows,pred) if r['id']==r['group']];b=[(r,p) for r,p in zip(rows,pred) if r['id']!=r['group']]
    return pair([r for r,p in a],[p for r,p in a],[r for r,p in b],[p for r,p in b])

def calibrate(rows,prepared):
    require(rows and all(r['split']=='calibration' and r['id'].startswith('v8-calibration-') for r in rows),'Only new calibration')
    grid=[]
    for sup in SUPPORT:
      for amb in AMBIGUITY:
        pol=dict(support=sup,ambiguity=amb);pred=predict(prepared,pol);m=metrics(rows,pred);pm=paired_calibration(rows,pred);grid.append({**pol,**m,'bothCorrectAnswered':pm['bothCorrectAnswered'],'bothCorrectAbstained':pm['bothCorrectAbstained']})
    best=max((r for r in grid if r['wrongAnswers']<=MAX_WRONG),key=lambda r:(r['bothCorrectAnswered'],r['correctAnswers'],-r['wrongAnswers'],r['support'],-r['ambiguity']))
    return {k:best[k] for k in ('support','ambiguity')},grid

def save(path,m):
    np.savez_compressed(path,coef=m['coef'],intercept=m['intercept']);return dict(file=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),**{k:v for k,v in m.items() if k not in ('coef','intercept')})

def load(path,meta):
    require(meta['variant'] in VARIANTS and meta['seed'] in SEEDS and path.name==meta['file'] and 0<path.stat().st_size<=4_000_000,'Invalid checkpoint identity')
    raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==meta['sha256'],'Checkpoint checksum mismatch')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:require(set(z.namelist())=={'coef.npy','intercept.npy'} and sum(i.file_size for i in z.infolist())<=2_000_000,'Invalid checkpoint archive')
    with np.load(io.BytesIO(raw),allow_pickle=False) as t:c=t['coef'];b=t['intercept']
    require(c.shape==(N_CLASSES,SIZE) and b.shape==(N_CLASSES,) and c.dtype==b.dtype==np.float64 and np.isfinite(c).all() and np.isfinite(b).all(),'Invalid tensors')
    return {**meta,'coef':c,'intercept':b}

def parent(study):
    p=pathlib.Path(study)/'summary.json';require(0<p.stat().st_size<=2_000_000,'Invalid parent manifest size');r=json.loads(p.read_text());require(r['experimental'] is True and r['productionReady'] is False and tuple(r['classes'])==CLASSES and r['audit']==json.loads((PARENT_DIR/'followup-audit.json').read_text()) and r['conceptSha256']==digest(STEMS),'Parent provenance mismatch')
    v=r['variants']['concept'];require(v['threshold'] in (.98,.95,.90,.80,.70,.60,.50,.40,.30,.20,0.,1.01) and [m['seed'] for m in v['models']]==list(SEEDS) and all(m['variant']=='concept' and m['file']==f'concept-{m["seed"]}.npz' for m in v['models']),'Parent model identity mismatch')
    return [load_parent(pathlib.Path(study)/m['file'],m) for m in v['models']],v['threshold'],v['models']

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--parent-study',type=pathlib.Path,required=True);a.add_argument('--output',type=pathlib.Path,required=True);args=a.parse_args();parts,audit=build();require(audit==json.loads((DIR/'audit.json').read_text()),'Pinned audit mismatch');args.output.mkdir(parents=True,exist_ok=False)
    old,old_t,meta=parent(args.parent_study);report=dict(schema=1,experimental=True,productionReady=False,audit=audit,classes=CLASSES,conceptSha256=digest(STEMS),calibrationMaxWrong=MAX_WRONG,variants={'frozenV817':dict(models=meta,threshold=old_t)});fitted={};details={};tr=training_matrix(parts['train'])
    # Both new policies selected on separate calibration before any challenge evaluation.
    for variant in VARIANTS:
        models=[fit(parts['train'],variant,seed,prepared=tr) for seed in SEEDS];metadata=[save(args.output/f'{variant}-{m["seed"]}.npz',m) for m in models];models=[load(args.output/m['file'],m) for m in metadata];c=prepare(models,parts['calibration']);policy,grid=calibrate(parts['calibration'],c);cp=predict(c,policy);fitted[variant]=(models,policy)
        report['variants'][variant]=dict(models=metadata,policy=policy,grid=grid,calibration=metrics(parts['calibration'],cp),calibrationPairs=paired_calibration(parts['calibration'],cp))
        print('XSUS_CONSISTENCY_LOCK '+json.dumps(dict(variant=variant,policy=policy,calibration=report['variants'][variant]['calibration'],pairs=report['variants'][variant]['calibrationPairs'])),flush=True)
    for variant in ('frozenV817',)+VARIANTS:
        if variant=='frozenV817':pred={k:apply(parent_predict(old,parts[k]),old_t) for k in ('challenge','paraphrase','counterfactual','reordered','crossQuestion')}
        else:
            models,policy=fitted[variant];pred={k:predict(prepare(models,parts[k]),policy) for k in ('challenge','paraphrase','counterfactual','reordered','crossQuestion')}
        report['variants'][variant]['results']={k:groups(parts[k],v) for k,v in pred.items()};report['variants'][variant]['subtasks']={k:metrics([r for r in parts['challenge'] if r['subtask']==k],[x for r,x in zip(parts['challenge'],pred['challenge']) if r['subtask']==k]) for k in sorted({r['subtask'] for r in parts['challenge']})};report['variants'][variant]['pairs']={k:pair(parts['challenge'],pred['challenge'],parts[k],pred[k]) for k in ('paraphrase','counterfactual','reordered','crossQuestion')};details[variant]=pred
        print('XSUS_CONSISTENCY_RESULT '+json.dumps(dict(variant=variant,challenge=report['variants'][variant]['results']['challenge']['total'],pairs=report['variants'][variant]['pairs'])),flush=True)
    report['notes']='Original synthetic registry benchmark only. Frozen VIII.17 concept policy unchanged. Matched independent vs paired variants same feature matrix, optimizer, seeds, steps, graph and calibration bound; only centered eligible-logit consistency penalty differs. Paired calibration maximizes both correct answers subject to wrong limit. All new policies fixed before fresh challenge. No independent human audit, public promotion or general natural-language claim. Zero test errors if observed is not a guarantee.'
    (args.output/'summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');(args.output/'predictions.json').write_text(json.dumps(details,indent=2,ensure_ascii=False)+'\n');print('XSUS_CONSISTENCY_COMPLETE',flush=True)
if __name__=='__main__':main()
