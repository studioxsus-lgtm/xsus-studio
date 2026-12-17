"""VIII.29: pinned QASC science and OPUS Tatoeba translation pairs.
No Belebele or other prior benchmark is loaded by the new source pipeline.
"""
import argparse,collections,hashlib,heapq,json,re,tempfile,urllib.request,zipfile,xml.etree.ElementTree as ET
from pathlib import Path
from grounding_data import ROOT,require
from contextual_data import norm,stable
from natural_evidence_data import safe as old_safe
DIR=ROOT/'data/xsus-semantic-v19'
REV='a34ba204eb9a33b919c10cc08f4f1c8dae5ec070'
PAIR=('en-sq','fr-sq','en-fr')
FILES={**{s+'.zip':'https://object.pouta.csc.fi/OPUS-Tatoeba/v2023-04-12/moses/'+s+'.txt.zip' for s in PAIR},**{s+'-00000-of-00001.parquet':'https://huggingface.co/datasets/allenai/qasc/resolve/'+REV+'/data/'+s+'-00000-of-00001.parquet' for s in ('train','validation')}}
# Topic allowlists; not a claim that source annotations are fact checked.
SCI=re.compile(r'\b(?:plants?|trees?|flowers?|leaves|roots?|seeds?|soil|photosynthesis|forests?|animals?|insects?|birds?|water|clouds?|rain|snow|weather|temperature|rocks?|minerals?|planets?|earth|moon|sun|stars?|light|sound|gravity|magnets?|energy|materials?|copper|wood|glass|metals?|electricity|circuits?|matter|solids?|liquids?|gases?|oceans?|rivers?|lakes?)\b',re.I)
DAILY=re.compile(r'\b(?:book\w*|read\w*|writ\w*|school\w*|learn\w*|teach\w*|study\w*|garden\w*|flower\w*|tree\w*|cat\w*|dog\w*|bird\w*|music\w*|piano\w*|song\w*|walk\w*|rain\w*|snow\w*|sun\w*|cloud\w*|house\w*|home\w*|room\w*|window\w*|door\w*|table\w*|chair\w*|bread\w*|apple\w*|water\w*|tea\b|coffee\w*|train\w*|bus\b|travel\w*|city\b|park\w*|language\w*|word\w*|letter\w*|work\w*|play\w*|color\w*|livre\w*|lire\b|écri\w*|école\w*|appren\w*|jardin\w*|fleur\w*|arbre\w*|chat\w*|chien\w*|oiseau\w*|musique\w*|pluie\w*|neige\w*|soleil\w*|maison\w*|chambre\w*|fenêtre\w*|porte\w*|pain\w*|pomme\w*|eau\b|ville\w*|langue\w*|mot\w*|travaill\w*|jou\w*|couleur\w*)\b',re.I)
BROAD=re.compile(r'\b(?:time|day\w*|year\w*|morning|evening|night|today|tomorrow|yesterday|hour\w*|minute\w*|week\w*|month\w*|friend\w*|family|sister\w*|brother\w*|parent\w*|mother\w*|father\w*|teacher\w*|student\w*|child\w*|people|person|name\w*|hello|thank\w*|please|nice|kind|happy|good|new|old|small|large|big|long|short|food|eat\w*|cook\w*|breakfast|lunch|dinner|shop\w*|market\w*|price\w*|money|buy\w*|paid|car\w*|road\w*|street\w*|station\w*|ticket\w*|go\w*|come\w*|arriv\w*|return\w*|wait\w*|find\w*|think\w*|know\w*|speak\w*|say\w*|listen\w*|understand\w*|help\w*|learn\w*|make\w*|open\w*|close\w*|sit\w*|stand\w*|live\w*|move\w*|wear\w*|dress\w*|wash\w*|clean\w*|beautiful|interesting|easy|difficult|french|english|albanian|computer\w*|phone\w*|internet|sport\w*|game\w*|dance\w*|swim\w*|mountain\w*|river\w*|sea|lake\w*|summer|winter|spring|autumn|jour\w*|temps|année\w*|matin|soir|aujourd.hui|demain|ami\w*|famille|enfant\w*|personne\w*|bonjour|merci|nouveau|petit|grand|manger|cuisin\w*|voiture\w*|route\w*|aller|venir|parler|écout\w*|comprendre|aider|ouvr\w*|fermer|français|anglais|albanais|ordinateur\w*|sport\w*|jeu\w*|montagne\w*|été|hiver)\b',re.I)
EXTRA=re.compile(r'\b(?:dead|death|die[ds]?|dying|abuse\w*|crime\w*|steal\w*|stole\w*|prison\w*|blood\w*|fever\w*|painkill\w*|sick\w*|doctor\w*|surgery\w*|acid\w*|toxic\w*|chemical\w*|radiat\w*|gunpowder|bullets?|smok\w*|cigar\w*|suicid\w*|nude\w*|porn\w*|violence|blessure\w*|sang\b|malade\w*|drogue\w*|voleur\w*|décès|mouri\w*|cigarette\w*|vdek\w*|vdiq\w*|gjak\w*|sëmur\w*|dhun\w*|vjedh\w*|burg\w*|duhan\w*)\b',re.I)
def safe(t):
    return isinstance(t,str) and bool(t.strip()) and len(t)<=1200 and old_safe(t) and not EXTRA.search(t) and not re.search(r'https?://|\b\d{6,}\b',t)
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(r):return sha(json.dumps(r,sort_keys=True,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode())
def manifest():return json.loads((DIR/'provenance.json').read_text())
def checked(root,m):
    require(set(FILES)==set(x['file'] for x in m['files']) and len(m['files'])==len(FILES),'Source inventory')
    for f in m['files']:
        require(f['url']==FILES[f['file']] and 0<f['bytes']<=10_000_000,'Source allowlist')
        b=(root/f['file']).read_bytes();require(len(b)==f['bytes'] and sha(b)==f['sha256'],'Source checksum '+f['file'])
def download(root,m):
    for f in m['files']:
        require(f['file'] in FILES and f['url']==FILES[f['file']] and 0<f['bytes']<=10_000_000,'Pinned source')
        with urllib.request.urlopen(urllib.request.Request(f['url'],headers={'User-Agent':'XSUS-research-replay'}),timeout=90) as r:b=r.read(f['bytes']+1)
        require(len(b)==f['bytes'] and sha(b)==f['sha256'],'Source checksum '+f['file']);(root/f['file']).write_bytes(b)
def components(rows,keys):
    parents=list(range(len(rows)));seen={}
    def root(i):
        while parents[i]!=i:parents[i]=parents[parents[i]];i=parents[i]
        return i
    for i,r in enumerate(rows):
        for k in keys(r):
            if k in seen:
                a,b=root(i),root(seen[k])
                if a!=b:parents[max(a,b)]=min(a,b)
            else:seen[k]=i
    g=collections.defaultdict(list)
    for i,r in enumerate(rows):g[root(i)].append(r)
    for rs in g.values():
        group='g:'+stable('|'.join(sorted(x['id'] for x in rs)))[:24]
        for r in rs:r['group']=group
    return rows
def partition(rows,external=False):
    for r in rows:
        k=int(stable('v829:'+r['group'])[:8],16)%100
        r['split']='challenge' if external and r['official']=='validation' else 'train' if k<72 else 'calibration' if k<88 else 'challenge'
    if external:
        # Official validation only for challenge; discard whole groups with
        # any validation rows from fit/cal. Official-train challenge groups
        # may be held out as a secondary reserved partition.
        held={r['group'] for r in rows if r['official']=='validation'}
        rows=[r for r in rows if r['official']=='validation' or r['group'] not in held]
    return rows
def translation(root):
    rows=[];anchor=set()
    for p in PAIR:
        l,r=p.split('-')
        with zipfile.ZipFile(root/(p+'.zip')) as z:
            prefix='Tatoeba.'+p
            a=z.read(prefix+'.'+l).decode().splitlines();b=z.read(prefix+'.'+r).decode().splitlines()
            require(len(a)==len(b),'OPUS parallel and link inventory')
            clean=[];seen=set()
            for i,(x,y) in enumerate(zip(a,b)):
                if not ((20 if p=='en-fr' else 8)<=len(x)<=190 and (12 if p=='en-fr' else 8)<=len(y)<=230 and safe(x) and safe(y) and (DAILY.search(x) or (p!='en-fr' and BROAD.search(x)) or (p=='en-fr' and norm(x) in anchor))):continue
                k=(norm(x),norm(y))
                if not all(k) or k[0]==k[1] or k in seen:continue
                seen.add(k)
                clean.append(dict(id='tatoeba:'+p+':'+str(i),pair=p,leftLanguage=l,rightLanguage=r,left=x,right=y,sourceLine=i+1,source='tatoeba-opus',official='parallel'))
            # Preserve all available selected Albanian, bound French/English.
            if p=='en-sq':anchor={norm(x['left']) for x in clean}
            if p=='en-fr':
                bridge=[x for x in clean if norm(x['left']) in anchor];background=[x for x in clean if norm(x['left']) not in anchor]
                clean=bridge+heapq.nsmallest(5200,background,key=lambda x:stable(x['id']))
            rows.extend(clean)
    rows=components(rows,lambda r:[(r['leftLanguage'],norm(r['left'])),(r['rightLanguage'],norm(r['right']))])
    return partition(rows)
def qasc(root):
    import pyarrow.parquet as pq
    rows=[]
    for p,n in [('train',8134),('validation',926)]:
        rr=pq.read_table(root/(p+'-00000-of-00001.parquet')).to_pylist();require(len(rr)==n,'Official QASC count')
        for q in rr:
            opts=q['choices']['text'];labs=q['choices']['label'];f=[q['fact1'],q['fact2']]
            if len(opts)!=8 or len(set(norm(x) for x in opts))!=8 or q['answerKey'] not in labs:continue
            if not all(safe(t) for t in [q['question'],q['combinedfact'],*f,*opts]) or not SCI.search(q['question']):continue
            if not (5<=len(q['question'])<=350 and all(1<=len(x)<=180 for x in opts) and all(5<=len(t)<=450 for t in f)):continue
            # Reorder deterministically so upstream index cannot be a shortcut.
            ix=sorted(range(8),key=lambda i:stable(q['id']+':'+opts[i]))
            rows.append(dict(id='qasc:'+q['id'],language='en',question=q['question'],passage=' '.join(f),facts=f,options=[opts[i] for i in ix],gold=ix.index(labs.index(q['answerKey'])),source='qasc',official=p))
    require(len({r['id'] for r in rows})==len(rows),'Unique QASC IDs')
    rows=components(rows,lambda r:[norm(r['question']),*[norm(x) for x in r['facts']]])
    return partition(rows,True)
def split_check(rows,fields):
    seen={}
    for r in rows:
        for k in [r['group'],*fields(r)]:
            require(k not in seen or seen[k]==r['split'],'Cross-split leakage');seen[k]=r['split']
def describe(rows):
    by=collections.Counter((r['split'],r.get('pair',r.get('official'))) for r in rows)
    return dict(records=len(rows),groups=len({r['group'] for r in rows}),counts={s:{k:v for (x,k),v in sorted(by.items()) if x==s} for s in ('train','calibration','challenge')},sha256=digest(rows))
def extract(root):
    tt=translation(root);qq=qasc(root)
    split_check(tt,lambda r:[(r['leftLanguage'],norm(r['left'])),(r['rightLanguage'],norm(r['right']))]);split_check(qq,lambda r:[norm(r['question']),*[norm(x) for x in r['facts']]])
    return dict(translation=tt,qasc=qq)
def load(root):
    m=manifest();checked(root,m);data=extract(root);require({k:describe(v) for k,v in data.items()}==m['selection'],'Pinned extraction')
    return data
def main():
    a=argparse.ArgumentParser();a.add_argument('--root',type=Path,required=True);a.add_argument('--write',action='store_true');args=a.parse_args()
    if args.write:
        require(not (DIR/'provenance.json').exists(),'New manifest only')
        files=[dict(file=k,url=u,bytes=(args.root/k).stat().st_size,sha256=sha((args.root/k).read_bytes())) for k,u in sorted(FILES.items())]
        d=extract(args.root);m=dict(schema=1,qascRevision=REV,opusRelease='v2023-04-12',files=files,selection={k:describe(v) for k,v in d.items()},notes='Fixed topic and size filters, source group partition before scoring; QASC official validation not fitted; no Belebele.')
        (DIR/'provenance.json').write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n')
    else:d=load(args.root)
    print(json.dumps({k:describe(v) for k,v in d.items()},ensure_ascii=False),flush=True)
if __name__=='__main__':main()
