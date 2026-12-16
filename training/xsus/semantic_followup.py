"""Fresh study: shape-restricted classifiers, concept features and graph grounding.
Concept stems are manually authored from prior template vocabulary, not learned embeddings.
"""
import argparse
import hashlib
import io
import json
import pathlib
import re
import zipfile
import numpy as np
from scipy.sparse import hstack,csr_matrix
from scipy.special import expit
from sklearn.linear_model import SGDClassifier
from sklearn.utils.class_weight import compute_sample_weight
from semantic_generalization import CLASSES,SEEDS,DIM,THRESHOLDS,MAX_WRONG,masked,features,split_text,decode,apply,metrics,groups,pair,require,ENTITY,VALUE
from semantic_followup_data import build,DIR,digest

VARIANTS=('shape','concept')
# Broad word stems in three languages; no full template or answer lookup.
STEMS={
 'access':r'\b(?:access|entry|enter|admission|unlock|hyr|pranim|zhbllok|acces|entr|admission|deverrouill|mot de passe|fjalekalim|passcode)\w*',
 'storage':r'\b(?:storage|stored|locker|vault|deposit|belonging|ruaj|ruajt|dollap|kasafort|depozit|send|stock|casier|coffre|depot|effet|conservation)\w*',
 'station':r'\b(?:station|terminal|desk|workstation|booth|unit|service point|stacion|tavolin|vend[ i]* i pun|kabin|njesi|pik[ae] e sherbim|bureau|poste|unite|point de service)\w*',
 'label':r'\b(?:label|identifier|badge|tag|marker|marking|emblem|etiket|identifik|stem|shenj|emblem|identifiant|insigne|repere|marquage|embleme)\w*',
 'negation':r'\b(?:never|false|incorrect|not|denied|unconfirmed|discard|rumour|kurr|rrem|mos|nuk|moh|hidhe|pakonfirm|thashethem|jamais|fauss|faux|incorrect|dement|ecarte|rumeur|pas)\w*',
 'assignment':r'\b(?:use|works|allocated|assigned|reports|operat|staff|serves|occup|perdor|punon|cakt|paraqit|drejt|sherben|utilis|travail|affect|attribu|tenu|occup)\w*',
 'person':r'\b(?:person|worker|operator|employee|employe|personi|punonjes|operatori|operateur)\w*',
}
PAT={k:re.compile(v) for k,v in STEMS.items()}
N_EXTRA=len(PAT)*5+3

def concept_vector(text):
    t=masked(text);entities=list(re.finditer('entitytoken',t));bounds=[x.start() for x in entities];out=[]
    for p in PAT.values():
        hits=list(p.finditer(t));first=bounds[0] if bounds else len(t);last=bounds[-1] if bounds else len(t)
        out.extend([float(bool(hits)),float(any(h.end()<=first for h in hits)),float(any(first<h.start()<last for h in hits)),float(any(h.start()>last for h in hits)),float(min((abs(h.end()-first) for h in hits),default=1000)<=5)])
    out.extend([float(len(entities)==1),float(len(entities)==2),float('valuetoken' in t)])
    return out

def matrix(texts,variant):
    require(variant in VARIANTS,'Unknown followup variant')
    base=features(texts,'hybrid')
    if variant=='shape':return base
    return hstack((base,csr_matrix(np.array([concept_vector(t) for t in texts],dtype=np.float64))*1.5),format='csr')

def fit(rows,variant,seed):
    require(rows and all(r['split']=='train' and r['id'].startswith('v7b-train-') for r in rows),'Fit restricted to new training')
    texts=[];labels=[]
    for r in rows:texts+=r['sentences']+[r['question']];labels+=r['labels']+[r['questionLabel']]
    x=matrix(texts,variant);y=np.array(labels);c=SGDClassifier(loss='log_loss',alpha=.0001,max_iter=35,tol=None,random_state=seed,shuffle=True,average=True);c.fit(x,y,sample_weight=compute_sample_weight('balanced',y));require(tuple(c.classes_)==CLASSES and np.isfinite(c.coef_).all(),'Invalid learned weights')
    return dict(variant=variant,seed=seed,coef=c.coef_,intercept=c.intercept_,examples=len(texts),epochs=int(c.n_iter_),updates=int(c.t_-1),parameters=int(c.coef_.size+c.intercept_.size),uniqueMasked=len(set(map(masked,texts))))

def eligibility(text,is_question):
    n=len(ENTITY.findall(text));v=len(VALUE.findall(text))
    if is_question:return ('qkey','qbox','qbridge') if n==1 and not v else ()
    if (n,v)==(2,0):return ('assignf','assignr')
    if (n,v)==(1,1):return ('key','box','label','ignore')
    return ()

