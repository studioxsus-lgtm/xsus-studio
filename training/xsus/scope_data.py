"""Fresh natural QA and catalog-scope study. Human labels remain distinct
from constructed negative claims and authored Albanian probe questions."""
import collections,hashlib,json,re
from pathlib import Path
from contextual_data import LANGS,norm,stable
from domain_data import splits as old_splits,source_rows as old_rows,facts,question,passage
from grounding_data import ROOT,require,digest
DIR=ROOT/'data/xsus-scope-v13'
PARTS=('train','calibration','challenge','sqChallenge')
TOKEN=re.compile(r'[^\W_]+',re.UNICODE)
def h(s):return int(stable(s)[:14],16)
def whole(a,p):
    return bool(norm(a)) and bool(re.search(r'(?<!\w)'+re.escape(norm(a))+r'(?!\w)',norm(p)))
def span(value,p):
    return isinstance(value,dict) and set(value)=={'text','start'} and isinstance(value['text'],str) and 0<len(value['text'])<=150 and type(value['start']) is int and value['start']>=0 and p[value['start']:value['start']+len(value['text'])]==value['text']
def natural():
    out=[];ids=set();qids=set();pt={}
    for f in sorted((DIR/'natural-qa').glob('part-*.jsonl')):
        for line in f.read_text().splitlines():
            p=json.loads(line);s=p['source'];require(s in ('squad','piaf') and p['language']==('en' if s=='squad' else 'fr') and p['id'] not in ids,'Paragraph ID')
            group=s+':'+str(p['articleIndex']);ids.add(p['id'])
            require(100<=len(p['passage'])<=1800 and p['article'] and p['qas'],'Paragraph bounds')
            textkey=(p['language'],norm(p['passage']))
            require(textkey not in pt or pt[textkey]==group,'Duplicate paragraph across article groups');pt[textkey]=group
            for q in p['qas']:
                key=s+':'+q['id'];require(key not in qids and 6<=len(q['question'])<=350,'Question ID');qids.add(key)
                require(type(q['impossible']) is bool and (not q['impossible'] and q['answers'] and not q['plausible'] or q['impossible'] and not q['answers'] and q['plausible'] and s=='squad'),'QA label contract')
                require(all(span(v,p['passage']) for v in q['answers']+q['plausible']),'Exact upstream answer offsets')
            out.append({**p,'group':group})
    meta=json.loads((DIR/'provenance.json').read_text())
    for s,c in meta['selection']['counts'].items():
        rr=[p for p in out if p['source']==s];require(len(rr)==c['paragraphs'] and sum(len(r['qas']) for r in rr)==c['questions'] and len({r['group'] for r in rr})==len(c['articles']),'Pinned source counts')
    return out
def sq_rows():
    f=DIR/'natural-qa/sq-challenge.jsonl';rows=[json.loads(line) for line in f.read_text().splitlines()];ids=set()
    # Authentic source text retained with the original sentence ID.
    source=DIR/'licenses/ud_albanian_tsa_selected_source.conllu';bb=source.read_bytes();meta=json.loads((DIR/'provenance.json').read_text())['sources'][2];require(hashlib.sha1(b'blob '+str(len(bb)).encode()+b'\0'+bb).hexdigest()==meta['blobSha'],'UD upstream Git blob hash');raw=bb.decode();sent={};sid=None
    for line in raw.splitlines():
        if line.startswith('# sent_id = '):sid=line[12:]
        if line.startswith('# text = '):sent['ud:'+sid]=line[9:]
    for r in rows:
        require(r['id'] not in ids and r['passage']==sent[r['id']] and r['language']=='sq' and r['source']=='ud-sq','SQ source integrity');ids.add(r['id'])
        require(span(r['answer'],r['passage']) and span(r['rival'],r['passage']) and norm(r['answer']['text'])!=norm(r['rival']['text']) and r['missingQuestion']!=r['question'],'SQ annotations')
    require(len(rows)==35,'Pinned Albanian count');return [{**r,'split':'sqChallenge'} for r in rows]
