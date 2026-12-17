"""Natural evidence VIII.28: prior train/calibration only, Belebele test-only.

The derived training choices are weak constructed negatives, not human
distractor labels. Independent human-authored/translated MC benchmark is
never used for fitting or threshold selection.
"""
import argparse,collections,hashlib,json,re,urllib.parse,urllib.request,tempfile
from pathlib import Path
from grounding_data import ROOT,require
from contextual_data import stable,norm
from relation_data import BLOCK,surface,ROLES
from relation_data import load as ud_load
DIR=ROOT/'data/xsus-natural-v18'
LANGS=('en','fr','sq')
MODES=('train','calibration','challenge')
REPO='facebook/belebele'
REV='c8e56b6fb6e58e7000e648ffb8828375ac7c059b'
DIALECT={'en':'eng_Latn','fr':'fra_Latn','sq':'als_Latn'}
# Curated educational, music, language, nature, travel-description and
# technology source titles. Selection is based on source topic and bounds,
# not correctness or model results. Excludes news, attack, health/advice.
BOOKS=set("""All_About_Converting_From_Several_Video_Formats_To_DVD|Animals|Army_Ants_-_Social_Hierarchy,_Life_Cycles,_and_Migration|Biological_Rhythms|Blended_Learning_in_Grades_9-12|Botanic_Gardens|Bowing|Cells|Composition|Computer|Culture|DNA,_The_Genetic_Material|Early_Rail_Transportation|Estonian|Extinction|Fencing|Format|Golf|Gothic|Hindi|How_Do_You_Build_High-performing_Virtual_Teams?|Hydrogen|Ice_Skates|Insects_Intro|Introductory_Tourism|Io|Knowledge_Representation_and_Hemispheric_Specialisation|Korean|Lenses|Light_Bulb|Lion|Matter_Is_The_Stuff_Around_You|Meet_The_Cats|Moon|Motivation|Nature_Tourism|Nature_of_Science|Nonverbal_Communication|Ocelot|Orality_and_Literacy|Organizational_Learning:_Influencing_Factors|Plants|Pureland_Origami|Pyramids_of_Giza|Right_hand|Sanskrit|Serengeti|Social_Media|Space_exploration|Synchronous_and_asynchronous_communication_methods|Technological_Determinism|Telescopes|The_Amazon|The_Computer|The_Great_Pyramid|The_Sun|The_Temple_of_Artemis|Tiger|Time|Traffic_Flow|Training|Triceratops|Venus|What_is_a_Civilization?""".split('|'))
TRAVEL=set("""Aggregators|Airline_alliances|Angkor_Archaeological_Park|Antarctica|Astronomy|Auckland|Auxiliary_languages|Baltic_Sea_ferries|Barcelona|Bed_and_breakfasts|Birdwatching|Boating_on_the_Baltic_Sea|Botanical_tourism_in_Singapore|Bread_and_confectionery|Budget_travel|Buffalo-Pittsburgh_Highway|Canal_District|Car_camping|Casablanca|Cascais|Charlotte_with_children|Chile|Cinque_Terre|Cook_Islands|Corcovado_National_Park|Cross_country_skiing|Culture_shock|Deserts|Dominican_Republic|Downhill_snowsports|East_African_Islands|Easter_travel|Ecuador|Festivals_of_Kerala|Film|First_and_business_class_flights|French_phrasebook|GPS_navigation|Galapagos_Islands|German_phrasebook|Gestures|Glaciers|Grand_Canyon|Grand_old_hotels|Greenland|Guanajuato|Hiking|Hiking_destinations_in_Norway|Hill_stations_in_India|Hong_Kong|Hospitality_exchange|Hostels|Indigenous_Australian_culture|Indonesian_cuisine|Internet_access|Internet_telephony|Italian_phrasebook|Izmir|Japan's_Top_100_Cherry_Blossom_Spots|Kruger_National_Park|Machu_Picchu|Mallorca|Maori_culture|Meteora|Midnight_sun|Mobile_phones|Moldova|Montevideo|Murals_and_graffiti|Music_festival_circuit|New_Mexico_Pueblos|Nouméa|Paraguay|Paris|Phone_service|Plitvice_Lakes_National_Park|Regional_coding|Round_the_world_flights|Salar_de_Uyuni|San_Francisco|Smartphone_apps_for_travellers|South_Asian_cuisine|South_Pole|Staycation|Streymoy|Studying_abroad|Subtropical_rainforests|Sundarbans_National_Park|Thimphu|Timbuktu|Travel_agencies|Travel_writing|Valley_of_the_Kings|Vancouver|Victoria_Falls|Video_recording|Walt_Disney_World|Waterways|Wikimania_2018_Cape_Town_Guidebook|Wildlife_photography|World's_Fair|Yellowstone_National_Park""".split('|'))
EXCLUDE=re.compile(r'\b(?:medic\w*|disease\w*|drug\w*|poison\w*|alcohol\w*|cancer\w*|drown\w*|firearm\w*|soldier\w*|military|war\b|warfare|troop\w*|injur\w*|patient\w*|diagnos\w*|explosive\w*|shooting|ammunition|mass casualty|maladi\w*|médic\w*|santé|empoison\w*|guerre|soldat\w*|militaire\w*|bless\w*|munitions|sëmund\w*|ilaç\w*|mjek\w*|helm\w*|ushtar\w*|plagos\w*|municion\w*)\b',re.I)
def safe(s):return isinstance(s,str) and not BLOCK.search(s) and not EXCLUDE.search(s) and not re.search(r'<(?:script|iframe)|\S+@\S+',s,re.I)
def canon(v):return json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode()
def digest(v):return hashlib.sha256(canon(v)).hexdigest()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def eligible_link(link):
    u=urllib.parse.urlparse(link);t=urllib.parse.unquote(u.path.rsplit('/',1)[-1])
    return u.scheme=='https' and ((u.netloc=='en.wikibooks.org' and t in BOOKS) or (u.netloc=='en.wikivoyage.org' and t in TRAVEL))
