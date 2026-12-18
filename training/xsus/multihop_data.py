"""EntailmentBank Task 2 source replay, split and exact-overlap guards."""
import collections,hashlib,json,re,urllib.request
from pathlib import Path
from grounding_data import ROOT,require
from contextual_data import norm,stable
from multilingual_semantic_data import safe,SCI
from evidence_retrieval_study import load_sources as load_qasc,download as download_qasc
DIR=ROOT/'data/xsus-multihop-v21'
REV='daac2fdb7ab52ec3ef8f2953f59288c1edd7c2f0'
BASE='https://raw.githubusercontent.com/allenai/entailment_bank/'+REV+'/data/public_dataset/entailment_trees_emnlp2021_data_v2/dataset/task_2/'
FILES={
 'train':(1313,10867722,'c508dea8c9256e7dfa78ce4c100177a815734839','36cdb362c24755b9640ed54e671fc9c72427b6c918f79429551a0800e9055a1b'),
 'dev':(187,1537951,'fc909f2f155892e863ba0becfa03e243477c88f5','3271adc67c65149780adbd3729f6b19404ff288e1849905fc16c1c22814a28f7'),
 'test':(340,2872524,'f400415f8d5158882bf491351141b3372f8f90c1','8bba350ef207f92f9d153e3b1651d90535586a157e444fe037756a8c1cb84f0f')}
SPLITS={'train':'train','dev':'calibration','test':'challenge'}
def digest(v):return hashlib.sha256(json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode()).hexdigest()
def get_sources(root):
    root.mkdir(parents=True,exist_ok=True)
    for k,(_,size,_,_) in FILES.items():
        with urllib.request.urlopen(BASE+k+'.jsonl',timeout=90) as r:b=r.read(size+1)
        (root/(k+'.jsonl')).write_bytes(b)
def read_raw(root,k):
    n,size,blob,sha=FILES[k];b=(root/(k+'.jsonl')).read_bytes()
    require(len(b)==size and hashlib.sha256(b).hexdigest()==sha and hashlib.sha1(b'blob '+str(size).encode()+b'\0'+b).hexdigest()==blob,'EntailmentBank source integrity')
    rows=[json.loads(t) for t in b.splitlines()]
    require(len(rows)==n,'Source count')
    for i,r in enumerate(rows):r['_source_index']=i
    return rows
def parse_steps(r):
    steps=[]
    for part in r['proof'].split(';'):
        part=part.strip()
        if not part:continue
        left,right=part.split(' -> ',1);premises=[x.strip() for x in left.split('&')]
        if right=='hypothesis':target='hypothesis';claim=r['hypothesis']
        else:
            target,claim=right.split(': ',1)
            require(re.fullmatch(r'int\d+',target) and norm(claim)==norm(r['meta']['intermediate_conclusions'][target]),'Intermediate source consistency')
        steps.append(dict(premises=premises,target=target,claim=claim))
    require(len(steps)==r['length_of_proof'] or abs(len(steps)-r['length_of_proof'])<=1,'Step count')
    return steps
def graph(facts,steps,hypothesis):
    """Checked DAG for proposed proof. No source gold annotation required."""
    if not isinstance(facts,dict) or not 1<=len(facts)<=60 or not all(isinstance(k,str) and re.fullmatch(r'sent\d+',k) and isinstance(v,str) and 0<len(v)<=450 and v.strip() for k,v in facts.items()):return None
    if not isinstance(steps,list) or not 1<=len(steps)<=18 or not isinstance(hypothesis,str) or not hypothesis.strip() or len(hypothesis)>450:return None
    texts=dict(facts);anc={k:{k} for k in facts};used=set();values=[];depth={k:0 for k in facts}
    for i,step in enumerate(steps):
        if not isinstance(step,dict) or set(step)!={'premises','target','claim'}:return None
        a,b,c=step['premises'],step['target'],step['claim']
        if not isinstance(a,list) or not 1<=len(a)<=8 or not all(isinstance(t,str) and t in texts for t in a) or len(set(a))!=len(a):return None
        if not isinstance(b,str) or b in texts or not (re.fullmatch(r'int\d+',b) or b=='hypothesis'):return None
        if not isinstance(c,str) or not c.strip() or len(c)>450:return None
        if b=='hypothesis' and (i!=len(steps)-1 or norm(c)!=norm(hypothesis)): return None
        # Reject copying an antecedent as its own conclusion only when text is
        # identical? Some annotated steps paraphrase identity; retain these.
        texts[b]=c;anc[b]={b}|set.union(*(anc[t] for t in a));depth[b]=1+max(depth[t] for t in a)
        used.update(a);values.append((tuple(texts[t] for t in a),c))
    if steps[-1]['target']!='hypothesis' or any(s['target'] not in anc['hypothesis'] for s in steps):return None
    return dict(leaves=sorted(set(facts)&anc['hypothesis']),depth=depth['hypothesis'],values=values)