def natural_splits():
    out={s:[] for s in PARTS}
    for src in ('squad','piaf'):
        groups=collections.defaultdict(list)
        for r in natural():
            if r['source']==src:groups[r['group']].append(r)
        n=sum(len(p['qas']) for rs in groups.values() for p in rs);targets=dict(zip(PARTS[:3],[n*.60,n*.20,n*.20]));assigned=collections.Counter()
        for g,rs in sorted(groups.items(),key=lambda x:(-sum(len(p['qas']) for p in x[1]),stable('v823:'+x[0]))):
            dest=max(PARTS[:3],key=lambda s:(targets[s]-assigned[s],s));out[dest].extend({**r,'split':dest} for r in rs);assigned[dest]+=sum(len(p['qas']) for p in rs)
    out['sqChallenge']=sq_rows();return {k:sorted(v,key=lambda x:x['id']) for k,v in out.items()}
def fresh_known():
    rr=[json.loads(x) for x in (DIR/'fresh-known.jsonl').read_text().splitlines()]
    old=old_rows();ids={r['id'] for r in old};aliases={norm(v) for r in old for v in r['names'].values()}
    require(len(rr)==199 and len({r['id'] for r in rr})==199,'Fresh catalog count')
    for r in rr:
        require(r['id'] not in ids and r['source']=='cldr-fresh' and set(r['names'])==set(LANGS) and not any(norm(v) in aliases for v in r['names'].values()) and set(r['facts'])=={'likelyScript','likelyTerritory','languageCode'},'Fresh entity isolation')
    return rr
def choose_wrong_document(records,group,ans,key):
    pool=[p for p in records if p['group']!=group and not whole(ans,p['passage'])]
    return pool[h(key)%len(pool)] if pool else None
def claim_rows(rows,mode):
    require(mode in PARTS and all(r['split']==mode for r in rows),'Claim split')
    out=[]
    def add(r,q,a,p,y,kind,key):
        require(isinstance(q,str) and isinstance(a,str) and isinstance(p,str) and q and a and p,'Claim fields')
        out.append(dict(id=key+':'+kind,group=r['group'],source=r['source'],language=r['language'],split=mode,question=q,answer=a,passage=p,label=y,kind=kind))
    if mode=='sqChallenge':
        for r in rows:
            key=r['id'];a=r['answer']['text'];rival=r['rival']['text']
            add(r,r['question'],a,r['passage'],1,'authored-supported',key)
            add(r,r['question'],rival,r['passage'],0,'authored-rival',key)
            add(r,r['missingQuestion'],a,r['passage'],0,'authored-missing',key)
            other=choose_wrong_document(rows,r['group'],a,key)
            if other:add(r,r['question'],a,other['passage'],0,'wrong-document',key)
        return out
    bylang=collections.defaultdict(list)
    for r in rows:bylang[r['language']].append(r)
    for r in rows:
        for q in r['qas']:
            key=r['source']+':'+q['id'];p=r['passage']
            if q['impossible']:
                # Original SQuAD crowd-authored impossible question and plausible span.
                add(r,q['question'],q['plausible'][0]['text'],p,0,'human-impossible',key);continue
            a=q['answers'][0]['text'];add(r,q['question'],a,p,1,'human-supported',key)
            golds={norm(x['text']) for x in q['answers']};options=[]
            for other in r['qas']:
                if other['id']==q['id'] or other['impossible']:continue
                for v in other['answers']:
                    vnorm=norm(v['text'])
                    if vnorm and all(vnorm not in g and g not in vnorm for g in golds):
                        # No overlap with any annotated valid answer span.
                        start=v['start'];end=start+len(v['text'])
                        if all(end<=g['start'] or start>=g['start']+len(g['text']) for g in q['answers']):options.append(v['text'])
            if options:add(r,q['question'],options[h(key)%len(options)],p,0,'annotated-other-answer',key)
            other=choose_wrong_document(bylang[r['language']],r['group'],a,key)
            if other:add(r,q['question'],a,other['passage'],0,'wrong-document',key)
    require(len({x['id'] for x in out})==len(out),'Duplicate claim');
    return out

