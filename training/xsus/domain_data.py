"""VIII.22 structured factual evidence with isolated entities and sources.

Source rows are immutable selected values, not generated facts. Language
templates are authored and not independently reviewed. A candidate is supported
only by the specified source snapshot and is not an authoritative live fact.
"""
import collections
import hashlib
import json
import re
from pathlib import Path
from contextual_data import LANGS,norm,stable
from grounding_data import ROOT,require,digest
DIR=ROOT/'data/xsus-domain-evidence-v12'
SPLITS=('train','verifier','calibration','challenge','sourceChallenge')
RELATIONS={
 'territory':('macroregion','subregion','currency'),
 'language':('likelyScript','likelyTerritory','languageCode'),
 'city':('cityTerritory','cityRegion','cityTimezone')
}
# Direct labels and an independently worded held-out template per relation.
# Entity is inserted verbatim as a proper name (CLDR localisation where available).
LABELS={
 'macroregion': {'sq':('rajoni i gjerë','pjesa e gjerë gjeografike'),'en':('broad region','large geographic area'),'fr':('grande région','vaste zone géographique')},
 'subregion': {'sq':('nënrajoni','ndarja e ngushtë gjeografike'),'en':('subregion','smaller geographic division'),'fr':('sous-région','division géographique plus précise')},
 'currency': {'sq':('kodi i monedhës','shkurtimi i valutës ligjore'),'en':('currency code','legal tender abbreviation'),'fr':('code monétaire','abréviation de la monnaie légale')},
 'likelyScript': {'sq':('shkrimi i parazgjedhur në CLDR','sistemi i shkrimit që sugjeron CLDR'),'en':('CLDR default script','writing system inferred by CLDR'),'fr':('écriture par défaut CLDR','système graphique suggéré par CLDR')},
 'likelyTerritory': {'sq':('territori i parazgjedhur në CLDR','zona që sugjeron CLDR për këtë gjuhë'),'en':('CLDR default territory','area inferred for this language by CLDR'),'fr':('territoire par défaut CLDR','zone suggérée par CLDR pour cette langue')},
 'languageCode': {'sq':('kodi i gjuhës','identifikuesi i shkurtër gjuhësor'),'en':('language code','short language identifier'),'fr':('code linguistique','identifiant court de la langue')},
 'cityTerritory': {'sq':('territori i qytetit','shteti ose territori ku është regjistruar qyteti'),'en':('city territory','country or territory in which the city is listed'),'fr':('territoire de la ville','pays ou territoire où figure la ville')},
 'cityRegion': {'sq':('rajoni administrativ','ndarja administrative e nivelit të parë'),'en':('administrative region','first-level administrative division'),'fr':('région administrative','division administrative du premier niveau')},
 'cityTimezone': {'sq':('zona kohore','identifikuesi i orës lokale'),'en':('time zone','local clock zone identifier'),'fr':('fuseau horaire','identifiant de la zone horaire')}
}
DOMAIN={'territory':{'sq':'territor','en':'territory','fr':'territoire'},'language':{'sq':'gjuhë','en':'language','fr':'langue'},'city':{'sq':'qytet','en':'city','fr':'ville'}}
# Templates indexed by view: fit may see 0,1. Calibration/challenge use 2,3 only.
# Questions and passages use separate patterns, no hidden label strings/codes at inference.
Q={
 'sq':('Për {entity} ({domain}), cili është {label}?','Çfarë vlere ka {label} për {entity}?','Në këtë katalog, çfarë shfaqet si {label} kur kërkoj {entity}?','Më duhet informacion për {entity}: si identifikohet {label}?'),
 'en':('For {entity} ({domain}), what is the {label}?','What value does {entity} have for {label}?','In this catalogue, what appears as the {label} when looking up {entity}?','I need information about {entity}: how is the {label} identified?'),
 'fr':('Pour {entity} ({domain}), quel est le champ {label} ?','Quelle valeur est indiquée pour {label} de {entity} ?','Dans ce catalogue, que trouve-t-on comme {label} en recherchant {entity} ?','Je cherche une information sur {entity} : comment identifier le champ {label} ?')}