def extract(raw,split,blocked):
    try:
        if not all(safe(t) and len(t)<=450 for t in [raw['question'],raw['hypothesis'],raw['answer']]) or not SCI.search(raw['question']+' '+raw['hypothesis']):return None
        if any(norm(t) in blocked for t in (raw['question'],raw['hypothesis'])):return None
        facts=raw['meta']['triples'];steps=parse_steps(raw);g=graph(facts,steps,raw['hypothesis'])
        if g is None or g['depth']<2:return None
        # Retain only safe distractors; all source proof text must be retained.
        facts={k:v for k,v in facts.items() if safe(v) and len(v)<=450 and norm(v) not in blocked}
        if any(not safe(s['claim']) or norm(s['claim']) in blocked for s in steps):return None
        if not set(g['leaves']).issubset(facts):return None
        if len(facts)-len(g['leaves'])<3 or len(set(norm(v) for v in facts.values()))!=len(facts):return None
        proof=graph(facts,steps,raw['hypothesis'])
        if proof is None:return None
        return dict(id='eb:'+raw['id']+':'+str(raw['_source_index']),group='eb:'+raw['id'],split=split,question=raw['question'],hypothesis=raw['hypothesis'],facts=facts,steps=steps,leaves=proof['leaves'],depth=proof['depth'])
    except (ValueError,TypeError,KeyError):return None
def signature(step):
    p,c=step;return (tuple(sorted(norm(t) for t in p)),norm(c))
def signatures(r):return {signature(x) for x in graph(r['facts'],r['steps'],r['hypothesis'])['values']}
def keys(r):return {norm(r['question']),norm(r['hypothesis']),r['group']}
def select(root,qascroot):
    qasc=load_qasc(qascroot);held=[r for r in qasc if r['split']=='challenge']
    # Previous benchmark labels are never fitted; only exact strings for exclusion.
    blocked={norm(t) for r in held for t in [r['question'],*r['facts']]}
    out={}
    for k,split in SPLITS.items():
        rs=[x for r in read_raw(root,k) if (x:=extract(r,split,blocked if split=='train' else set())) is not None]
        out[split]=rs
    # Protect challenge before calibration or training. Remove exact question,
    # claim, or entire inference-step matches (shared individual facts allowed).
    audits={}
    seen=set();stepseen=set()
    for split in ('challenge','calibration','train'):
        before=len(out[split]);rows=[]
        for r in sorted(out[split],key=lambda r:stable(r['id'])):
            if keys(r)&seen or signatures(r)&stepseen:continue
            rows.append(r)
        # Within-split duplicates retained; group IDs and correlated rows reported.
        seen.update(x for r in rows for x in keys(r));stepseen.update(x for r in rows for x in signatures(r))
        out[split]=rows;audits[split]=dict(filteredBeforeOverlap=before,records=len(rows),steps=sum(len(r['steps']) for r in rows),depths={str(k):v for k,v in sorted(collections.Counter(r['depth'] for r in rows).items())},digest=digest(rows))
    require(all(out[k] for k in out),'Nonempty split')
    return out,dict(revision=REV,officialCounts={k:v[0] for k,v in FILES.items()},sourceFiles={k:dict(url=BASE+k+'.jsonl',bytes=v[1],gitBlob=v[2],sha256=v[3]) for k,v in FILES.items()},priorQascExcludedStrings=len(blocked),selection=audits)