# Known catalog scope: six VIII.22 CLDR relations. City attributes, other
# catalog fields and free-form QA are outside this particular engine's scope.
FRESH_Q={
 'sq':{'likelyScript':'Kur CLDR maksimizon etiketën e gjuhës {entity}, çfarë sistemi shkrimi sugjeron?','likelyTerritory':'Në maksimizimin CLDR, cilën zonë parazgjedh për gjuhën {entity}?','languageCode':'Me cilin identifikues të shkurtër gjuhësor regjistrohet {entity} në CLDR?'},
 'en':{'likelyScript':'Which writing system does CLDR infer when maximizing the language tag for {entity}?','likelyTerritory':'During CLDR maximization, which area is inferred for the language {entity}?','languageCode':'What short language identifier is registered for {entity} in CLDR?'},
 'fr':{'likelyScript':'Quel système d’écriture CLDR déduit-il en maximisant la balise de langue de {entity} ?','likelyTerritory':'Lors de la maximisation CLDR, quelle zone est déduite pour la langue {entity} ?','languageCode':'Sous quel identifiant linguistique court {entity} figure-t-il dans CLDR ?'}}
NEAR={
 'sq':{'language':('Sa folës ka gjuha {entity}?','Kur u dokumentua për herë të parë gjuha {entity}?','Në cilin vit u publikua gramatika e parë e {entity}?'),'territory':('Sa banorë ka {entity}?','Cili është kryeqyteti i {entity}?','Sa kilometra katrorë zë {entity}?')},
 'en':{'language':('How many speakers does the language {entity} have?','When was the language {entity} first documented?','In which year was the first grammar for {entity} published?'),'territory':('What is the population of {entity}?','What is the capital city of {entity}?','How many square kilometres does {entity} cover?')},
 'fr':{'language':('Combien de locuteurs compte la langue {entity} ?','Quand la langue {entity} a-t-elle été documentée pour la première fois ?','En quelle année la première grammaire de {entity} a-t-elle paru ?'),'territory':('Quelle est la population de {entity} ?','Quelle est la capitale de {entity} ?','Quelle est la superficie de {entity} en kilomètres carrés ?')}}
def scope_catalog(rows,mode,fresh=False):
    out=[]
    for t,r in facts(rows):
        for i,l in enumerate(LANGS):
            dl=LANGS[(i+(h(t['id']+'/'+r)%3))%3];v=(i%2)+(0 if mode=='train' else 2)
            doc=passage(t,r,dl,v)
            # Adjacent fact is authentic, not a fictional conflicting value.
            other=next(x for x in sorted(t['facts']) if x!=r)
            doc+=' '+passage(t,other,dl,v)
            q=FRESH_Q[l][r].format(entity=t['names'][l]) if fresh else question(t,r,l,v)
            key=mode+':'+t['id']+':'+r+':'+l
            out.append(dict(id=key,group=t['group'],split=mode,question=q,document=doc,language=l,documentLanguage=dl,known=1,kind='fresh-catalog' if fresh else 'catalog'))
        # One near-scope unsupported question per fact, same true document.
        l=LANGS[h(t['id']+r)%3];dl=l;v=0 if mode=='train' else 3
        nq=NEAR[l][t['domain']][(0 if mode=='train' else 1 if mode=='calibration' else 2)].format(entity=t['names'][l])
        out.append(dict(id=mode+':'+t['id']+':'+r+':near',group=t['group'],split=mode,question=nq,document=passage(t,r,dl,v),language=l,documentLanguage=dl,known=0,kind='near-unknown'))
    return out