P={
 'sq':('{entity} — {label}: {value}.','Për {entity}, burimi shënon {value} në fushën {label}.','Në regjistrin e burimit, {label} e lidhur me {entity} është {value}.','Katalogu e rendit {entity} me vlerën {value} për {label}.'),
 'en':('{entity} — {label}: {value}.','For {entity}, the source records {value} in the {label} field.','In the source register, the {label} associated with {entity} is {value}.','The catalogue lists {entity} with {value} for the {label}.'),
 'fr':('{entity} — {label} : {value}.','Pour {entity}, la source indique {value} dans le champ {label}.','Dans le registre source, le champ {label} associé à {entity} vaut {value}.','Le catalogue répertorie {entity} avec {value} pour le champ {label}.')}
# For challenge view 2/3, systematically use unseen label paraphrases in the
# question but alternate labels in the evidence. Text, not a relation code, is scored.
def label(r,l,v):return LABELS[r][l][int(v in (1,2))]
def question(row,r,l,v):return Q[l][v].format(entity=row['names'][l],domain=DOMAIN[row['domain']][l],label=label(r,l,v))
def passage(row,r,l,v):return P[l][v].format(entity=row['names'][l],domain=DOMAIN[row['domain']][l],label=label(r,l,v),value=row['facts'][r]['values'][l])
def h(s):return int(stable(s)[:14],16)
def source_rows():
    rows=[];ids=set();aliases=collections.defaultdict(set);meta=json.loads((DIR/'provenance.json').read_text())
    for f in sorted((DIR/'facts').glob('*.jsonl')):
        for line in f.read_text().splitlines():
            t=json.loads(line);domain=t['domain'];require(domain in RELATIONS and t['id'] not in ids and t['id'].startswith(domain+':'),'Entity ID');ids.add(t['id'])
            require(t['source']==('natural-earth' if domain=='city' else 'cldr') and t['group'].startswith(domain+':'),'Source group')
            require(set(t['names'])==set(LANGS) and set(t['facts'])<=set(RELATIONS[domain]) and len(t['facts'])>=2,'Entity fields')
            for l in LANGS:
                name=t['names'][l];require(isinstance(name,str) and 0<len(name)<=120 and norm(name) not in aliases[(domain,l)],'Duplicate entity alias');aliases[(domain,l)].add(norm(name))
            for r,fact in t['facts'].items():
                require(set(fact)=={'key','values'} and isinstance(fact['key'],str) and 0<len(fact['key'])<=120 and set(fact['values'])==set(LANGS),'Fact shape')
                for value in fact['values'].values():require(isinstance(value,str) and 0<len(value)<=120,'Fact bounds')
            rows.append(t)
    require(dict(collections.Counter(t['domain'] for t in rows))==meta['counts'],'Pinned source counts')
    return rows
def splits():
    rows=source_rows();parts={s:[] for s in SPLITS}
    # Territory clusters are complete subregions. Language groups are entities;
    # data lack a complete language-family taxonomy. All cities are held out
    # by source; exclude exact aliases shared with any CLDR entity.
    aliases={norm(v) for t in rows if t['source']=='cldr' for v in t['names'].values()}
    for t in rows:
        if t['domain']=='city' and not any(norm(v) in aliases for v in t['names'].values()):parts['sourceChallenge'].append({**t,'split':'sourceChallenge'})
    for domain in ('territory','language'):
        groups=collections.defaultdict(list)
        for t in rows:
            if t['domain']==domain:groups[t['group']].append(t)
        n=sum(map(len,groups.values()));targets=dict(zip(SPLITS[:4],[n*.60,n*.15,n*.10,n*.15]));assigned=collections.Counter()
        for g,rs in sorted(groups.items(),key=lambda x:(-len(x[1]),stable('v822:'+x[0]))):
            dest=max(SPLITS[:4],key=lambda s:(targets[s]-assigned[s],s));parts[dest].extend({**t,'split':dest} for t in rs);assigned[dest]+=len(rs)
    require(all(v for v in parts.values()),'Empty split')
    return {k:sorted(v,key=lambda t:t['id']) for k,v in parts.items()}
def facts(rows):
    return [(t,r) for t in rows for r in sorted(t['facts'])]
