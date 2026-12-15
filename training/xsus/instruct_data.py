"""Frozen multilingual instruction/dialogue partitions for experimental tuning."""
import collections
import hashlib
import json
import pathlib
import re
import unicodedata
from scale import LANGS, digest, require

ROOT=pathlib.Path(__file__).resolve().parents[2]
DIR=ROOT/'data/xsus-conversation-v2'
SOURCES={'instruction':ROOT/'data/xsus-instruction-corpus.json','dialogue':ROOT/'data/xsus-dialogue-corpus.json','new':DIR/'examples.tsv'}
KINDS={'definition','grammar','plural','tense','explanation','conversation','naming','correction','extraction','format','reasoning','context'}
KEY=re.compile(r'[a-z0-9][a-z0-9-]{0,95}')


def clean(s):
    require(isinstance(s,str) and 0<len(s)<=600 and s==s.strip(),'Invalid turn length or whitespace')
    require(s==unicodedata.normalize('NFC',s) and not any(unicodedata.category(c) in ('Cc','Cs','Cf') for c in s),'Invalid turn Unicode/control character')
    require(not re.search(r'(?:^|\s)(?:User|Assistant):',s,re.I),'Reserved role delimiter')
    return s


def norm(s):
    return ' '.join(s.casefold().split())


def prompt(r):
    return ''.join(f'{m["role"].title()}: {m["content"]}\n' for m in r['history'])+f'User: {r["question"]}\nAssistant: '


def validate(parts):
    require(set(parts)=={'training','evaluation'},'Invalid partitions')
    ids=set(); groups={}; contexts={}; buckets=collections.defaultdict(list); by_split={}
    for split,recs in parts.items():
        require(isinstance(recs,list) and 0<len(recs)<=3000,'Record budget')
        langs=collections.Counter(); by_split[split]=langs
        for r in recs:
            require(set(r)=={'id','group','language','kind','origin','history','question','answer'},'Invalid record schema')
            rid,group,lang=r['id'],r['group'],r['language']
            require(isinstance(rid,str) and KEY.fullmatch(rid) and rid not in ids and isinstance(group,str) and KEY.fullmatch(group),'Invalid/duplicate id or group')
            require(lang in LANGS and r['kind'] in KINDS and r['origin'] in SOURCES,'Invalid language/category/origin')
            require(groups.get(group,split)==split,'Source group crosses partition'); groups[group]=split; ids.add(rid); langs[lang]+=1
            h=r['history']; require(isinstance(h,list) and len(h)%2==0 and len(h)<=6,'History must be complete alternating turns')
            for i,m in enumerate(h):
                require(isinstance(m,dict) and set(m)=={'role','content'} and m['role']==('user' if i%2==0 else 'assistant'),'Invalid history role order'); clean(m['content'])
            clean(r['question']); clean(r['answer']); require((r['kind']=='context')==bool(h),'Context category requires history')
            require(len(prompt(r))<=1600,'Prompt budget'); k=(lang,norm(prompt(r))); require(k not in contexts,'Duplicate serialized prompt'); contexts[k]=split
            if r['kind']=='context': buckets[(split,group,lang)].append(r)
        require(set(langs)==set(LANGS) and max(langs.values())/min(langs.values())<=3,'Unbalanced languages')
    for (_,group,lang),rs in buckets.items():
        require(len(rs)==2 and rs[0]['question']==rs[1]['question'] and rs[0]['history'][:-1]==rs[1]['history'][:-1],'Invalid paired context group')
        require(rs[0]['history'][-1]['content']!=rs[1]['history'][-1]['content'] and rs[0]['answer']!=rs[1]['answer'],'Context pair must change answer and previous assistant turn')
    return parts


def load(manifest=DIR/'manifest.json',sources=SOURCES):
    meta=json.loads(pathlib.Path(manifest).read_text(encoding='utf-8'))
    require(set(meta)=={'version','license','provenance','sourceSha256'} and meta['version']=='1.0.0' and meta['license']=='CC0-1.0' and meta['provenance']=='original-synthetic','Invalid manifest')
    require(set(meta['sourceSha256'])==set(sources)==set(SOURCES),'Invalid source manifest')
    raw={}
    for key,p in sources.items():
        p=pathlib.Path(p); require(p.stat().st_size<=2*1024*1024,'Source size limit'); raw[key]=p.read_bytes()
        require(hashlib.sha256(raw[key]).hexdigest()==meta['sourceSha256'][key],'Source checksum mismatch: '+key)
    parts={'training':[],'evaluation':[]}
    for source in ('instruction','dialogue'):
        data=json.loads(raw[source]); require(data.get('version')=='1.0.0' and data.get('license')=='CC0-1.0','Invalid legacy source')
        for split in parts:
            for r in data[split]:
                rid=f'{source}-{r["id"]}'
                parts[split].append(dict(id=rid,group=f'{source}-{r.get("group",r["id"])}',language=r['language'],kind=r.get('category','context'),origin=source,history=r.get('history',[]),question=r.get('instruction',r.get('question')),answer=r['answer']))
    for n,line in enumerate(raw['new'].decode('utf-8').splitlines(),1):
        if not line or line.startswith('#'): continue
        cells=line.split('\t'); require(len(cells)==9,f'Invalid TSV row {n}')
        split,group,lang,v,kind,u,a,q,y=cells; require(split in ('train','eval') and v in ('a','b'),'Invalid split/variant')
        require(bool(u)==bool(a),'Incomplete history pair'); h=[dict(role='user',content=u),dict(role='assistant',content=a)] if u else []
        parts['training' if split=='train' else 'evaluation'].append(dict(id=f'new-{group}-{lang}-{v}',group=f'new-{group}',language=lang,kind=kind,origin='new',history=h,question=q,answer=y))
    return validate(parts)


def audit(parts):
    return dict(datasetSha256=digest(parts),evaluationSha256=digest(parts['evaluation']),partitions={split:dict(records=len(rows),languages=dict(sorted(collections.Counter(r['language'] for r in rows).items())),origins=dict(sorted(collections.Counter(r['origin'] for r in rows).items())),kinds=dict(sorted(collections.Counter(r['kind'] for r in rows).items())),contextPairs=sum(r['kind']=='context' for r in rows)//2,groups=len({r['group'] for r in rows})) for split,rows in parts.items()},notes='Source-byte checks, exact prompt deduplication and group isolation; no semantic/cross-language leakage guarantee. Original synthetic source declarations, not independently verified.')
