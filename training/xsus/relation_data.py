"""VIII.26 reproducible multilingual source relation evidence.
UD direct syntactic links are upstream annotations. CLDR cards/queries
are authored realizations of structured source values, not human QA.
"""
import argparse,collections,hashlib,json,re
from pathlib import Path
from grounding_data import ROOT,require,digest
from contextual_data import norm,stable
DIR=ROOT/'data/xsus-relation-v16'
LANGS=('en','fr','sq')
MODES=('train','calibration','challenge')
ROLES=('nsubj','obj','obl')
WORD=re.compile(r'[^\W_]+',re.UNICODE)
BLOCK=re.compile(r'\b(?:massacr\w*|terror\w*|assassin\w*|kill\w*|murder\w*|weapon\w*|gun\w*|shoot\w*|bomb\w*|attack\w*|battle\w*|slaughter\w*|execut\w*|genocid\w*|suicid\w*|explosi\w*|casualt\w*|rape\w*|sex\w*|nazi\w*|dosage\w*|mort\w*|meurtr\w*|fusill\w*|attentat\w*|arme\w*|viol\w*|g[ée]nocid\w*|suicid\w*|vras\w*|vrau|vrar\w*|arm[ëa]\w*|bomb\w*|sulm\w*|luft\w*|vet[ëe]vras\w*|shp[ëe]rth\w*)\b',re.I)
UD_LIMIT={'train':360,'calibration':140,'challenge':180}
def filehash(raw):return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
def source(root,entry):
    p=root/entry['local'];raw=p.read_bytes()
    require(len(raw)==entry['bytes'] and filehash(raw)==entry['blobSha'],'Pinned source checksum '+entry['path'])
    return raw
def surface(text):return [(m.start(),m.end(),m.group()) for m in WORD.finditer(text)]
def conllu_sentences(text):
    doc=None
    for block in re.split(r'\n\s*\n',text.strip()):
        comments={};rows=[]
        for line in block.splitlines():
            if line.startswith('# '):
                if ' = ' in line: k,v=line[2:].split(' = ',1);comments[k]=v
            elif line and not line.startswith('#'):
                parts=line.split('\t')
                if len(parts)==10:rows.append(parts)
        if 'newdoc id' in comments:doc=comments['newdoc id']
        if 'sent_id' in comments and 'text' in comments:yield comments,doc,rows

