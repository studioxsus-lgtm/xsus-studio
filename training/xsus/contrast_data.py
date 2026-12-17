"""VIII.25: new SQuAD v2 human same-document question pairs.
Only original human QA labels in the new source partitions. Previous
multilingual evaluation remains regression, not fresh evidence.
"""
import argparse,collections,hashlib,json,re
from pathlib import Path
from grounding_data import ROOT,require,digest
from contextual_data import norm,stable
from scope_data import natural,span,claim_rows
from alignment_data import fresh as prior_fresh
from alignment_model import content
DIR=ROOT/'data/xsus-contrast-v15'
PARTS=('train','calibration','challenge')
SOURCE=dict(repo='rajpurkar/SQuAD-explorer',commit='eee5fdbf62f8613a7812b03419e6b29617b74fd1',path='dataset/train-v2.0.json',blobSha='312f804dbf85888fdce3299eaa58d6ec3f0bb6b7',bytes=42123633,license='CC BY-SA 4.0')
# Curated broad educational, language, science, technology, culture and
# geography topics. Exclude sensitive or attack-specific passages/questions.
WHITELIST=(15,16,20,22,25,28,29,31,38,45,46,48,51,52,58,59,62,63,64,65,68,79,88,92,101,106,108,111,119,120,122,123,126,127,128,129,130,132,133,134,135,136,138,144,146,148,152,159,162,165,170,177,179,180,181,182,188,190,192,198,203,205,212,213,216,217,219,220,221,223,224,226,228,231,234,235,238,240,242,244,245,246,249,251,261,263,266,268,269,273,276,277,280,281,282,287,291,293,299,304,306,314,316,317,318,319,320,321,322,323,324,325,326,327,330,340,341,342,343,345,346,348,351,353,354,355,356,359,362,363,364,368,370,371,374,378,380,383,386,387,388,392,394,395,397,402,404,409,412,414,417,426,427)
BLOCK=re.compile(r'\b(?:massacr\w*|terror\w*|assassin\w*|kill\w*|murder\w*|weapon\w*|gun\w*|ammunition|shoot\w*|bomb\w*|attack\w*|battle\w*|slaughter\w*|execution\w*|genocid\w*|suicid\w*|explosi\w*|deadly|casualt\w*|dose\w*|dosage\w*|explicit\s+sex\w*)\b',re.I)
MAX_GROUPS=126
MAX_PARAGRAPHS=7
MAX_PER_CLASS=3
def blob(raw):return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
def prior_keys():
    old=natural()+prior_fresh()
    titles={norm(p['article'].replace('_',' ')) for p in old if p['language']=='en'}
    texts={norm(p['passage']) for p in old if p['language']=='en'}
    qs={q['id'] for p in old if p['language']=='en' for q in p['qas']}
    return titles,texts,qs
def derive(path):
    raw=Path(path).read_bytes();require(len(raw)==SOURCE['bytes'] and blob(raw)==SOURCE['blobSha'],'Pinned source Git blob')
    dataset=json.loads(raw);require(dataset['version']=='v2.0' and len(dataset['data'])==442,'Source dataset bounds')
    oldtitles,oldtexts,oldq=prior_keys();allgroups={};seen=set();qseen=set()
    for i in WHITELIST:
        a=dataset['data'][i];title=norm(a['title'].replace('_',' '))
        if title in oldtitles:continue
        paragraphs=[]
        for j,p in enumerate(a['paragraphs']):
            t=p['context'];nt=norm(t)
            if not 100<=len(t)<=1500 or nt in oldtexts or nt in seen or BLOCK.search(t) or re.search(r'<(?:script|iframe)',t,re.I):continue
            def valid(xs):
                out=[]
                for v in xs or []:
                    text=v.get('text');start=v.get('answer_start')
                    x=dict(text=text,start=start)
                    if isinstance(text,str) and text.strip() and not BLOCK.search(text) and span(x,t) and x not in out:out.append(x)
                return out
            qas=[]
            for q in p['qas']:
                question=q['question'];ident=q['id']
                if ident in oldq or ident in qseen or not 6<=len(question)<=300 or BLOCK.search(question):continue
                impossible=q.get('is_impossible') is True;ans=valid(q.get('answers'));pla=valid(q.get('plausible_answers'))
                if not (pla if impossible else ans):continue
                qas.append(dict(id=ident,question=question,impossible=impossible,answers=[] if impossible else ans,plausible=pla if impossible else []))
            pos=sorted([q for q in qas if not q['impossible']],key=lambda q:stable('v825qa:'+q['id']))[:MAX_PER_CLASS]
            neg=sorted([q for q in qas if q['impossible']],key=lambda q:stable('v825qa:'+q['id']))[:MAX_PER_CLASS]
            if min(len(pos),len(neg))<2:continue
            # Ensure no identical normalized question with opposite labels.
            if {norm(q['question']) for q in pos}&{norm(q['question']) for q in neg}:continue
            n=min(len(pos),len(neg));selected=pos[:n]+neg[:n]
            require(len({q['id'] for q in selected})==len(selected),'Duplicate QA in source')
            seen.add(nt);qseen.update(q['id'] for q in selected)
            group=f'squadtrain:{i}';ident=f'{group}:{j}'
            paragraphs.append(dict(id=ident,group=group,source='squad',release='train-v2.0',language='en',article=a['title'],articleIndex=i,paragraphIndex=j,passage=t,qas=selected))
        if len(paragraphs)>=4:
            allgroups[f'squadtrain:{i}']=sorted(paragraphs,key=lambda p:stable('v825paragraph:'+p['id']))[:MAX_PARAGRAPHS]
    groups=sorted(allgroups,key=lambda g:stable('v825-group:'+g))[:MAX_GROUPS]
    require(len(groups)>=90,'Insufficient independent article groups')
    n=len(groups);a=int(n*.6);b=int(n*.8);parts={k:[] for k in PARTS}
    for mode,keys in zip(PARTS,(groups[:a],groups[a:b],groups[b:])):
        parts[mode]=sorted([{**r,'split':mode} for g in keys for r in allgroups[g]],key=lambda r:r['id'])
    return parts

