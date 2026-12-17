"""VIII.24: source-disjoint fresh natural QA and document-only answerability."""
import collections,json,hashlib
from grounding_data import ROOT,require,digest
from scope_data import DIR as PREVIOUS,natural,natural_splits,span,whole,claim_rows
from contextual_data import norm,stable
DIR=ROOT/'data/xsus-alignment-v14'

def fresh():
    old=natural()
    oldgroups={r['group'] for r in old}
    oldquestions={r['source']+':'+q['id'] for r in old for q in r['qas']}
    oldtexts={(r['language'],norm(r['passage'])) for r in old}
    meta=json.loads((DIR/'provenance.json').read_text())
    out=[];ids=set();qids=set();texts=set()
    for f in sorted((DIR/'fresh').glob('part-*.jsonl')):
        for line in f.read_text().splitlines():
            p=json.loads(line);src=p['source'];g=src+':'+str(p['articleIndex'])
            require(src in ('squad','piaf') and p['language']==('en' if src=='squad' else 'fr'),'Source/language')
            textkey=(p['language'],norm(p['passage']))
            require(p['id']==g+':'+str(p['paragraphIndex']) and p['id'] not in ids and g not in oldgroups and textkey not in oldtexts and textkey not in texts,'Fresh article/paragraph isolation')
            require(100<=len(p['passage'])<=1400 and p['qas'] and p['article'],'Fresh passage bounds')
            ids.add(p['id']);texts.add(textkey)
            for q in p['qas']:
                key=src+':'+q['id'];require(key not in qids and key not in oldquestions and 6<=len(q['question'])<=300,'Fresh question identity');qids.add(key)
                require(type(q['impossible']) is bool and ((q['impossible'] and src=='squad' and not q['answers'] and q['plausible']) or (not q['impossible'] and q['answers'] and not q['plausible'])),'Fresh QA contract')
                require(all(span(v,p['passage']) for v in q['answers']+q['plausible']),'Fresh annotation offsets')
            out.append({**p,'group':g,'split':'freshChallenge'})
    for s,expected in meta['counts'].items():
        rows=[p for p in out if p['source']==s];qs=[q for p in rows for q in p['qas']]
        actual=dict(paragraphs=len(rows),groups=len({p['group'] for p in rows}),questions=len(qs),positive=sum(not q['impossible'] for q in qs),impossible=sum(q['impossible'] for q in qs),articleIndices=sorted({p['articleIndex'] for p in rows}))
        require(actual==expected,'Fresh source counts')
    return sorted(out,key=lambda r:r['id'])

def group_folds(rows,n=3):
    require(rows and all(p['split']=='train' for p in rows) and n==3,'Crossfit train only')
    folds=[[] for _ in range(n)]
    for src in ('squad','piaf'):
        groups=collections.defaultdict(list)
        for p in rows:
            if p['source']==src:groups[p['group']].append(p)
        weights=[0]*n
        for g,rs in sorted(groups.items(),key=lambda x:(-sum(len(p['qas']) for p in x[1]),stable('v824:'+x[0]))):
            i=min(range(n),key=lambda j:(weights[j],j));folds[i].extend(rs);weights[i]+=sum(len(p['qas']) for p in rs)
    require(all(folds) and sum(map(len,folds))==len(rows),'Crossfit fold count')
    require(all(not ({r['group'] for r in a}&{r['group'] for r in b}) for i,a in enumerate(folds) for b in folds[i+1:]),'Crossfit group leakage')
    return [sorted(f,key=lambda r:r['id']) for f in folds]

def make_rows(records,mode):
    require(records and all(p['split']==mode for p in records),'Row split')
    sq=mode=='sqChallenge';parentmode='challenge' if mode=='freshChallenge' else mode
    claims=claim_rows([{**p,'split':parentmode} for p in records],parentmode)
    claims=[{**r,'split':mode} for r in claims]
    answerability=[]
    def add(p,q,doc,y,kind,ident):
        answerability.append(dict(id=ident,group=p['group'],source=p['source'],language=p['language'],split=mode,question=q,passage=doc,label=int(y),kind=kind))
    for p in records:
        if sq:
            add(p,p['question'],p['passage'],True,'authored-answerable',p['id']+':answerable')
            add(p,p['missingQuestion'],p['passage'],False,'authored-impossible',p['id']+':missing')
        else:
            for q in p['qas']:
                add(p,q['question'],p['passage'],not q['impossible'],'human-impossible' if q['impossible'] else 'human-answerable',p['source']+':'+q['id'])
    # Wrong-document negatives are weak constructed labels; keep separate.
    for r in claims:
        if r['kind']=='wrong-document':add(r,r['question'],r['passage'],False,'constructed-wrong-document',r['id']+':answerability')
    require(len({r['id'] for r in answerability})==len(answerability),'Answerability IDs')
    return answerability,claims

def splits():
    out=natural_splits();out['freshChallenge']=fresh()
    return out

def audit(parts):
    oldids={p['id'] for mode in ('train','calibration','challenge') for p in parts[mode]}
    require(not oldids&{p['id'] for p in parts['freshChallenge']},'Fresh IDs')
    return dict(schema=1,productionReady=False,sourceTruthVerified=False,partitions={k:dict(paragraphs=len(v),groups=len({p['group'] for p in v}),questions=sum(len(p['qas']) for p in v) if k!='sqChallenge' else len(v),sha256=digest(v)) for k,v in parts.items()},freshFiles={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted((DIR/'fresh').glob('*.jsonl'))},parentProvenanceSha256=hashlib.sha256((PREVIOUS/'provenance.json').read_bytes()).hexdigest(),notes='Old challenge and SQ are regression from VIII.23. Fresh EN/FR uses previously unselected source article groups, not a population-wide independent benchmark. French has no human impossible labels; Albanian QA authored. Constructed wrong documents and rival spans are weak labels.')
