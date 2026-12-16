"""Experimental multilingual extractive span ranking on unrestricted words.
No external inference, answer dictionary, protected token format, or answer generation.
"""
import argparse
import collections
import hashlib
import io
import json
import pathlib
import re
import unicodedata
import zipfile
import numpy as np
from grounding_data import WORD,DIR,build,digest,require

SEEDS=(17,41,83)
VARIANTS=('linear','mlp')
N_HIDDEN=24
EPOCHS=18
SUPPORT=(0.,.20,.35,.50,.65,.80,.90,.95,.98,1.01)
MARGIN=(0.,.05,.15,.30,.50)
MAX_WRONG=2
STOP=set('a an the of to for in on and or is are was were with at from by which what who where when how name state does do did it its this that their these them as into per i e te të dhe në ne për per me nga si cili cila cilin cilën cilen cilat sa ku kur kush çfarë cfare çka cka është eshte janë jane cili le la les l un une des du de d et ou où est sont a au aux en par pour avec dans quel quelle quels quelles qui quand combien nomme indique cette ce ces son sa ses il elle ils qui que qu sur'.split())
TYPE={
'person':r'\b(?:who|kush|qui|person|personne|organizer|organisateur|koordinator|coordinateur)\b',
'place':r'\b(?:where|ku|ou|lieu|location|localisation|venue|city|ville|qytet|vend|vendndodh)\w*',
'date':r'\b(?:when|kur|quand|date|year|annee|vit|dit[eë]|day|jour|data|daten)\w*',
'amount':r'\b(?:how long|how many|how much|how high|sa|combien|duree|duration|kohezgjat|altitude|lartesi|height|amount|quantite)\w*',
'material':r'\b(?:material|materiau|matiere|substance|lende|lend)\w*',
'title':r'\b(?:title|titull|titre|oeuvre|œuvre|veper|work|piece|pjese|named|called|nomm|quhet|appelle)\w*',
}
PAT={k:re.compile(v) for k,v in TYPE.items()}
ROLE={
'person':r'\b(?:coordin|organ|respons|led|lead|drejt|pergjegj|prepar|organis)\w*',
'place':r'\b(?:venue|locat|situ|place|find|visitor|vend|zhvill|gjej|trouv|lieu|deroul)\w*',
'date':r'\b(?:date|day|start|begin|open|schedul|hap|nis|fill|kalendar|date|jour|debut|commen|ouvert)\w*',
'amount':r'\b(?:durat|last|time|spend|allow|minutes|kohe|zgjat|kaloj|minuta|duree|temps|pass|minute)\w*',
'material':r'\b(?:material|substance|made|build|construct|lend|ndert|perdor|materiau|matiere|fabriqu|construct)\w*',
'title':r'\b(?:title|work|piece|present|feature|titull|vepr|pjes|paraqit|oeuvr|œuvr|titre)\w*',
}
RP={k:re.compile(v) for k,v in ROLE.items()}
UNIT=set('minutes minuta minute hours ore heure heures metres metra metres meters kilometers kilometra kilometres kilograms kilogram kg years vite ans days dite jours'.split())
PRE=set('is was are as at in on from by of named called titled for le la du de en par a au comme nomme est porte nga ne me si eshte per titullohet quhet'.split())
STOPN={''.join(c for c in unicodedata.normalize('NFKD',t.casefold()) if not unicodedata.combining(c)) for t in STOP}
def norm(t):return ''.join(c for c in unicodedata.normalize('NFKD',t.casefold()) if not unicodedata.combining(c)).replace('’',"'")
def stem(t):return t[:4] if len(t)>=5 else t
def toks(t):return [(m[0],norm(m[0]),m.start(),m.end()) for m in WORD.finditer(t)]
def meaningful(ts):return {stem(x[1]) for x in ts if x[1] not in STOPN and len(x[1])>1}
def split_sentences(p):
    # Split at terminal punctuation followed by whitespace, preserve exact offsets.
    out=[];start=0
    for m in re.finditer(r'(?<=[.!?])\s+',p):
        if p[start:m.start()].strip():out.append((start,m.start()))
        start=m.end()
    if p[start:].strip():out.append((start,len(p)))
    return out
def question_types(q):
    n=norm(q);return np.array([float(bool(p.search(n))) for p in PAT.values()],dtype=np.float32)