def describe(parts):
    out={}
    for k,v in parts.items():
        qs=[q for p in v for q in p['qas']]
        out[k]=dict(paragraphs=len(v),groups=len({p['group'] for p in v}),questions=len(qs),humanAnswerable=sum(not q['impossible'] for q in qs),humanImpossible=sum(q['impossible'] for q in qs),pairs=sum(sum(not q['impossible'] for q in p['qas'])*sum(q['impossible'] for q in p['qas']) for p in v),articleIndices=sorted({p['articleIndex'] for p in v}),sha256=digest(v))
    return out

def load():
    parts={k:[] for k in PARTS};oldtitles,oldtexts,oldq=prior_keys()
    titles={};groups={};texts=set();ids=set();qs=set()
    for k in PARTS:
        for f in sorted((DIR/'natural').glob(k+'-*.jsonl')):
            for line in f.read_text().splitlines():
                p=json.loads(line);g=p['group'];t=norm(p['passage']);title=norm(p['article'].replace('_',' '))
                require(p['split']==k and p['source']=='squad' and p['release']=='train-v2.0' and p['language']=='en','Source contract')
                require(g=='squadtrain:'+str(p['articleIndex']) and p['id']==g+':'+str(p['paragraphIndex']) and p['id'] not in ids and p['articleIndex'] in WHITELIST,'Record ID')
                require(g not in groups or groups[g]==k,'Group leakage');groups[g]=k
                require(title not in oldtitles and (title not in titles or titles[title]==g) and t not in texts and t not in oldtexts,'Article or text leakage')
                titles[title]=g;texts.add(t);ids.add(p['id'])
                require(100<=len(p['passage'])<=1500 and not BLOCK.search(p['passage']),'Passage bounds')
                require(2<=sum(q['impossible'] for q in p['qas'])==sum(not q['impossible'] for q in p['qas'])<=MAX_PER_CLASS,'Same passage balanced classes')
                for q in p['qas']:
                    require(q['id'] not in oldq and q['id'] not in qs and 6<=len(q['question'])<=300 and type(q['impossible']) is bool and not BLOCK.search(q['question']),'Original QA ID')
                    require((q['impossible'] and q['plausible'] and not q['answers']) or (not q['impossible'] and q['answers'] and not q['plausible']),'Original label')
                    require(all(span(v,p['passage']) for v in q['answers']+q['plausible']),'Exact source span');qs.add(q['id'])
                parts[k].append(p)
        parts[k].sort(key=lambda p:p['id'])
    meta=json.loads((DIR/'provenance.json').read_text())
    require(meta['source']==SOURCE and meta['counts']==describe(parts),'Pinned corpus manifest')
    return parts

def question_rows(records):
    out=[]
    for p in records:
        for q in p['qas']:
            out.append(dict(id='squadtrain:'+q['id'],group=p['group'],paragraph=p['id'],language=p['language'],source=p['source'],split=p['split'],question=q['question'],passage=p['passage'],label=int(not q['impossible']),kind='human-impossible' if q['impossible'] else 'human-answerable'))
    return out

def pairs(rows):
    by=collections.defaultdict(list)
    for i,r in enumerate(rows):by[r['paragraph']].append(i)
    result=[]
    for ix in by.values():
        ps=[i for i in ix if rows[i]['label']==1];ns=[i for i in ix if rows[i]['label']==0]
        if not ps or not ns:continue
        for a in ps:
            for b in ns:
                x=set(content(rows[a]['question']));y=set(content(rows[b]['question']))
                sim=len(x&y)/max(1,len(x|y))
                result.append((a,b,sim))
    return result

def write(path):
    data=derive(path)
    for k,rs in data.items():
        for i in range(0,len(rs),24):
            p=DIR/'natural'/f'{k}-{i//24:02d}.jsonl'
            require(not p.exists(),'Refuse overwrite')
            p.write_text(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rs[i:i+24]),encoding='utf-8')
    manifest=dict(schema=1,source=SOURCE,selection=dict(articleWhitelist=list(WHITELIST),maxGroups=MAX_GROUPS,maxParagraphs=MAX_PARAGRAPHS,maxPerClass=MAX_PER_CLASS,method='curated titles; blocked sensitive terms; deterministic hash selection; disjoint title, question ID and exact passage from VIII.23/24; balanced original human classes per paragraph; 60/20/20 article split'),counts=describe(data),license='CC BY-SA 4.0',notes='New articles from official SQuAD train-v2.0, not independent collection methodology. No source truth claims. Prior FR/SQ are regression only; no new native FR/SQ human impossible labels.')
    (DIR/'provenance.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(manifest['counts'],indent=2))

if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--source',required=True,type=Path);a.add_argument('--write',action='store_true');args=a.parse_args()
    if args.write:write(args.source)
    else:
        require(derive(args.source)==load(),'Source extraction replay mismatch');print('XSUS_CONTRAST_SOURCE_REPLAY_OK',json.dumps(describe(load())))
