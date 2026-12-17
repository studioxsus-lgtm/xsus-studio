"""VIII.21 corpus: licensed aligned localization and isolated factual topics."""
import collections
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from grounding_data import ROOT,LANGS,require,digest,exact_span
DIR=ROOT/'data/xsus-contextual-v11'
FILES=[ROOT/'data/xsus-grounding-v9/source-facts.json',ROOT/'data/xsus-grounding-v9/transfer-facts.json',ROOT/'data/xsus-evidence-v10/source-cards.json',ROOT/'data/xsus-evidence-v10/followup-cards.json']
def norm(s):return re.sub(r'[.!?;:]+$','',re.sub(r'\s+',' ',unicodedata.normalize('NFKC',s).casefold()).strip())
def stable(s):return hashlib.sha256(s.encode()).hexdigest()
def parallel():
    rows=[];seen={l:set() for l in LANGS};ids=set();filemeta={}
    for p in sorted((DIR/'parallel').glob('*.jsonl')):
        filemeta[p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
        for line in p.read_text().splitlines():
            r=json.loads(line);require(r['id'] not in ids and r['source'] in ('jitsi','delta-app','delta-content') and r['section'].startswith(r['source']+':'),'Bad parallel identity');ids.add(r['id'])
            for l in LANGS:
                x=norm(r[l]);require(x and x not in seen[l] and 3<=len(x.split()) and len(x)<=450 and not re.search(r'[{}<>]',x),'Duplicate/invalid parallel text');seen[l].add(x)
            require(len({norm(r[l]) for l in LANGS})==3,'Untranslated pair');rows.append(r)
    manifest=json.loads((DIR/'provenance.json').read_text());require(len(rows)==manifest['count']==1636,'Parallel count')
    # Hold out entire namespaces in each source, not random translation rows.
    parts={k:[] for k in ('parallelTrain','parallelCalibration','parallelChallenge')}
    for src in sorted({r['source'] for r in rows}):
        groups=collections.defaultdict(list)
        for r in rows:
            if r['source']==src:groups[r['section']].append(r)
        total=sum(map(len,groups.values()));targets=dict(zip(parts,(total*.72,total*.14,total*.14)));assigned=collections.Counter()
        for key,rs in sorted(groups.items(),key=lambda g:(-len(g[1]),stable(g[0]))):
            available=[k for k in parts if not assigned[k]]
            # Small taxonomy source has few large sections: ensure nonempty splits.
            if len(groups)-sum(bool(assigned[k]) for k in parts)<=len(available) and available:choices=available
            else:choices=list(parts)
            dest=max(choices,key=lambda k:(targets[k]-assigned[k],k));parts[dest].extend(rs);assigned[dest]+=len(rs)
    require(all(v for v in parts.values()),'Empty parallel split')
    return parts,filemeta

def card(t,l):
    vals=t['cards'][l];p,q,qp,g,missing=vals[:5]
    return dict(passage=p,q=q,paraphrase=qp,answer=g,missing=missing,rival=vals[5] if len(vals)>5 else None)
def evidence():
    old=[t for f in FILES for t in json.loads(f.read_text())['topics']]
    old=sorted(old,key=lambda t:stable(t['id']));require(len(old)==54 and len({t['id'] for t in old})==54,'Prior source groups')
    fresh=json.loads((DIR/'evidence-sources.json').read_text())['topics'];ids={t['id'] for t in old};urls={t['source'] for t in old}
    for t in fresh:
        require(t['id'] not in ids and t['source'] not in urls and t['source'].startswith('https://') and t['split'] in ('calibration','challenge') and set(t['cards'])==set(LANGS),'Fresh evidence overlap');ids.add(t['id']);urls.add(t['source'])
        for l in LANGS:
            c=card(t,l);require(exact_span(c['passage'],c['answer']) is not None and c['rival'] and c['rival']!=c['answer'],'Invalid source evidence')
    # Prior topics have been evaluated before and are now development only.
    parts={'evidenceTrain':old[:40],'verifierTrain':old[40:],'evidenceCalibration':[t for t in fresh if t['split']=='calibration'],'evidenceChallenge':[t for t in fresh if t['split']=='challenge']}
    require([len(v) for v in parts.values()]==[40,14,6,10],'Evidence splits')
    return parts

def audit():
    p,files=parallel();e=evidence()
    def ps(rows):return dict(records=len(rows),groups=len({r['section'] for r in rows}),sources=dict(collections.Counter(r['source'] for r in rows)),sha256=digest(rows))
    return dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,parallel={k:ps(v) for k,v in p.items()},parallelFiles=files,provenanceSha256=hashlib.sha256((DIR/'provenance.json').read_bytes()).hexdigest(),evidence={k:dict(topics=len(v),cards=len(v)*3,sha256=digest(v)) for k,v in e.items()},sourceManifestSha256=hashlib.sha256((DIR/'evidence-sources.json').read_bytes()).hexdigest(),priorManifests={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in FILES},notes='Aligned licensed project localization, not a fully human-certified or general-language corpus; source namespace holdouts, exact text disjoint. Source-derived factual evidence questions are authored paraphrases/translations. Prior topics development only. No human audit of evidence; related translations and repeated query views are correlated.')
if __name__=='__main__':print(json.dumps(audit(),ensure_ascii=False,indent=2))
