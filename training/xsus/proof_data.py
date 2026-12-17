"""VIII.27: pinned locale display records, entity-isolated evidence challenges.

Source strings are CLDR snapshot values; questions, scenarios and all negative
labels are constructed. No human QA or general factual truth claim.
"""
import argparse,collections,hashlib,json,re
from pathlib import Path
from grounding_data import ROOT,require
from contextual_data import stable
from relation_data import filehash
DIR=ROOT/'data/xsus-proof-v17'
LANGS=('en','fr','sq')
MODES=('train','calibration','challenge')
FIELDS=('identifier','name.en','name.fr','name.sq')
KINDS={'languages':('language',r'[a-z]{2,3}',96),'scripts':('script',r'[A-Z][a-z]{3}',40),'territories':('territory',r'[A-Z]{2}',84)}
REPO='unicode-org/cldr-json'
REVISION='7d2b9cb11cec08f4d333ad73209deb3df0711c3b'
KEY_RE=re.compile(r'(?:language:[a-z]{2,3}|script:[A-Z][a-z]{3}|territory:[A-Z]{2})\Z')
VALUE_RE=re.compile(r'[^\x00-\x1f\x7f«»\[\]]{1,95}\Z')
def canonical(v):return json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode()
def sha(v):return hashlib.sha256(canonical(v)).hexdigest()
def valid_value(s):return isinstance(s,str) and bool(VALUE_RE.fullmatch(s)) and s==s.strip()
def safe_key(s):return isinstance(s,str) and bool(KEY_RE.fullmatch(s))
def source_bytes(root,e):
    require(e['repo']==REPO and e['commit']==REVISION and 0<e['bytes']<=100000,'Source bounds')
    p=root/e['local'];require(root.resolve() in p.resolve().parents,'Path containment')
    b=p.read_bytes();require(len(b)==e['bytes'] and filehash(b)==e['blobSha'],'Source integrity')
    return b
def select(root,entries):
    expected={(l,k) for k in KINDS for l in LANGS}
    require({(e['language'],e['kind']) for e in entries if e['kind']!='license'}==expected and len(entries)==10,'Source inventory')
    by={(e['language'],e['kind']):e for e in entries}
    for e in entries:source_bytes(root,e)
    groups={m:[] for m in MODES}
    for k,(domain,pattern,cap) in KINDS.items():
        tables={l:json.loads(source_bytes(root,by[l,k]))['main'][l]['localeDisplayNames'][k] for l in LANGS}
        keys=[i for i in set.intersection(*(set(t) for t in tables.values())) if re.fullmatch(pattern,i) and all(valid_value(tables[l][i]) for l in LANGS)]
        keys=sorted(keys,key=lambda i:stable('v827:entity:'+domain+':'+i))[:cap]
        require(len(keys)==cap,'Source coverage '+k)
        pairs=[keys[i:i+2] for i in range(0,len(keys),2)];a=int(len(pairs)*.6);b=int(len(pairs)*.8)
        def record(code):
            facts={}
            for f in FIELDS:
                l='en' if f=='identifier' else f[-2:]
                e=by[l,k];value=code if f=='identifier' else tables[l][code]
                pointer='/main/'+l+'/localeDisplayNames/'+k+'/'+code
                facts[f]=dict(entity=domain+':'+code,field=f,value=value,source=dict(revision=e['commit'],path=e['path'],blobSha=e['blobSha'],pointer=pointer,selector='key' if f=='identifier' else 'value'))
            return dict(entity=domain+':'+code,facts=facts)
        for mode,ps in zip(MODES,(pairs[:a],pairs[a:b],pairs[b:])):
            for p in ps:groups[mode].append(dict(group=domain+':'+stable('|'.join(p))[:16],domain=domain,split=mode,entities=[record(i) for i in p]))
    return groups
