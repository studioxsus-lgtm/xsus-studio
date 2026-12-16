"""Experimental multilingual relation classifiers plus conservative extractive graph.
No public API, pretrained model, external inference service or hidden oracle at prediction.
"""
import argparse
import hashlib
import json
import pathlib
import re
import unicodedata
import numpy as np
import scipy
import sklearn
from scipy.sparse import hstack
from scipy.special import expit
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import SGDClassifier
from sklearn.utils.class_weight import compute_sample_weight
from semantic_data import DIR,T,CLASSES,ENTITY,VALUE,build,digest,require

SEEDS=(17,41,83)
DIM=4096
VARIANTS=('word','hybrid')
THRESHOLDS=(0.,.20,.30,.40,.50,.60,.70,.80,.90,.95,.98,1.01)
MAX_WRONG=2
RELATIONS=tuple(x for x in CLASSES if not x.startswith('q'))
QUESTIONS=tuple(x for x in CLASSES if x.startswith('q'))
MAX_LENGTH=12000

def masked(text):
    text=ENTITY.sub(' ENTITYTOKEN ',text);text=VALUE.sub(' VALUETOKEN ',text)
    return ''.join(x for x in unicodedata.normalize('NFKD',text.casefold()) if not unicodedata.combining(x)).replace('’',"'")

def features(texts,variant):
    require(variant in VARIANTS,'Unknown feature variant')
    clean=[masked(t) for t in texts]
    word=HashingVectorizer(n_features=DIM,alternate_sign=False,ngram_range=(1,2),norm='l2',dtype=np.float64).transform(clean)
    if variant=='word':return word
    char=HashingVectorizer(n_features=DIM,alternate_sign=False,analyzer='char_wb',ngram_range=(2,5),norm='l2',dtype=np.float64).transform(clean)
    return hstack((word,char),format='csr')/np.sqrt(2.)

def train(rows,variant,seed):
    require(rows and all(r['split']=='train' and r['id'].startswith('v7-train-') and len(r['labels'])==len(r['sentences']) for r in rows),'Only train rows permitted')
    texts=[];labels=[]
    for r in rows:texts+=r['sentences']+[r['question']];labels+=r['labels']+[r['questionLabel']]
    # Entity/value masking means identical training templates become duplicates. Keep
    # their observed frequency, but label-balance the optimization objective.
    x=features(texts,variant);y=np.array(labels)
    c=SGDClassifier(loss='log_loss',alpha=.0001,max_iter=35,tol=None,random_state=seed,shuffle=True,average=True)
    c.fit(x,y,sample_weight=compute_sample_weight('balanced',y))
    require(tuple(c.classes_)==CLASSES and np.isfinite(c.coef_).all(),'Invalid learned parameter state')
    return dict(variant=variant,seed=seed,coef=c.coef_,intercept=c.intercept_,examples=len(texts),epochs=int(c.n_iter_),updates=int(c.t_-1),parameters=int(c.coef_.size+c.intercept_.size),uniqueMasked=len(set(map(masked,texts))))

def prob(model,texts):
    z=features(texts,model['variant'])@model['coef'].T+model['intercept'];p=expit(z);return p/p.sum(axis=1,keepdims=True)

def split_text(passage,question):
    require(isinstance(passage,str) and isinstance(question,str) and 0<len(passage)<=MAX_LENGTH and 0<len(question)<=1000,'Invalid input bounds')
    sentences=[s.strip() for s in re.split(r'(?<=[.!?])\s+',passage.strip()) if s.strip()]
    require(1<=len(sentences)<=32 and all(len(s)<=1500 for s in sentences),'Invalid sentence bounds')
    return sentences+[question]