def similarity(a,b):return len(a&b)/max(1,len(a))
def sentence_info(p,q):
    qt=toks(q);qs=meaningful(qt);exact={x[1] for x in qt if x[1] not in STOPN and len(x[1])>1}
    anchors={x[1] for i,x in enumerate(qt) if i>0 and x[0][0].isupper() and x[1] not in STOPN}
    qtype=question_types(q);qrole=np.array([float(bool(v.search(norm(q)))) for v in RP.values()],dtype=np.float32)
    info=[]
    for a,b in split_sentences(p):
        words=toks(p[a:b]);st=meaningful(words);ss={x[1] for x in words};sr=np.array([float(bool(v.search(norm(p[a:b])))) for v in RP.values()]);over=similarity(qs,st);anc=similarity(anchors,ss);em=similarity(exact,ss);role=float(np.dot(qrole,sr))/max(1.,float(qrole.sum()))
        info.append((a,b,words,over,anc,em,role))
    return qt,qs,exact,anchors,qtype,qrole,info

def candidates(p,q):
    require(isinstance(p,str) and isinstance(q,str) and 0<len(p)<=5000 and 0<len(q)<=700,'Input size bounds')
    qt,qs,exact,anchors,qtype,qrole,info=sentence_info(p,q);require(info and len(info)<=50,'Sentence count bounds')
    best=max(x[3] for x in info);bestanc=max(x[4] for x in info);anchor_count=sum(bool(x[4]) for x in info);mean_overlap=sum(x[3] for x in info)/len(info);rows=[];fs=[];heur=[]
    for si,(a,b,ws,over,anc,em,role) in enumerate(info):
        if not ws:continue
        matched=[j for j,w in enumerate(ws) if w[1] in exact or w[1] in anchors];n=len(ws)
        for i in range(n):
          for j in range(i,min(i+5,n)):
            words=ws[i:j+1];text=p[a+words[0][2]:a+words[-1][3]]
            if any(c in text for c in '.!?;:') or len(text)>90:continue
            u=[w[1] for w in words];orig=[w[0] for w in words];cx=set(u);length=len(words);cap=sum(w[0].isupper() for w in orig)/length;nums=sum(w.isdigit() for w in u)/length;hasnum=float(any(w.isdigit() for w in u));month=float(any(w in UNIT or w in {'january','february','march','april','may','june','july','august','september','october','november','december','janar','shkurt','mars','prill','maj','qershor','korrik','gusht','shtator','tetor','nentor','dhjetor','janvier','fevrier','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'} for w in u))
            qover=similarity(cx,exact);inside=similarity(qs,meaningful(words));aover=similarity(cx,anchors);startstop=float(u[0] in STOPN);endstop=float(u[-1] in STOPN);before=ws[i-1][1] if i else '';after=ws[j+1][1] if j+1<n else '';bc=float(i>0 and ws[i-1][0][0].isupper());ac=float(j+1<n and ws[j+1][0][0].isupper());near=min((min(abs(i-m),abs(j-m)) for m in matched if m<i or m>j),default=n)
            left=meaningful(ws[max(0,i-5):i]);right=meaningful(ws[j+1:j+6]);qnear=similarity(qs,left|right)
            shape=np.array([cap,hasnum,nums,month,float(length>1),float(cap==1 and length>1),float(hasnum and month),float(not hasnum and cap<.5)],dtype=np.float32)
            x=[0.,over,anc,em,role,best,over-best,bestanc,anc-bestanc,anchor_count/5,mean_overlap,si/max(1,len(info)-1),len(info)/10,n/40,i/max(n,1),(n-1-j)/max(n,1),length/5,qover,inside,aover,startstop,endstop,float(before in PRE),float(after in STOPN),float(i==0),float(j==n-1),bc,ac,float(near<=2),min(near,20)/20,qnear,similarity(qs,left),similarity(qs,right),float(i>0 and ws[i-1][1].isdigit()),float(j+1<n and ws[j+1][1].isdigit()),float(any(w in UNIT for w in u)),float(len(text))/90]
            x+=list(shape)+list(qtype)+list(qrole)+list(np.outer(qtype,shape).ravel())
            rows.append(dict(answer=text,start=a+words[0][2],end=a+words[-1][3],sentence=si));fs.append(x)
            # Fixed comparison only; calibrated independently before test.
            fit=float(np.dot(qtype,np.array([cap,cap,hasnum,hasnum,1-cap,cap])))/max(1.,float(qtype.sum()))
            heuristic=2.2*over+2.2*anc+.5*role+.4*fit+.20*qnear-.9*qover-.9*aover-.5*(startstop+endstop)-.25*(bc+ac)+.12*float(j==n-1)-.07*length
            heur.append(heuristic)
    require(rows and len(rows)<=5000,'Candidate budget')
    # Null receives the same global summary, never source labels.
    null=np.zeros(len(fs[0]),dtype=np.float32);null[0]=1;null[5]=best;null[7]=bestanc;null[9]=anchor_count/5;null[10]=mean_overlap;null[12]=len(info)/10;null[45:51]=qtype;null[51:57]=qrole
    return [dict(answer=None,start=None,end=None,sentence=None)]+rows,np.vstack((null,np.array(fs,dtype=np.float32))),np.array([.50]+heur,dtype=np.float32)