def predict(models,rows):
    require(models and len({m['variant'] for m in models})==1,'Invalid ensemble')
    all_texts=[];lengths=[];allowed=[]
    for r in rows:
        t=split_text(r['passage'],r['question']);all_texts+=t;lengths.append(len(t));allowed += [eligibility(x,i==len(t)-1) for i,x in enumerate(t)]
    x=matrix(all_texts,models[0]['variant']);mask=np.array([[k in choices for k in CLASSES] for choices in allowed],dtype=bool)
    # Invalid shapes remain unsupported; never use their arbitrary top class.
    resolved=mask.any(axis=1);votes=[]
    for m in models:
        p=expit(x@m['coef'].T+m['intercept'])*mask;den=p.sum(axis=1,keepdims=True);votes.append(np.divide(p,den,out=np.zeros_like(p),where=den>0))
    votes=np.stack(votes);top=votes.argmax(axis=2);consensus=np.all(top==top[0],axis=0)&resolved;mean=votes.mean(axis=0);out=[];offset=0
    for r,size in zip(rows,lengths):
        end=offset+size;d=decode(all_texts[offset:end],mean[offset:end],bool(consensus[offset:end].all()));offset=end
        if d['answer'] is not None:
            hits=list(re.finditer(r'(?<!\w)'+re.escape(d['answer'])+r'(?!\w)',r['passage']))
            if len(hits)!=1:d.update(answer=None,reason='nonunique-source-span',evidence=[])
            else:d.update(start=hits[0].start(),end=hits[0].end())
        out.append({**d,'id':r.get('id','query')})
    return out

def calibrate(rows,pred):
    require(rows and all(r['split']=='calibration' and r['id'].startswith('v7b-calibration-') for r in rows),'New calibration only')
    grid=[dict(threshold=t,**metrics(rows,apply(pred,t))) for t in THRESHOLDS]
    best=max((r for r in grid if r['wrongAnswers']<=MAX_WRONG),key=lambda r:(r['correctAnswers'],-r['wrongAnswers'],r['threshold']))
    return best['threshold'],grid

def save(path,m):
    np.savez_compressed(path,coef=m['coef'],intercept=m['intercept']);return dict(file=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),**{k:v for k,v in m.items() if k not in ('coef','intercept')})

def load(path,meta):
    require(meta['variant'] in VARIANTS and meta['seed'] in SEEDS and path.name==meta['file'] and 0<path.stat().st_size<=4_000_000,'Invalid model identity')
    raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==meta['sha256'],'Checkpoint checksum mismatch')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:require(set(z.namelist())=={'coef.npy','intercept.npy'} and sum(i.file_size for i in z.infolist())<=2_000_000,'Invalid weight archive')
    with np.load(io.BytesIO(raw),allow_pickle=False) as s:coef=s['coef'];intercept=s['intercept']
    dim=2*DIM+(N_EXTRA if meta['variant']=='concept' else 0);require(coef.shape==(len(CLASSES),dim) and intercept.shape==(len(CLASSES),) and coef.dtype==intercept.dtype==np.float64 and np.isfinite(coef).all() and np.isfinite(intercept).all(),'Invalid weight tensor')
    return {**meta,'coef':coef,'intercept':intercept}

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=pathlib.Path,required=True);args=a.parse_args();parts,audit=build();require(audit==json.loads((DIR/'followup-audit.json').read_text()),'Followup audit mismatch');args.output.mkdir(parents=True,exist_ok=False)
    report=dict(schema=1,experimental=True,productionReady=False,audit=audit,classes=CLASSES,conceptSha256=digest(STEMS),calibrationMaxWrong=MAX_WRONG,variants={});details={};fitted={}
    for variant in VARIANTS:
        models=[fit(parts['train'],variant,s) for s in SEEDS];metadata=[save(args.output/f'{variant}-{m["seed"]}.npz',m) for m in models];models=[load(args.output/m['file'],m) for m in metadata];cal=predict(models,parts['calibration']);threshold,grid=calibrate(parts['calibration'],cal);fitted[variant]=(models,threshold);report['variants'][variant]=dict(models=metadata,threshold=threshold,grid=grid,calibration=metrics(parts['calibration'],apply(cal,threshold)))
        print('XSUS_SEMANTIC_FOLLOWUP_LOCK '+json.dumps(dict(variant=variant,threshold=threshold,calibration=report['variants'][variant]['calibration'])),flush=True)
    for variant,(models,t) in fitted.items():
        pred={k:apply(predict(models,parts[k]),t) for k in ('challenge','counterfactual','paraphrase')};initial=report['variants'][variant];initial['results']={k:groups(parts[k],v) for k,v in pred.items()};initial['pairs']={k:pair(parts['challenge'],pred['challenge'],parts[k],pred[k]) for k in ('counterfactual','paraphrase')};initial['individualSeedRawChallenge']={str(m['seed']):metrics(parts['challenge'],predict([m],parts['challenge'])) for m in models};details[variant]=pred
        print('XSUS_SEMANTIC_FOLLOWUP_RESULT '+json.dumps(dict(variant=variant,challenge=initial['results']['challenge']['total'],pairs=initial['pairs'])),flush=True)
    report['notes']='Follow-up designed after first experiment failure. Matched shape-restricted word+char vs word+char+manually authored language concept features; same train sets, seeds and optimizer. Synthetic entity/value format and explicit graph rules; not full autonomous language understanding. Thresholds locked using calibration only. Fresh worlds; new template constructions in known concepts. No human audit or production promotion.'
    (args.output/'summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');(args.output/'predictions.json').write_text(json.dumps(details,indent=2,ensure_ascii=False)+'\n');print('XSUS_SEMANTIC_FOLLOWUP_COMPLETE',flush=True)

if __name__=='__main__':main()
