"""Original fictional evidence reliability worlds, kept separate from VIII.14 tests."""
import collections
import json
import pathlib
import random
import re
from reasoning_data import LANGS, TEMPLATES, TEMPLATE_WORDS, build as build_v4, digest, require, sample_world, words
from reasoning_calibration import build_calibration as build_calibration_v4, codes, entities

DIR=pathlib.Path(__file__).resolve().parents[2]/'data/xsus-reliability-v5'
TASKS=('direct','bridge','missing','conflict')
# Style 3 is new training variation; style 4 is completely withheld from training/policy fitting.
NEW={
 'en':{
 'key':('Access code {b} belongs to {a}.','The register lists {b} as the access code of {a}.'),
 'box':('Storage code {b} belongs to {a}.','The register lists {b} as the storage code of {a}.'),
 'assign':('Station {b} is used by {a}.','The register gives station {b} to {a}.'),
 'label':('Label {b} identifies station {a}.','The register records label {b} for station {a}.'),
 'qkey':('Identify the access code belonging to {a}.','According to the register, what access code belongs to {a}?'),
 'qbox':('Identify the storage code belonging to {a}.','According to the register, what storage code belongs to {a}?'),
 'qbridge':('Identify the station label for {a}.','According to the register, which label identifies the station used by {a}?')},
 'sq':{
 'key':('Kodi i hyrjes {b} i përket {a}.','Regjistri shënon {b} si kod hyrjeje për {a}.'),
 'box':('Kodi i ruajtjes {b} i përket {a}.','Regjistri shënon {b} si kod ruajtjeje për {a}.'),
 'assign':('Stacioni {b} përdoret nga {a}.','Regjistri i cakton stacionin {b} personit {a}.'),
 'label':('Etiketa {b} identifikon stacionin {a}.','Regjistri shënon etiketën {b} për stacionin {a}.'),
 'qkey':('Identifiko kodin e hyrjes që i përket {a}.','Sipas regjistrit, cili kod hyrjeje i përket {a}?'),
 'qbox':('Identifiko kodin e ruajtjes që i përket {a}.','Sipas regjistrit, cili kod ruajtjeje i përket {a}?'),
 'qbridge':('Identifiko etiketën e stacionit për {a}.','Sipas regjistrit, cila etiketë identifikon stacionin që përdor {a}?')},
 'fr':{
 'key':('Le code d’accès {b} appartient à {a}.','Le registre indique {b} comme code d’accès de {a}.'),
 'box':('Le code de stockage {b} appartient à {a}.','Le registre indique {b} comme code de stockage de {a}.'),
 'assign':('La station {b} est utilisée par {a}.','Le registre attribue la station {b} à {a}.'),
 'label':('Le label {b} identifie la station {a}.','Le registre note le label {b} pour la station {a}.'),
 'qkey':('Identifie le code d’accès de {a}.','Selon le registre, quel code d’accès appartient à {a} ?'),
 'qbox':('Identifie le code de stockage de {a}.','Selon le registre, quel code de stockage appartient à {a} ?'),
 'qbridge':('Identifie le label de station pour {a}.','Selon le registre, quel label identifie la station utilisée par {a} ?')},
}
ALL_WORDS=TEMPLATE_WORDS|{m[0].casefold() for t in NEW.values() for styles in t.values() for text in styles for m in words(text.format(a='',b=''))}


def template(lang,kind,style):
    require(style in (0,1,3,4),'Unapproved style'); return TEMPLATES[lang][kind][style] if style<2 else NEW[lang][kind][style-3]


def resolve(facts,kind,target):
    """Gold-label oracle for dataset construction only; never used by inference."""
    if kind=='label':
        destinations={b for k,a,b in facts if k=='assign' and a==target}
        if len(destinations)!=1:return None
        target=next(iter(destinations))
    answers={b for k,a,b in facts if k==kind and a==target}
    return next(iter(answers)) if len(answers)==1 else None


def world_row(group,split,task,p,q,style,names,labels,rng):
    people=names[:3]; stations=names[3:6]; target=rng.randrange(3); family='bridge' if task=='bridge' or (task in ('missing','conflict') and rng.randrange(2)) else 'direct'
    kind=rng.choice(('key','box')) if family=='direct' else 'label'; facts=[]; wanted=people[target]
    if family=='direct':
        for i,a in enumerate(people):
            for j,k in enumerate(('key','box')): facts.append((k,names[6] if task=='missing' and i==target and k==kind else a,labels[2*i+j]))
        owner=wanted; qkind='q'+kind
    else:
        mapping=rng.sample(stations,3); owner=mapping[target]; qkind='qbridge'
        facts.extend(('assign',a,mapping[i]) for i,a in enumerate(people));facts.extend(('label',names[6] if task=='missing' and a==owner else a,labels[i]) for i,a in enumerate(stations))
    facts.append((kind,owner if task=='conflict' else names[6],labels[6]))
    rng.shuffle(facts); answer=resolve(facts,kind,wanted)
    require((answer is not None)==(task in ('direct','bridge')),'Gold oracle mismatch')
    styles=[4 if style==4 else rng.choice((0,1,3)) for _ in facts]
    sentences=[template(p,k,s).format(a=a,b=b) for (k,a,b),s in zip(facts,styles)]; question=template(q,qkind,style).format(a=wanted)
    row=dict(id=group,group=group,split=split,task=task,family=family,passageLanguage=p,questionLanguage=q,style=style,passage=' '.join(sentences),question=question,answer=answer,sentences=sentences,source='xsus-original-synthetic-v5',license='CC0-1.0',provenance='original-synthetic')
    cf=None
    if answer is not None:
        alt=next(b for k,a,b in facts if k==kind and b!=answer); swap={answer:alt,alt:answer}; changed=[(k,a,swap.get(b,b)) for k,a,b in facts]; cf_sent=[template(p,k,s).format(a=a,b=b) for (k,a,b),s in zip(changed,styles)]; require(resolve(changed,kind,wanted)==alt,'Counterfactual oracle mismatch'); cf={**row,'id':group+'-cf','split':'counterfactual','answer':alt,'sentences':cf_sent,'passage':' '.join(cf_sent)}
    return row,cf