def decode(texts,scores,agreement):
    # The graph sees only text and learned labels, not row task/family/gold.
    question=texts[-1];subjects=ENTITY.findall(question)
    blank=dict(answer=None,start=None,end=None,confidence=0.,reason='unresolved',evidence=[])
    if len(subjects)!=1 or VALUE.search(question):return {**blank,'reason':'unsupported-question-shape'}
    if not agreement:return {**blank,'reason':'model-disagreement'}
    labels=[CLASSES[i] for i in np.argmax(scores,axis=1)]
    confidence=float(np.min(np.max(scores,axis=1)))
    q=labels[-1]
    if q not in QUESTIONS or any(k not in RELATIONS for k in labels[:-1]):return {**blank,'reason':'unsupported-intent'}
    triples=[]
    for index,(text,k) in enumerate(zip(texts[:-1],labels[:-1])):
        n=ENTITY.findall(text);v=VALUE.findall(text)
        if k in ('assignf','assignr'):
            if len(n)!=2 or v:return {**blank,'reason':'malformed-assignment'}
            a,b=n if k=='assignf' else n[::-1];triples.append(('assignment',a,b,index))
        elif k in ('key','box','label','ignore'):
            if len(n)!=1 or len(v)!=1:return {**blank,'reason':'malformed-fact'}
            if k!='ignore':triples.append((k,n[0],v[0],index))
        else:return {**blank,'reason':'unsupported-relation'}
    target=subjects[0];support=[]
    if q=='qbridge':
        links=[(b,i) for k,a,b,i in triples if k=='assignment' and a==target];dest={b for b,i in links}
        if len(dest)!=1:return {**blank,'confidence':confidence,'reason':'missing-or-conflicting-link'}
        target=next(iter(dest));support=[i for b,i in links];kind='label'
    else:kind=q[1:]
    facts=[(b,i) for k,a,b,i in triples if k==kind and a==target];candidates={b for b,i in facts}
    if len(candidates)!=1:return {**blank,'confidence':confidence,'reason':'missing-or-conflicting-value'}
    ans=next(iter(candidates));support += [i for b,i in facts]
    return dict(answer=ans,start=None,end=None,confidence=confidence,reason='graph-supported',evidence=support)

def predict_batch(models,rows):
    require(models and len({m['variant'] for m in models})==1,'Mixed or missing model ensemble')
    all_texts=[];lengths=[]
    for r in rows:
        t=split_text(r['passage'],r['question']);all_texts+=t;lengths.append(len(t))
    votes=np.stack([prob(m,all_texts) for m in models]);mean=votes.mean(axis=0);top=votes.argmax(axis=2);consensus=np.all(top==top[0],axis=0)
    out=[];offset=0
    for r,size in zip(rows,lengths):
        end=offset+size;d=decode(all_texts[offset:end],mean[offset:end],bool(consensus[offset:end].all()));offset=end
        if d['answer'] is not None:
            hits=list(re.finditer(r'(?<!\w)'+re.escape(d['answer'])+r'(?!\w)',r['passage']))
            if len(hits)!=1:d.update(answer=None,reason='nonunique-source-span',evidence=[])
            else:d.update(start=hits[0].start(),end=hits[0].end())
        out.append({**d,'id':r.get('id','query')})
    return out

def apply(predictions,threshold):
    return [dict(p) if p['answer'] is None or p['confidence']>=threshold else {**p,'answer':None,'start':None,'end':None,'evidence':[],'reason':'below-calibrated-threshold'} for p in predictions]

def metrics(rows,pred):
    require(len(rows)==len(pred) and all(r['id']==p['id'] for r,p in zip(rows,pred)),'Row mismatch')
    answerable=sum(r['answer'] is not None for r in rows);exact=sum(r['answer']==p['answer'] for r,p in zip(rows,pred));correct=sum(r['answer'] is not None and r['answer']==p['answer'] for r,p in zip(rows,pred));wrong=sum(p['answer'] is not None and p['answer']!=r['answer'] for r,p in zip(rows,pred));false_abstain=sum(p['answer'] is None and r['answer'] is not None for r,p in zip(rows,pred))
    return dict(records=len(rows),answerable=answerable,exact=exact,correctAnswers=correct,wrongAnswers=wrong,falseAbstentions=false_abstain,correctAbstentions=exact-correct,accepted=correct+wrong)

def calibrate(rows,pred):
    require(rows and all(r['split']=='calibration' and r['id'].startswith('v7-calibration-') for r in rows),'Policy can only fit calibration')
    grid=[dict(threshold=t,**metrics(rows,apply(pred,t))) for t in THRESHOLDS]
    best=max((r for r in grid if r['wrongAnswers']<=MAX_WRONG),key=lambda r:(r['correctAnswers'],-r['wrongAnswers'],r['threshold']))
    return best['threshold'],grid

def groups(rows,pred):
    def group(key):
        keys=sorted({str(r[key]) for r in rows})
        return {k:metrics([r for r in rows if str(r[key])==k],[p for r,p in zip(rows,pred) if str(r[key])==k]) for k in keys}
    return dict(total=metrics(rows,pred),task=group('task'),style=group('style'),questionLanguage=group('questionLanguage'),passageLanguage=group('passageLanguage'),languagePair={p+'/'+q:metrics([r for r in rows if r['passageLanguage']==p and r['questionLanguage']==q],[v for r,v in zip(rows,pred) if r['passageLanguage']==p and r['questionLanguage']==q]) for p in ('sq','en','fr') for q in ('sq','en','fr') if any(r['passageLanguage']==p and r['questionLanguage']==q for r in rows)})