def source_bytes(root,e):
    require(e['path'] in {'data/'+x+'.jsonl' for x in DIALECT.values()} and e['local']==Path(e['path']).name and 0<e['bytes']<=2000000,'Source bounds')
    b=(root/e['local']).read_bytes();require(len(b)==e['bytes'] and blob(b)==e['blobSha'] and hashlib.sha256(b).hexdigest()==e['sha256'],'Pinned benchmark integrity')
    return b
def select(root,sources):
    tables={}
    for l,d in DIALECT.items():
        e=next(x for x in sources if x['path']=='data/'+d+'.jsonl')
        rr=[json.loads(line) for line in source_bytes(root,e).decode().splitlines()]
        require(len(rr)==900 and all(r['dialect']==d for r in rr),'Official inventory')
        table={(r['link'],r['question_number']):r for r in rr};require(len(table)==900,'Parallel identity');tables[l]=table
    keys=set(tables['en']);require(all(set(t)==keys for t in tables.values()),'Parallel alignment')
    out=[]
    for link,i in sorted(keys):
        if not eligible_link(link):continue
        parallel=[tables[l][link,i] for l in LANGS]
        require(len({r['correct_answer_num'] for r in parallel})==1,'Parallel answer key')
        group='belebele:'+stable(link)[:20];qid=group+':'+str(i)
        def fields(r):return [r['flores_passage'],r['question']]+[r['mc_answer'+str(k)] for k in range(1,5)]
        if not all(all(safe(t) for t in fields(r)) and 30<=len(r['flores_passage'])<=1800 and 5<=len(r['question'])<=350 and all(1<=len(x)<=300 for x in fields(r)[2:]) and len({norm(x) for x in fields(r)[2:]})==4 for r in parallel):continue
        for l,r in zip(LANGS,parallel):
            v=fields(r);y=int(r['correct_answer_num'])-1;require(y in range(4),'Correct option')
            out.append(dict(id=qid+':'+l,parallel=qid,group=group,language=l,source='belebele',split='benchmark',kind='human-mc',passage=v[0],question=v[1],options=v[2:],gold=y,link=link))
    require(len(out)>=300 and len(out)%3==0,'Sufficient independent test cases')
    return out
def describe(rows):
    return dict(records=len(rows),parallelQuestions=len({r['parallel'] for r in rows}),passageGroups=len({r['group'] for r in rows}),byLanguage=dict(collections.Counter(r['language'] for r in rows)),sha256=digest(rows))
def benchmark(root):
    m=json.loads((DIR/'provenance.json').read_text());require(m['repo']==REPO and m['revision']==REV and m['testOnly'] is True,'Benchmark scope')
    r=select(root,m['sources']);require(describe(r)==m['selection'],'Pinned selection')
    return r
def download(root):
    m=json.loads((DIR/'provenance.json').read_text())
    for e in m['sources']:
        require(e['path'] in {'data/'+d+'.jsonl' for d in DIALECT.values()} and e['local']==Path(e['path']).name and 0<e['bytes']<=2000000,'Source allowlist')
        url='https://huggingface.co/datasets/'+REPO+'/resolve/'+REV+'/'+e['path']
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'XSUS-test-only-benchmark'}),timeout=60) as r:b=r.read(e['bytes']+1)
        (root/e['local']).write_bytes(b);source_bytes(root,e)