def counts(groups):return {m:dict(groups=len(gs),entities=2*len(gs),fields=sum(len(e['facts']) for g in gs for e in g['entities']),domains=dict(collections.Counter(g['domain'] for g in gs))) for m,gs in groups.items()}
def load():
    m=json.loads((DIR/'provenance.json').read_text());g={mode:[item for f in sorted((DIR/'pairs').glob(mode+'-*.json')) for item in json.loads(f.read_text())] for mode in MODES}
    require(m['schema']==1 and m['pairsSha256']==sha(g) and counts(g)==m['counts'],'Dataset integrity')
    seen=set();groups=set();src={(x['path'],x['blobSha']) for x in m['sources']};pointers=set()
    for mode,gs in g.items():
        require(mode in MODES,'Split')
        for s in gs:
            require(s['split']==mode and s['group'] not in groups and len(s['entities'])==2,'Group isolation');groups.add(s['group'])
            for e in s['entities']:
                key=e['entity'];require(safe_key(key) and key not in seen and set(e['facts'])==set(FIELDS),'Entity isolation');seen.add(key)
                for f,r in e['facts'].items():
                    z=r['source'];require(r['entity']==key and r['field']==f and valid_value(r['value']) and z['revision']==REVISION and (z['path'],z['blobSha']) in src and z['pointer'].endswith('/'+key.split(':')[1]) and z['selector']==('key' if f=='identifier' else 'value'),'Source record')
                    identity=(key,f);require(identity not in pointers,'Fact identity');pointers.add(identity)
    return g,m
def registry(groups):
    return {(r['entity'],r['field']):r for gs in groups.values() for g in gs for e in g['entities'] for r in e['facts'].values()}
# Explicit textual entity marker. Language wording is varied, target field is
# not given to the learned model as an input label.
LEX={
'en':{'identifier':('identifier','record code','registered identifier','catalogue code','registry key'),
      'name.en':('English display name','name in English','English label','English-language designation','localized English name'),
      'name.fr':('French display name','name in French','French label','French-language designation','localized French name'),
      'name.sq':('Albanian display name','name in Albanian','Albanian label','Albanian-language designation','localized Albanian name')},
'fr':{'identifier':('identifiant','code du registre','identifiant enregistré','code du catalogue','clé du registre'),
      'name.en':('nom anglais','nom en anglais','libellé anglais','désignation en langue anglaise','nom localisé anglais'),
      'name.fr':('nom français','nom en français','libellé français','désignation en langue française','nom localisé français'),
      'name.sq':('nom albanais','nom en albanais','libellé albanais','désignation en langue albanaise','nom localisé albanais')},
'sq':{'identifier':('identifikuesi','kodi i regjistrit','identifikuesi i regjistruar','kodi i katalogut','çelësi i regjistrit'),
      'name.en':('emri në anglisht','emërtimi anglisht','etiketa angleze','emërtimi në gjuhën angleze','emri i lokalizuar anglisht'),
      'name.fr':('emri në frëngjisht','emërtimi frëngjisht','etiketa franceze','emërtimi në gjuhën frënge','emri i lokalizuar frëngjisht'),
      'name.sq':('emri në shqip','emërtimi shqip','etiketa shqipe','emërtimi në gjuhën shqipe','emri i lokalizuar shqip')}}