def city_parts(rows):
    groups=collections.defaultdict(list)
    for t in rows:groups[t['group']].append(t)
    out={k:[] for k in ('train','calibration','challenge')};targets=dict(zip(out,[len(rows)*.6,len(rows)*.2,len(rows)*.2]));n=collections.Counter()
    for g,rs in sorted(groups.items(),key=lambda x:(-len(x[1]),stable('v823city:'+x[0]))):
        dest=max(out,key=lambda k:(targets[k]-n[k],k));out[dest].extend(rs);n[dest]+=len(rs)
    return out
def scope_city(rows,mode):
    out=[]
    for t,r in facts(rows):
        for i,l in enumerate(LANGS):
            dl=LANGS[(i+1)%3];v=i%2+(0 if mode=='train' else 2)
            out.append(dict(id=mode+':'+t['id']+':'+r+':'+l,group=t['group'],split=mode,question=question(t,r,l,v),document=passage(t,r,dl,v),language=l,documentLanguage=dl,known=0,kind='prior-city'))
    return out
def scope_natural(rows,mode):
    out=[]
    for p in rows:
        qs=[(p['id'],p['question']),(p['id']+':missing',p['missingQuestion'])] if mode=='sqChallenge' else [(q['id'],q['question']) for q in p['qas']]
        for key,q in qs:out.append(dict(id=mode+':'+p['source']+':'+key,group=p['group'],split=mode,question=q,document=p['passage'],language=p['language'],documentLanguage=p['language'],known=0,kind='natural-unknown'))
    return out
def datasets():
    np=natural_splits();old=old_splits();city=city_parts(old['sourceChallenge'])
    scope={}
    for mode in ('train','calibration','challenge'):
        scope[mode]=scope_catalog(old[mode],mode)+scope_city(city[mode],mode)+scope_natural(np[mode],mode)
    scope['freshKnown']=scope_catalog(fresh_known(),'freshKnown',True)
    scope['sqChallenge']=scope_natural(np['sqChallenge'],'sqChallenge')
    claims={k:claim_rows(v,k) for k,v in np.items()}
    return np,scope,claims
def audit():
    np,sc,cl=datasets()
    files={str(f.relative_to(DIR)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted((DIR/'natural-qa').glob('*.jsonl'))}
    files['fresh-known.jsonl']=hashlib.sha256((DIR/'fresh-known.jsonl').read_bytes()).hexdigest()
    files['provenance.json']=hashlib.sha256((DIR/'provenance.json').read_bytes()).hexdigest()
    files['licenses/ud_albanian_tsa_selected_source.conllu']=hashlib.sha256((DIR/'licenses/ud_albanian_tsa_selected_source.conllu').read_bytes()).hexdigest()
    return dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,files=files,natural={k:dict(paragraphs=len(v),groups=len({p['group'] for p in v}),questions=sum(len(p['qas']) for p in v) if k!='sqChallenge' else len(v),sources=dict(collections.Counter(p['source'] for p in v)),sha256=digest(v)) for k,v in np.items()},scope={k:dict(records=len(v),known=sum(r['known'] for r in v),unknown=sum(not r['known'] for r in v),kinds=dict(collections.Counter(r['kind'] for r in v)),sha256=digest(v)) for k,v in sc.items()},claims={k:dict(records=len(v),supported=sum(x['label'] for x in v),unsupported=sum(not x['label'] for x in v),kinds=dict(collections.Counter(x['kind'] for x in v)),sources=dict(collections.Counter(x['source'] for x in v)),sha256=digest(v)) for k,v in cl.items()},notes='Natural SQuAD and PIAF sampled by source article, exact answer offsets verified. SQ authentic UD sentences but authored QA and conservative thematic groups, held out entirely. Constructed rivals/wrong-document labels are not independently reviewed. Parent CLDR/cities are development or prior-challenge regression; 199 new CLDR entities only fresh known challenge; fallback labels not translations. Domain gate tests scope not truth. No production.')
if __name__=='__main__':print(json.dumps(audit(),ensure_ascii=False,indent=2))