def prepare(rows,train=False,seed=1):
    if train:require(all(r['split'] in ('train','knowledgeTrain','sourceTrain') for r in rows),'Training split restricted')
    out=[];rng=np.random.default_rng(seed)
    for r in rows:
        c,x,h=candidates(r['passage'],r['question']);gold=[i for i,v in enumerate(c) if v['start']==r['start'] and v['end']==r['end']];target=gold[0] if gold else -1
        if train and target<0:continue
        if train:
            top=np.argsort(-h[1:])[:36]+1;pool=np.setdiff1d(np.arange(1,len(c)),top);random=rng.choice(pool,min(12,len(pool)),replace=False);indices=np.unique(np.r_[0,top,random,target]);target=int(np.where(indices==target)[0][0]);x=x[indices];h=h[indices];c=[c[i] for i in indices]
        out.append(dict(id=r['id'],candidates=c,x=x,heur=h,target=target,fitAllowed=bool(train)))
    return out
def standardize(p):x=np.concatenate([r['x'] for r in p]);return x.mean(axis=0),np.maximum(x.std(axis=0),.05)
def forward(x,m):
    z=np.clip((x-m['mean'])/m['scale'],-12,12)
    if m['variant']=='linear':return z@m['w']+m['b'][0],z,None
    h=np.tanh(z@m['w']+m['b']);return h@m['w2']+m['b2'][0],z,h
def train(prepared,variant,seed,epochs=EPOCHS):
    require(variant in VARIANTS and seed in SEEDS and 1<=epochs<=EPOCHS and prepared and all(r['fitAllowed'] for r in prepared),'Invalid fit config')
    rng=np.random.default_rng(seed);mean,scale=standardize(prepared);d=len(mean);m=dict(variant=variant,seed=seed,mean=mean,scale=scale)
    if variant=='linear':m.update(w=rng.normal(0,.01,d).astype(np.float32),b=np.zeros(1,dtype=np.float32));keys=('w','b')
    else:m.update(w=rng.normal(0,.08,(d,N_HIDDEN)).astype(np.float32),b=np.zeros(N_HIDDEN,dtype=np.float32),w2=rng.normal(0,.08,N_HIDDEN).astype(np.float32),b2=np.zeros(1,dtype=np.float32));keys=('w','b','w2','b2')
    ms={k:np.zeros_like(m[k]) for k in keys};vs={k:np.zeros_like(m[k]) for k in keys};step=0;losses=[]
    for epoch in range(epochs):
        order=rng.permutation(len(prepared));tot=0.
        for n in range(0,len(order),24):
            rs=[prepared[i] for i in order[n:n+24]];sizes=np.array([len(r['x']) for r in rs]);starts=np.r_[0,np.cumsum(sizes)[:-1]];x=np.concatenate([r['x'] for r in rs]);target=starts+np.array([r['target'] for r in rs]);score,z,h=forward(x,m);shift=score-np.repeat(np.maximum.reduceat(score,starts),sizes);e=np.exp(shift);p=e/np.repeat(np.add.reduceat(e,starts),sizes);tot+=float(-np.log(np.maximum(p[target],1e-20)).sum());p[target]-=1.;g=p/len(rs)
            if variant=='linear':gr=dict(w=z.T@g,b=np.array([g.sum()],dtype=np.float32))
            else:
                dh=(g[:,None]*m['w2'][None,:])*(1-h*h);gr=dict(w=z.T@dh,b=dh.sum(axis=0),w2=h.T@g,b2=np.array([g.sum()],dtype=np.float32))
            step+=1
            for k in keys:
                delta=gr[k]+.0001*m[k];ms[k]=.9*ms[k]+.1*delta;vs[k]=.999*vs[k]+.001*delta*delta;m[k]-=.006*(ms[k]/(1-.9**step))/(np.sqrt(vs[k]/(1-.999**step))+1e-8)
        losses.append(tot/len(prepared))
    require(all(np.isfinite(m[k]).all() for k in keys),'Nonfinite model')
    return m,dict(variant=variant,seed=seed,examples=len(prepared),updates=step,epochs=epochs,parameters=sum(m[k].size for k in keys),initialEpochLoss=losses[0],lastEpochLoss=losses[-1])