def names_in(row):return {s for s in re.findall(r'\b[A-Z][a-z]{6}\b',row['passage']+' '+row['question']) if s.casefold() not in ALL_WORDS}


def validate(parts,prior):
    seen_groups={r['group'] for r in prior}; all_names=set().union(*(names_in(r) for r in prior)); all_codes=set().union(*(codes(r) for r in prior)); expected={'trainNew':648,'calibration':216,'challenge':360,'counterfactual':180}; originals={}
    for key,rows in parts.items():
        require(len(rows)==expected[key],'Wrong partition count'); count=collections.Counter((r['task'],r['passageLanguage'],r['questionLanguage']) for r in rows)
        tasks=('direct','bridge') if key=='counterfactual' else TASKS
        require(set(count)=={(t,p,q) for t in tasks for p in LANGS for q in LANGS} and set(count.values())=={expected[key]//(len(tasks)*9)},'Unbalanced task/language partition')
        for r in rows:
            require(len(r['sentences'])==7 and ' '.join(r['sentences'])==r['passage'] and r['license']=='CC0-1.0' and r['provenance']=='original-synthetic','Invalid evidence row')
            if key=='counterfactual':
                orig=originals.get(r['group']); require(orig and orig['question']==r['question'] and orig['answer']!=r['answer'] and codes(orig)==codes(r) and names_in(orig)==names_in(r),'Invalid counterfactual isolation')
            else:
                n,c=names_in(r),codes(r); require(r['group'] not in seen_groups and not n&all_names and not c&all_codes,'Cross-partition world leakage'); seen_groups.add(r['group']); all_names|=n; all_codes|=c
                require(key=='challenge' or r['style']!=4,'Unseen style leaked into fitting')
                if key=='challenge':originals[r['group']]=r
            require((r['answer'] is not None)==(r['task'] in ('direct','bridge')),'Invalid answerability')
            if r['answer'] is not None:require(len(re.findall(r'(?<!\w)'+re.escape(r['answer'])+r'(?!\w)',r['passage']))==1,'Invalid gold span')


def build():
    base,ba=build_v4(); previous_policy,pa=build_calibration_v4(); prior=sum(base.values(),[])+sum(previous_policy.values(),[]); names=set().union(*(names_in(r) for r in prior)); labels=set().union(*(codes(r) for r in prior)); rng=random.Random(8152026); new={}; counter=[]
    for part,count in [('trainNew',18),('calibration',6),('challenge',10)]:
        rows=[]
        for p in LANGS:
            for q in LANGS:
                for t in TASKS:
                    for i in range(count):
                        while True:
                            ns,cs=sample_world(rng,names,labels)
                            if not any(n.casefold() in ALL_WORDS for n in ns):break
                        while True:
                            extra='Z'+str(rng.randrange(100000,999999))
                            if extra not in labels:labels.add(extra);break
                        style=4 if part=='challenge' and i%2 else (0,1,3)[i%3]; row,cf=world_row(f'v5-{part}-{p}-{q}-{t}-{i:02d}','train' if part=='trainNew' else part,t,p,q,style,ns,cs+[extra],rng); rows.append(row)
                        if part=='challenge' and cf:counter.append(cf)
        new[part]=rows
    new['counterfactual']=counter; validate(new,prior); parts={'train':base['train']+new['trainNew'],'calibration':new['calibration'],'challenge':new['challenge'],'counterfactual':counter,'legacyEval':base['eval']}
    def stats(v):return dict(records=len(v),answerable=sum(r['answer'] is not None for r in v),unanswerable=sum(r['answer'] is None for r in v),crossLanguage=sum(r['passageLanguage']!=r['questionLanguage'] for r in v),unseenStyle=sum(r['style']==4 for r in v),tokens=sum(len(words(r['passage']+' '+r['question'])) for r in v),sha256=digest(v))
    audit=dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8152026,priorAuditSha256=digest(ba),priorPolicyAuditSha256=digest(pa),newTemplatesSha256=digest(NEW),newTrain=stats(new['trainNew']),splits={k:stats(v) for k,v in parts.items()},notes='Original synthetic fictional registry worlds; conflict means two equally authoritative different codes, no unique answer. Original VIII.14 training reused; all previous evaluation and policy worlds excluded from new fitting. Style 4 entirely withheld from training/calibration. Counterfactual shares only challenge parent. No independent human or legal audit.')
    return parts,audit


if __name__=='__main__':print(json.dumps(build()[1],ensure_ascii=False,indent=2))