def factid(t,r):return t['id']+'/'+r
class Pools:
    def __init__(self,rows):
        self.rows=rows;self.byrel=collections.defaultdict(list);self.byid={t['id']:t for t in rows}
        for t,r in facts(rows):self.byrel[r].append((t,r))
    def distractors(self,t,r,serial):
        # Same entity, wrong relation; then other entity, right relation with
        # different answer; and another entity, wrong relation. No fake documents.
        same=[(t,x) for x in sorted(t['facts']) if x!=r]
        other=[(u,s) for u,s in self.byrel[r] if u['id']!=t['id'] and u['facts'][s]['key']!=t['facts'][r]['key']]
        if not other:other=[(u,s) for u,s in self.byrel[r] if u['id']!=t['id']]
        require(same and other,'Hard negative unavailable')
        a=same[h(serial+'a')%len(same)];b=other[h(serial+'b')%len(other)]
        wrong=[(b[0],x) for x in sorted(b[0]['facts']) if x!=r];require(wrong,'Other relation')
        c=wrong[h(serial+'c')%len(wrong)]
        return [a,b,c]
    def case(self,t,r,ql,dl,v):
        serial=f'{factid(t,r)}:{ql}:{dl}:{v}'
        p=(t,r);ds=self.distractors(t,r,serial);posview=3 if v==2 else (2 if v==3 else 1-v)
        candidates=[]
        for i,(u,s) in enumerate([p,*ds]):
            # Different source entity distractor is real evidence for another question.
            distractor=ds[0] if i!=1 else ds[2]
            # Every document gets two true sentences. Make the second sentence
            # independent of the target question (never add a positive to a negative).
            if factid(*distractor) in (factid(u,s),factid(t,r)):
                distractor=ds[2] if factid(*ds[2])!=factid(u,s) else ds[1]
            require(factid(*distractor)!=factid(t,r),'Leakage in negative context')
            s1=passage(u,s,dl,posview);s2=passage(*distractor,dl,posview)
            sent=[s1,s2] if h(serial+str(i))%2 else [s2,s1]
            candidates.append(dict(id=factid(u,s),sentences=sent,primary=s1,other=s2,otherId=factid(*distractor),answer=u['facts'][s]['values'][ql],otherAnswer=distractor[0]['facts'][distractor[1]]['values'][ql],otherKey=distractor[0]['facts'][distractor[1]]['key']))
        # Shuffle deterministically; candidate ID used for evaluation only.
        candidates.sort(key=lambda d:stable(serial+d['id']))
        pos=next(i for i,d in enumerate(candidates) if d['id']==factid(t,r))
        return dict(id=serial,split=t['split'],group=t['group'],entity=t['id'],domain=t['domain'],relation=r,ql=ql,dl=dl,view=v,question=question(t,r,ql,v),answer=t['facts'][r]['values'][ql],answerKey=t['facts'][r]['key'],target=pos,candidates=candidates)
def evaluation_cases(rows,mode):
    require(mode in ('verifier','calibration','challenge','sourceChallenge') and all(t['split']==mode for t in rows),'Evaluation split')
    pool=Pools(rows)
    for t,r in facts(rows):
        for i,ql in enumerate(LANGS):
            for j,dl in enumerate(LANGS):
                v=(i+j)%2+(0 if mode=='verifier' else 2)
                yield pool.case(t,r,ql,dl,v)
def audit():
    rows=source_rows();p=splits();files={str(f.relative_to(DIR)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted((DIR/'facts').glob('*.jsonl'))}
    return dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,sourceRows=len(rows),unassignedCityAliases=len(rows)-sum(map(len,p.values())),files=files,provenanceSha256=hashlib.sha256((DIR/'provenance.json').read_bytes()).hexdigest(),splits={k:dict(entities=len(v),facts=sum(len(t['facts']) for t in v),groups=len({t['group'] for t in v}),domains=dict(collections.Counter(t['domain'] for t in v)),sha256=digest(v)) for k,v in p.items()},notes='Entity- and territory-subregion-disjoint; language families not isolated; city source held out entirely, exact CLDR aliases removed. Templates and snapshot-derived labels not independently reviewed; common values and conceptual links may recur.')
if __name__=='__main__':print(json.dumps(audit(),ensure_ascii=False,indent=2))