def proposal(models,rows):
    out=[]
    for r in rows:
        if models:
            votes=[]
            for m in models:
                s=forward(r['x'],m)[0];p=np.exp(s-s.max());votes.append(p/p.sum())
            v=np.stack(votes);p=v.mean(axis=0);top=int(np.argmax(p));agree=bool(np.all(v.argmax(axis=1)==top))
        else:
            s=r['heur']*2.;p=np.exp(s-s.max());p/=p.sum();top=int(np.argmax(p));agree=True
        cand=r['candidates'][top];runner=float(np.max(np.delete(p,top))) if len(p)>1 else 0.
        out.append(dict(id=r['id'],**cand,confidence=float(p[top]),margin=float(p[top])-runner,agreement=agree))
    return out
def apply(rows,policy):
    out=[]
    for r in rows:
        d=dict(r)
        if r['answer'] is not None and (not r['agreement'] or r['confidence']<policy['support'] or r['margin']<policy['margin']):d.update(answer=None,start=None,end=None,sentence=None,reason='below-locked-policy')
        else:d['reason']='model-abstention' if r['answer'] is None else 'source-span'
        out.append(d)
    return out
def metrics(rows,pred):
    require(len(rows)==len(pred) and all(r['id']==p['id'] for r,p in zip(rows,pred)),'Row mismatch')
    ans=sum(r['answer'] is not None for r in rows);correct=sum(r['answer'] is not None and r['answer']==p['answer'] for r,p in zip(rows,pred));wrong=sum(p['answer'] is not None and r['answer']!=p['answer'] for r,p in zip(rows,pred));false=sum(r['answer'] is not None and p['answer'] is None for r,p in zip(rows,pred));abst=sum(r['answer'] is None and p['answer'] is None for r,p in zip(rows,pred))
    return dict(records=len(rows),answerable=ans,exact=correct+abst,correctAnswers=correct,wrongAnswers=wrong,falseAbstentions=false,correctAbstentions=abst,accepted=correct+wrong)
def calibrate(rows,proposals):
    require(rows and all(r['split']=='calibration' and r['id'].startswith('v9-calibration-') for r in rows),'Calibration restricted')
    grid=[]
    for s in SUPPORT:
      for m in MARGIN:
        pol=dict(support=s,margin=m);grid.append({**pol,**metrics(rows,apply(proposals,pol))})
    best=max((r for r in grid if r['wrongAnswers']<=MAX_WRONG),key=lambda p:(p['correctAnswers'],-p['wrongAnswers'],p['support'],p['margin']))
    return {k:best[k] for k in ('support','margin')},grid
def stats(rows,pred):
    out={'total':metrics(rows,pred)}
    for k in ('language','kind','task'):
        out[k]={v:metrics([r for r in rows if r[k]==v],[p for r,p in zip(rows,pred) if r[k]==v]) for v in sorted({r[k] for r in rows})}
    return out
def paired(rows,pred,other,op):
    x={r['group']:(r,p) for r,p in zip(rows,pred) if r['answer'] is not None};both=sum(x[r['group']][0]['answer']==x[r['group']][1]['answer'] and r['answer']==p['answer'] for r,p in zip(other,op));return dict(pairs=len(other),bothCorrectAnswered=both)
def factual_pairs(rows,pred):
    first={(r['group'],r['language']):(r,p) for r,p in zip(rows,pred) if r['task']=='direct'};both=sum(first[(r['group'],r['language'])][0]['answer']==first[(r['group'],r['language'])][1]['answer'] and r['answer']==p['answer'] for r,p in zip(rows,pred) if r['task']=='paraphrase')
    return dict(pairs=len(first),bothCorrectAnswered=both)