def prior_records():
    from contrast_data import load as contrast_load
    from scope_data import natural_splits
    en=contrast_load();fr=natural_splits();ud,_=ud_load()
    out={m:[] for m in MODES}
    qtext={'nsubj':'Cila fjalë funksionon si kryefjala e foljes «{v}»?','obj':'Cila fjalë është kundrina e drejtë e foljes «{v}»?','obl':'Cila fjalë ka lidhjen e zhdrejtë sintaksore me foljen «{v}»?'}
    for mode in MODES:
        out[mode]=list(en[mode])+[p for p in fr[mode] if p['language']=='fr']
        for r in ud[mode]:
            if r['language']!='sq':continue
            w=surface(r['text']);qas=[]
            def span(i):a,b,t=w[i];return dict(text=t,start=a)
            for p in r['predicates']:
                h=p['head']
                if sum(t.casefold()==w[h][2].casefold() for a,b,t in w)!=1:continue
                for role in ROLES:
                    if role in p['incomplete']:continue
                    gold=sorted({x['dependent'] for x in r['links'] if x['head']==h and x['role']==role})
                    other=sorted({x['dependent'] for x in r['links'] if x['head']==h and x['role']!=role})
                    if not gold and (role in p['present'] or not other):continue
                    if gold and role not in p['present']:continue
                    qas.append(dict(id=r['id']+':'+str(h)+':'+role,question=qtext[role].format(v=w[h][2]),impossible=not gold,answers=[span(i) for i in gold],plausible=[] if gold else [span(other[0])]))
            if qas:out[mode].append(dict(id=r['id'],group=r['group'],source='ud-sq-authored-role',language='sq',split=mode,passage=r['text'],qas=qas))
    groups={}
    for m,rs in out.items():
        for r in rs:
            require(r['group'] not in groups or groups[r['group']]==m,'Prior group isolation');groups[r['group']]=m
    return out
def span_ok(s,p):return isinstance(s,dict) and p[s['start']:s['start']+len(s['text'])]==s['text']
def candidate_groups(records,mode):
    require(mode in MODES and all(r['split']==mode for r in records),'Training partition')
    result=[]
    for p in records:
        text=p['passage'];ws=surface(text)
        for q in p['qas']:
            ident=p['source']+':'+q['id'];gold=q['answers'];plausible=q['plausible'];source=plausible if q['impossible'] else gold
            if not source:continue
            a=source[0]
            if not 1<=len(a['text'])<=300 or not span_ok(a,text):continue
            forbidden={norm(v['text']) for v in gold+plausible};picked=[a['text']];normalized={norm(a['text'])}
            def valid(x):
                n=norm(x)
                return 1<=len(x)<=300 and n and n not in normalized and not any(n in g or g in n for g in forbidden)
            # Other annotated answers are high-quality candidate spans, not
            # independently annotated negatives for this question.
            pool=[v for other in p['qas'] if other['id']!=q['id'] for v in other['answers']+other['plausible'] if span_ok(v,text)]
            pool.sort(key=lambda v:stable(ident+str(v['start'])+v['text']))
            for v in pool:
                if valid(v['text']):picked.append(v['text']);normalized.add(norm(v['text']))
                if len(picked)==4:break
            n=max(1,min(8,len(surface(a['text']))))
            ix=sorted(range(len(ws)-n+1),key=lambda i:stable(ident+':span:'+str(i)))
            for i in ix:
                if len(picked)==4:break
                start,end=ws[i][0],ws[i+n-1][1];v=text[start:end]
                if not any(start<z['start']+len(z['text']) and z['start']<end for z in source) and valid(v):picked.append(v);normalized.add(norm(v))
            if len(picked)!=4:continue
            options=sorted(picked,key=lambda t:stable(ident+':choice:'+t))
            result.append(dict(id=ident,parallel=None,group=p['group'],language=p['language'],source=p['source'],split=mode,kind=('authored-role' if p['language']=='sq' else 'human-impossible' if q['impossible'] else 'human-span'),question=q['question'],passage=text,options=options,gold=-1 if q['impossible'] else options.index(a['text']),goldSpans=gold))
    require(len({r['id'] for r in result})==len(result),'Unique candidate question')
    return result
def no_exact_overlap(prior,test):
    tr={(p['language'],norm(p['passage'])) for p in prior}
    tq={(p['language'],norm(p['question'])) for p in prior}
    require(not any((r['language'],norm(r['passage'])) in tr or (r['language'],norm(r['question'])) in tq for r in test),'Exact benchmark leakage')
def main():
    a=argparse.ArgumentParser();a.add_argument('--root',type=Path);a.add_argument('--write',action='store_true');a.add_argument('--download',action='store_true');v=a.parse_args()
    require(bool(v.root)^v.download,'Benchmark input')
    if v.write:
        require(v.root is not None and not (DIR/'provenance.json').exists(),'Write new manifest only')
        ss=json.loads((v.root/'manifest.json').read_text());r=select(v.root,ss)
        m=dict(schema=1,repo=REPO,revision=REV,testOnly=True,license='CC BY-SA 4.0',sources=ss,selection=describe(r),notes='Aligned test-only subset of the official 900 questions per language; curated benign Wikibooks/Wikivoyage titles and fixed text bounds. No result-based selection; no benchmark text persisted in training corpus.')
        (DIR/'provenance.json').write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n')
    elif v.download:
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);download(root);r=benchmark(root)
    else:r=benchmark(v.root)
    print('XSUS_NATURAL_BENCHMARK_REPLAY_OK',json.dumps(describe(r)),flush=True)
if __name__=='__main__':main()