QUEST={
'en':('[{e}]: what is the {f}?','Which value is recorded as {f} for [{e}]?','Read the {f} from the entry [{e}].','For [{e}], which entry denotes the {f}?','What does the snapshot give as {f} for [{e}]?'),
'fr':('[{e}] : quel est le {f} ?','Quelle valeur est inscrite dans le champ {f} pour [{e}] ?','Lisez le champ {f} dans la fiche [{e}].','Pour [{e}], quelle valeur désigne le champ {f} ?','Quelle valeur la fiche [{e}] indique-t-elle pour {f} ?'),
'sq':('[{e}]: cila është vlera e fushës {f}?','Çfarë vlere është shënuar si {f} për [{e}]?','Lexo fushën {f} nga regjistri [{e}].','Për [{e}], cila vlerë i përket fushës {f}?','Çfarë shënon regjistri [{e}] për {f}?')}
SENT={
'en':('[{e}]: {f} = «{v}».','The {f} for [{e}] is «{v}».','The snapshot lists «{v}» as {f} for [{e}].','For [{e}], «{v}» occurs under {f}.','Record [{e}] states {f}: «{v}».'),
'fr':('[{e}] : champ {f} = «{v}».','Le champ {f} pour [{e}] indique «{v}».','La fiche inscrit «{v}» comme {f} pour [{e}].','Pour [{e}], «{v}» figure au champ {f}.','La fiche [{e}] indique {f} : «{v}».'),
'sq':('[{e}]: fusha {f} = «{v}».','Fusha {f} për [{e}] shënon «{v}».','Regjistri shënon «{v}» si {f} për [{e}].','Për [{e}], «{v}» figuron te fusha {f}.','Regjistri [{e}] shënon {f}: «{v}».')}
STYLE={'train':(0,1),'calibration':(2,),'challenge':(3,4)}
OTHER={0:1,1:0,2:2,3:4,4:3}
def question(r,l,s):return QUEST[l][s].format(e=r['entity'],f=LEX[l][r['field']][s])
def line(r,l,s):return SENT[l][s].format(e=r['entity'],f=LEX[l][r['field']][s],v=r['value'])
def altered(r,**kw):return {**r,**kw}
def scenarios(gs,mode):
    require(mode in MODES and all(g['split']==mode for g in gs),'Scenario split')
    relations=[];rows=[]
    for g in gs:
        records=[r for e in g['entities'] for r in e['facts'].values()]
        for l in LANGS:
            for s in STYLE[mode]:
                es=OTHER[s]
                # Fixed same and mixed-language variants; source/claim field
                # locale is independent from prose language. All splits use both.
                language_map={r['entity']+r['field']:(l if (int(stable(g['group']+l)[:8],16)+s)%2==0 else LANGS[(LANGS.index(l)+1)%3]) for r in records}
                order=sorted(records,key=lambda r:stable(g['group']+l+str(s)+r['entity']+r['field']))
                def doc(rs):return '\n'.join(line(r,language_map[r['entity']+r['field']],es) for r in rs)
                for t in order:
                    q=question(t,l,s);qid=g['group']+':'+l+':'+str(s)+':'+t['entity']+':'+t['field']
                    relations.extend([dict(split=mode,group=g['group'],kind='query',text=q,field=t['field'],language=l),dict(split=mode,group=g['group'],kind='evidence',text=line(t,language_map[t['entity']+t['field']],es),field=t['field'],language=language_map[t['entity']+t['field']])])
                    def add(kind,rs,a,y,visible=True):
                        rows.append(dict(id=qid+':'+kind,queryId=qid,group=g['group'],domain=g['domain'],language=l,evidenceLanguage=language_map[t['entity']+t['field']],split=mode,kind=kind,label=int(y),visible=visible,question=q,passage=doc(rs),answer=a,target=dict(entity=t['entity'],field=t['field']),records=rs))
                    v=t['value'];remaining=[r for r in order if r is not t];add('supported',order,v,True)
                    for kind,pred in [('wrong-entity',lambda r:r['entity']!=t['entity'] and r['field']==t['field']),('wrong-field',lambda r:r['entity']==t['entity'] and r['field']!=t['field']),('wrong-both',lambda r:r['entity']!=t['entity'] and r['field']!=t['field'])]:
                        xs=[r for r in remaining if r['value']!=v and pred(r)]
                        if xs:add(kind,order,min(xs,key=lambda r:stable(qid+kind+r['entity']+r['field']))['value'],False)
                    xs=[r for r in remaining if r['value']!=v];require(xs,'Distinct alternative')
                    alt=min(xs,key=lambda r:stable(qid+':alt:'+r['entity']+r['field']))['value']
                    repeated=[r for r in remaining if r['value']==v]
                    add('missing-target',remaining,v if repeated else alt,False)
                    # Source is manipulated while text matches the queried field:
                    # metadata-only tampering is impossible to identify from prose.
                    add('forged-value', [altered(r,value=alt) if r is t else r for r in order],alt,False,False)
                    forgedsrc={**t['source'],'blobSha':'0'*40}
                    add('forged-provenance',[altered(r,source=forgedsrc) if r is t else r for r in order],v,False,False)
                    add('conflicting-target',order+[altered(t,value=alt)],v,False)
                    add('duplicate-target',order+[t],v,False)
    require(len({r['id'] for r in rows})==len(rows),'Unique scenario')
    return relations,rows
def main():
    a=argparse.ArgumentParser();a.add_argument('--root',required=True,type=Path);a.add_argument('--write',action='store_true');args=a.parse_args()
    if args.write:
        require(not (DIR/'pairs').exists(),'No overwrite')
        entries=json.loads((args.root/'manifest.json').read_text());g=select(args.root,entries)
        (DIR/'pairs').mkdir()
        for mode,groups in g.items():
            for i in range(0,len(groups),10):(DIR/'pairs'/f'{mode}-{i//10:02d}.json').write_bytes(canonical(groups[i:i+10])+b'\n')
        p=dict(schema=1,sources=entries,pairsSha256=sha(g),counts=counts(g),sourceLicense='Unicode-3.0',notes='CLDR snapshot literal display names and record keys, not independent human QA. Deterministic entity-pair split.')
        (DIR/'provenance.json').write_text(json.dumps(p,indent=2,ensure_ascii=False)+'\n')
    else:
        g,m=load();require(g==select(args.root,m['sources']),'Exact source replay')
    print('XSUS_PROOF_SOURCE_OK',json.dumps(counts(g)),flush=True)
if __name__=='__main__':main()