def pair(rows,pred,other,op):
    first={r['group']:(r,p) for r,p in zip(rows,pred)};both=0;consistent=0;answerable=0;both_answered=0;both_abstained=0
    require(len(rows)==len(pred) and len(other)==len(op) and all(r['id']==p['id'] for r,p in zip(rows,pred)) and all(r['id']==p['id'] for r,p in zip(other,op)),'Pair prediction alignment mismatch')
    for r,p in zip(other,op):
        a,b=first[r['group']];correct=a['answer']==b['answer'] and r['answer']==p['answer'];both+=int(correct);consistent+=int(b['answer']==p['answer'])
        if r['answer'] is not None and a['answer'] is not None:answerable+=1;both_answered+=int(correct)
        elif r['answer'] is None and a['answer'] is None:both_abstained+=int(correct)
    return dict(pairs=len(other),answerablePairs=answerable,bothExact=both,bothCorrectAnswered=both_answered,bothCorrectAbstained=both_abstained,samePrediction=consistent)

def save(path,m):
    np.savez_compressed(path,coef=m['coef'],intercept=m['intercept'])
    return dict(file=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),**{k:v for k,v in m.items() if k not in ('coef','intercept')})

def load(path,meta):
    require(meta['variant'] in VARIANTS and meta['seed'] in SEEDS and path.name==meta['file'] and 0<path.stat().st_size<=4_000_000,'Invalid model identity')
    raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==meta['sha256'],'Checkpoint checksum mismatch')
    import io,zipfile
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        require(set(z.namelist())=={'coef.npy','intercept.npy'} and sum(i.file_size for i in z.infolist())<=2_000_000,'Invalid weight archive structure')
    with np.load(io.BytesIO(raw),allow_pickle=False) as s:coef=s['coef'];intercept=s['intercept']
    dim=DIM*(2 if meta['variant']=='hybrid' else 1);require(coef.shape==(len(CLASSES),dim) and intercept.shape==(len(CLASSES),) and coef.dtype==intercept.dtype==np.float64 and np.isfinite(coef).all() and np.isfinite(intercept).all(),'Invalid learned weights')
    return {**meta,'coef':coef,'intercept':intercept}

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=pathlib.Path,required=True);args=a.parse_args();parts,audit=build();require(audit==json.loads((DIR/'audit.json').read_text()),'Corpus audit mismatch');args.output.mkdir(parents=True,exist_ok=False)
    report=dict(schema=1,experimental=True,productionReady=False,audit=audit,classes=CLASSES,dependencies=dict(numpy=np.__version__,scipy=scipy.__version__,sklearn=sklearn.__version__),calibrationMaxWrong=MAX_WRONG,variants={});details={}
    # Fit and lock both policies BEFORE evaluating any challenge predictions.
    fitted={}
    for variant in VARIANTS:
        models=[train(parts['train'],variant,s) for s in SEEDS];metadata=[save(args.output/f'{variant}-{m["seed"]}.npz',m) for m in models]
        # Verify serialization before any evaluation.
        models=[load(args.output/m['file'],m) for m in metadata];cal=predict_batch(models,parts['calibration']);threshold,grid=calibrate(parts['calibration'],cal);fitted[variant]=(models,threshold);report['variants'][variant]=dict(models=metadata,threshold=threshold,grid=grid,calibration=metrics(parts['calibration'],apply(cal,threshold)))
        print('XSUS_SEMANTIC_LOCK '+json.dumps(dict(variant=variant,threshold=threshold,calibration=report['variants'][variant]['calibration'])),flush=True)
    for variant,(models,t) in fitted.items():
        pred={k:apply(predict_batch(models,parts[k]),t) for k in ('challenge','counterfactual','paraphrase')};initial=report['variants'][variant];initial['results']={k:groups(parts[k],v) for k,v in pred.items()};initial['pairs']={k:pair(parts['challenge'],pred['challenge'],parts[k],pred[k]) for k in ('counterfactual','paraphrase')};initial['individualSeedRawChallenge']={str(m['seed']):metrics(parts['challenge'],predict_batch([m],parts['challenge'])) for m in models};details[variant]=pred
        print('XSUS_SEMANTIC_RESULT '+json.dumps(dict(variant=variant,challenge=initial['results']['challenge']['total'],pairs=initial['pairs'])),flush=True)
    report['notes']='Matched word-only vs word+character feature ensembles, each same corpus/3 seeds/epochs. Constrained graph extraction requires synthetic entity and value patterns. New data is not directly comparable to earlier phase datasets. All templates 5–6 withheld. No human audit, public promotion or general natural-language claim. Both policies locked before challenge.'
    (args.output/'summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');(args.output/'predictions.json').write_text(json.dumps(details,indent=2,ensure_ascii=False)+'\n');print('XSUS_SEMANTIC_COMPLETE',flush=True)

if __name__=='__main__':main()