def save(path,m,meta):
    arrays={k:v for k,v in m.items() if isinstance(v,np.ndarray)};np.savez_compressed(path,**arrays)
    return {**meta,'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'featureCount':len(m['mean'])}
def load(path,meta):
    require(meta['variant'] in VARIANTS and meta['seed'] in SEEDS and path.name==meta['file'] and 0<path.stat().st_size<=2_000_000,'Invalid checkpoint identity')
    raw=path.read_bytes();require(hashlib.sha256(raw).hexdigest()==meta['sha256'],'Checkpoint checksum mismatch');d=int(meta['featureCount']);require(1<=d<=256,'Feature count invalid')
    shapes={'mean':(d,),'scale':(d,),'w':(d,),'b':(1,)} if meta['variant']=='linear' else {'mean':(d,),'scale':(d,),'w':(d,N_HIDDEN),'b':(N_HIDDEN,),'w2':(N_HIDDEN,),'b2':(1,)}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:require(len(z.infolist())==len(shapes) and set(z.namelist())=={k+'.npy' for k in shapes} and sum(v.file_size for v in z.infolist())<1_000_000,'Invalid archive')
    with np.load(io.BytesIO(raw),allow_pickle=False) as t:arrays={k:t[k] for k in shapes}
    require(all(v.shape==shapes[k] and v.dtype==np.float32 and np.isfinite(v).all() for k,v in arrays.items()) and np.all(arrays['scale']>=.049),'Invalid tensors')
    return dict(variant=meta['variant'],seed=meta['seed'],**arrays)

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=pathlib.Path,required=True);args=a.parse_args();parts,audit=build();require(audit==json.loads((DIR/'audit.json').read_text()),'Pinned audit mismatch');args.output.mkdir(parents=True,exist_ok=False)
    trainrows=parts['train']+parts['knowledgeTrain'];require(all(r['split'] in ('train','knowledgeTrain') for r in trainrows),'Train split');tr=prepare(trainrows,True);cal=prepare(parts['calibration']);report=dict(schema=1,experimental=True,productionReady=False,audit=audit,trainingCandidateRows=len(tr),trainingRequestedRows=len(trainrows),variants={},candidateCoverage={});fitted={}
    for variant in ('heuristic',)+VARIANTS:
        models=None;metadata=[]
        if variant!='heuristic':
            fit=[train(tr,variant,s) for s in SEEDS];metadata=[save(args.output/f'{variant}-{m["seed"]}.npz',m,t) for m,t in fit];models=[load(args.output/m['file'],m) for m in metadata]
        proposals=proposal(models,cal);policy,grid=calibrate(parts['calibration'],proposals);fitted[variant]=(models,policy);report['variants'][variant]=dict(models=metadata,policy=policy,grid=grid,calibration=metrics(parts['calibration'],apply(proposals,policy)))
        print('XSUS_GROUNDING_LOCK '+json.dumps(dict(variant=variant,policy=policy,calibration=report['variants'][variant]['calibration'])),flush=True)
    # No held-out content used by fitting or policy selection.
    splits=('challenge','paraphrase','counterfactual','knowledgeRetrospective','factual');prepared={k:prepare(parts[k]) for k in splits};details={}
    for k,p in prepared.items():report['candidateCoverage'][k]=dict(answerable=sum(r['answer'] is not None for r in parts[k]),goldAvailable=sum(r['answer'] is not None and x['target']>=0 for r,x in zip(parts[k],p)))
    for variant,(models,policy) in fitted.items():
        pred={k:apply(proposal(models,prepared[k]),policy) for k in splits};v=report['variants'][variant];v['results']={k:stats(parts[k],p) for k,p in pred.items()};v['pairs']={k:paired(parts['challenge'],pred['challenge'],parts[k],pred[k]) for k in ('paraphrase','counterfactual')};v['factualPairs']=factual_pairs(parts['factual'],pred['factual']);details[variant]=pred
        print('XSUS_GROUNDING_RESULT '+json.dumps(dict(variant=variant,challenge=v['results']['challenge']['total'],factual=v['results']['factual']['total'],pairs=v['pairs'],factualPairs=v['factualPairs'])),flush=True)
    report['notes']='All candidates are exact source substrings of up to five words; no proprietary pretrained model, no answer lookup. Matched independent CPU linear/MLP models with engineered lexical, shape and local-context features. Frozen heuristics independently calibrated. Training candidates subsampled, inference full bounded candidates. Factual holdout original source paraphrases, not human-reviewed native corpus. No claims of general knowledge or production readiness.'
    (args.output/'summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');(args.output/'predictions.json').write_text(json.dumps(details,indent=2,ensure_ascii=False)+'\n');print('XSUS_GROUNDING_COMPLETE',flush=True)
if __name__=='__main__':main()