def ud_sentence(c,doc,rows,lang,orig):
    t=c['text']
    if not 35<=len(t)<=360 or BLOCK.search(t) or re.search(r'https?://|\S+@\S+|\b\d{7,}\b',t):return None
    words=surface(t)
    if not 7<=len(words)<=45:return None
    spans={(a,b):i for i,(a,b,_) in enumerate(words)};mapping={};byid={}
    cursor=0;skip=set()
    # Align exact surface forms. Multiword-token components are not exposed
    # as independent surface tokens; skip any dependent/head that cannot be
    # represented by a contiguous raw word span.
    for r in rows:
        ident,form=r[:2]
        if '.' in ident:continue
        if '-' in ident:
            a,b=map(int,ident.split('-'));skip.update(range(a,b+1))
        else:
            i=int(ident);byid[i]=r
            if i in skip:continue
        while cursor<len(t) and t[cursor].isspace():cursor+=1
        if not t.startswith(form,cursor):return None
        start=cursor;cursor+=len(form)
        if '-' not in ident and (start,cursor) in spans:mapping[int(ident)]=spans[start,cursor]
    if t[cursor:].strip():return None
    links=[]
    for i,r in byid.items():
        role=r[7].split(':')[0];h=int(r[6]) if r[6].isdigit() else -1
        if role not in ROLES or i not in mapping or h not in mapping or byid[h][3] not in ('VERB','AUX'):continue
        links.append(dict(head=mapping[h],dependent=mapping[i],role=role,upstreamHead=h,upstreamDependent=i,upstreamRelation=r[7]))
    if len(links)<2 or len({x['role'] for x in links})<2:return None
    # Gold labels only; parser annotations are not exposed at inference.
    if lang=='sq':
        group=c.get('source','').split(' - ')[0].strip()
        if not group:return None
        # Exclude source whose title or content is conflict-specific.
        if BLOCK.search(c.get('source','')) or 'Ushtris' in c.get('source',''):return None
        g='sq-author:'+group
    elif doc:g=lang+':doc:'+doc
    else:
        # GSD does not consistently expose original document IDs; a proxy
        # contiguous block inside the official split is not article identity.
        num=re.search(r'(\d+)$',c['sent_id']);g=lang+':'+orig+':block:'+str(int(num.group(1))//30 if num else 0)
    predicates=[]
    for hi in sorted({x['upstreamHead'] for x in links}):
        directed=[(j,r[7].split(':')[0]) for j,r in byid.items() if r[6]==str(hi) and r[7].split(':')[0] in ROLES]
        present=sorted({rel for j,rel in directed});incomplete=sorted({rel for j,rel in directed if j not in mapping})
        predicates.append(dict(head=mapping[hi],present=present,incomplete=incomplete))
    return dict(id=lang+':'+c['sent_id'],language=lang,originalSplit=orig,group=g,text=t,source=c.get('source'),links=links,predicates=predicates)

def derive_ud(root,entries):
    rr={l:{k:[] for k in MODES} for l in LANGS}
    for e in entries:
        if not e['path'].endswith('.conllu'):continue
        lang=e['language'];original=e['path'].split('-')[-1].split('.')[0]
        dest={'train':'train','dev':'calibration','test':'challenge'}[original]
        for c,doc,rows in conllu_sentences(source(root,e).decode()):
            r=ud_sentence(c,doc,rows,lang,original)
            if r:rr[lang][dest].append(r)
    # Albanian source-author isolation (official splits mixed authors).
    sq=[r for k in MODES for r in rr['sq'][k]];by=collections.defaultdict(list)
    for r in sq:by[r['group']].append(r)
    # Choose deterministic source-author groups prior to scoring. Reserve
    # largest group for training, then balance remaining groups to 60/20/20.
    assigned={k:[] for k in MODES};size={k:0 for k in MODES};targets=dict(zip(MODES,[len(sq)*.6,len(sq)*.2,len(sq)*.2]))
    for g,v in sorted(by.items(),key=lambda x:(-len(x[1]),stable('v826-sq:'+x[0]))):
        dest=max(MODES,key=lambda k:(targets[k]-size[k],k));assigned[dest].extend(v);size[dest]+=len(v)
    require(all(assigned.values()),'Albanian author partition')
    rr['sq']=assigned
    out={k:[] for k in MODES};seen=set();group_modes={}
    for lang in LANGS:
        for mode in MODES:
            groups=collections.defaultdict(list)
            for r in rr[lang][mode]:groups[r['group']].append(r)
            selected=[]
            # Group-balanced deterministic sampling; at most 5 per source
            # document or proxy block (SQ authors remain entirely intact).
            for g,rs in sorted(groups.items(),key=lambda x:stable('v826-group:'+x[0])):
                cap=len(rs) if lang=='sq' else 5
                selected.extend(sorted(rs,key=lambda r:stable('v826-ud:'+r['id']))[:cap])
            selected=sorted(selected,key=lambda r:stable('v826-limit:'+r['id']))[:UD_LIMIT[mode]] if lang!='sq' else selected
            for r in selected:
                nt=(lang,norm(r['text']))
                if nt in seen:continue
                if r['group'] in group_modes and group_modes[r['group']]!=mode:continue
                seen.add(nt);group_modes[r['group']]=mode;out[mode].append({**r,'split':mode})
    return {k:sorted(v,key=lambda r:r['id']) for k,v in out.items()}

def cldr_tables(root,entries):
    files={e['path']:json.loads(source(root,e)) for e in entries if e['path'].endswith('.json')}
    def get(p):return files['cldr-json/'+p]
    cur=get('cldr-core/supplemental/currencyData.json')['supplemental']['currencyData']
    names={l:get(f'cldr-numbers-full/main/{l}/currencies.json')['main'][l]['numbers']['currencies'] for l in LANGS}
    regions=collections.defaultdict(set)
    for reg,rs in cur['region'].items():
        for r in rs:
            for code,v in r.items():
                if '_to' not in v and v.get('_tender')!='false':regions[code].add(reg)
    out=[];seen={l:set() for l in LANGS}
    def add(id,domain,ns,fs):
        if any(not isinstance(ns[l],str) or not 1<=len(ns[l])<=95 or norm(ns[l]) in seen[l] or re.search(r'[«»\n\r]',ns[l]) for l in LANGS):return
        if any(not all(isinstance(v,str) and 1<=len(v)<=95 and not re.search(r'[«»\n\r]',v) for v in m.values()) for m in fs.values()):return
        for l in LANGS:seen[l].add(norm(ns[l]))
        out.append(dict(id=id,domain=domain,names=ns,facts=fs))
    def same(s):return {l:str(s) for l in LANGS}
    for code in sorted(set.intersection(*(set(x) for x in names.values()))):
        if not re.fullmatch('[A-Z]{3}',code) or len(regions[code])!=1 or not all('displayName'in names[l][code] for l in LANGS):continue
        ns={l:names[l][code]['displayName'] for l in LANGS}
        fs=dict(identifier=same(code),fraction=same(cur['fractions'].get(code,cur['fractions']['DEFAULT'])['_digits']),region=same(next(iter(regions[code]))))
        if all('symbol-alt-narrow' in names[l][code] for l in LANGS):fs['symbol']={l:names[l][code]['symbol-alt-narrow'] for l in LANGS}
        add('currency:'+code,'currency',ns,fs)
    unit=get('cldr-core/supplemental/units.json')['supplemental']
    un={l:get(f'cldr-units-full/main/{l}/units.json')['main'][l]['units']['long'] for l in LANGS}
    keys=set.intersection(*(set(v) for v in un.values()))
    for code,e in sorted(unit['convertUnits'].items()):
        # General reference conversion fields as literal source expressions,
        # not conversion advice or executable formulas.
        if '_special' in e or '_factor' not in e:continue
        matches=[k for k in keys if k.endswith('-'+code) and all('displayName'in un[l][k] for l in LANGS)]
        if len(matches)!=1:continue
        k=matches[0]
        if k.split('-')[0] not in ('length','area','volume','mass','duration','speed','digital','angle','temperature','frequency','acceleration','electric','pressure'):continue
        ns={l:un[l][k]['displayName'] for l in LANGS}
        fs=dict(identifier=same(code),reference=same(e['_baseUnit']),factor=same(e['_factor']))
        add('unit:'+code,'unit',ns,fs)
    return out

def fact_groups(entities):
    out={k:[] for k in MODES}
    for domain in ('currency','unit'):
        rr=sorted([r for r in entities if r['domain']==domain],key=lambda r:stable('v826-entity:'+r['id']))
        # Pair entities BEFORE partition; no entity crosses a split.
        pair=[rr[i:i+2] for i in range(0,len(rr)-1,2)]
        n=len(pair);a=int(n*.6);b=int(n*.8)
        for k,ps in zip(MODES,(pair[:a],pair[a:b],pair[b:])):
            for p in ps:out[k].append(dict(group=domain+':'+stable('|'.join(x['id'] for x in p))[:16],domain=domain,split=k,entities=p))
    return out

def counts(ud,facts):
    return dict(ud={k:{l:dict(sentences=sum(r['language']==l for r in rs),groups=len({r['group'] for r in rs if r['language']==l}),links=sum(len(r['links']) for r in rs if r['language']==l)) for l in LANGS} for k,rs in ud.items()},
                facts={k:dict(pairs=len(v),entities=sum(len(g['entities']) for g in v),sourceFacts=sum(len(r['facts']) for g in v for r in g['entities']),domains=dict(collections.Counter(g['domain'] for g in v))) for k,v in facts.items()})
def load():
    ud={k:[] for k in MODES}
    for k in MODES:
        ud[k]=[json.loads(line) for p in sorted((DIR/'ud').glob(k+'-*.jsonl')) for line in p.read_text().splitlines()]
        require(ud[k]==sorted(ud[k],key=lambda r:r['id']),'UD ordering')
    facts=json.loads((DIR/'fact-pairs.json').read_text())
    meta=json.loads((DIR/'provenance.json').read_text())
    require(counts(ud,facts)==meta['counts'],'Pinned source counts')
    ids=set();groups={};texts=set();ents=set()
    for k in MODES:
        for r in ud[k]:
            require(r['split']==k and r['id'] not in ids and r['language'] in LANGS and (r['language'],norm(r['text'])) not in texts,'UD split/text isolation')
            require(r['group'] not in groups or groups[r['group']]==k,'UD group leakage');groups[r['group']]=k;ids.add(r['id']);texts.add((r['language'],norm(r['text'])))
            n=len(surface(r['text']));require(all(0<=x['head']<n and set(x['incomplete'])<=set(x['present'])<=set(ROLES) for x in r['predicates']),'Predicate completeness');require(all(0<=x['head']<n and 0<=x['dependent']<n and x['head']!=x['dependent'] and x['role'] in ROLES and x['upstreamRelation'].split(':')[0]==x['role'] for x in r['links']),'UD link contract')
        for g in facts[k]:
            require(g['split']==k and len(g['entities'])==2,'Fact pair contract')
            for r in g['entities']:
                require(r['id'] not in ents and set(r['names'])==set(LANGS) and all(set(v)==set(LANGS) for v in r['facts'].values()),'Entity isolation')
                ents.add(r['id'])
    return ud,facts

def derive(root,manifest):
    ud=derive_ud(root,manifest['udSources']);facts=fact_groups(cldr_tables(root,manifest['cldrSources']))
    return ud,facts

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--root',required=True,type=Path);a.add_argument('--write',action='store_true');args=a.parse_args()
    p=DIR/'provenance.json';m=json.loads(p.read_text());ud,facts=derive(args.root,m)
    if args.write:
        require(not (DIR/'fact-pairs.json').exists(),'No overwrite')
        for k,v in ud.items():
            for i in range(0,len(v),25):
                (DIR/'ud'/f'{k}-{i//25:02d}.jsonl').write_text(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in v[i:i+25]),encoding='utf-8')
        (DIR/'fact-pairs.json').write_text(json.dumps(facts,ensure_ascii=False,separators=(',',':'))+'\n')
        m['counts']=counts(ud,facts);p.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
    else:
        require((ud,facts)==load(),'Exact selected source replay')
    print('XSUS_RELATION_SOURCE_REPLAY_OK '+json.dumps(counts(ud,facts)),flush=True)
if __name__=='__main__':main()
