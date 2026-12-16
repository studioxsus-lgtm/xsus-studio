"""Independent fictional worlds for answer recovery without test leakage."""
import collections
import json
import pathlib
import random
import re
from reasoning_data import LANGS, build as build_v4, digest, require, sample_world, words
from reasoning_calibration import build_calibration as policy_v4, codes
from reliability_data import TASKS, ALL_WORDS, build as build_v5, resolve, template as previous_template

DIR=pathlib.Path(__file__).resolve().parents[2]/'data/xsus-recovery-v6'
# Style 5 is held out entirely from both ranker fitting and policy selection.
NOVEL={
 'en':{'key':'For the access code, the entry for {a} reads {b}.','box':'For the storage code, the entry for {a} reads {b}.','assign':'Under station assignment, {a} is listed with {b}.','label':'Under station labels, {a} is listed with {b}.','qkey':'Look up {a} in the access code entries. Which value is stated?','qbox':'Look up {a} in the storage code entries. Which value is stated?','qbridge':'Follow the station assignment of {a} to its label. Which value is stated?'},
 'sq':{'key':'Te kodet e hyrjes, shënimi për {a} është {b}.','box':'Te kodet e ruajtjes, shënimi për {a} është {b}.','assign':'Te caktimet e stacioneve, {a} figuron me {b}.','label':'Te etiketat e stacioneve, {a} figuron me {b}.','qkey':'Kërko {a} te kodet e hyrjes. Cila vlerë është shënuar?','qbox':'Kërko {a} te kodet e ruajtjes. Cila vlerë është shënuar?','qbridge':'Ndiq caktimin e stacionit për {a} deri te etiketa. Cila vlerë është shënuar?'},
 'fr':{'key':'Dans les codes d’accès, la fiche de {a} indique {b}.','box':'Dans les codes de stockage, la fiche de {a} indique {b}.','assign':'Dans les affectations de stations, {a} figure avec {b}.','label':'Dans les labels de stations, {a} figure avec {b}.','qkey':'Cherche {a} parmi les codes d’accès. Quelle valeur est indiquée ?','qbox':'Cherche {a} parmi les codes de stockage. Quelle valeur est indiquée ?','qbridge':'Suis l’affectation de station de {a} jusqu’au label. Quelle valeur est indiquée ?'},
}
KNOWN=ALL_WORDS|{m[0].casefold() for t in NOVEL.values() for s in t.values() for m in words(s.format(a='',b=''))}


def template(lang,kind,style):return NOVEL[lang][kind] if style==5 else previous_template(lang,kind,style)


def entities(row):return {s for s in re.findall(r'\b[A-Z][a-z]{6}\b',row['passage']+' '+row['question']) if s.casefold() not in KNOWN}


def world(group,split,task,p,q,style,names,labels,rng,template_fn=template,known_styles=(0,1,3,4),forced_styles=(5,)):
    people=names[:3];stations=names[3:6];target=rng.randrange(3);wanted=people[target];family='bridge' if task=='bridge' or (task in ('missing','conflict') and rng.randrange(2)) else 'direct';kind=rng.choice(('key','box')) if family=='direct' else 'label';facts=[]
    if family=='direct':
        for i,a in enumerate(people):
            for j,k in enumerate(('key','box')):facts.append((k,names[6] if task=='missing' and i==target and k==kind else a,labels[2*i+j]))
        owner=wanted;qkind='q'+kind
    else:
        mapping=rng.sample(stations,3);owner=mapping[target];qkind='qbridge';facts.extend(('assign',a,mapping[i]) for i,a in enumerate(people));facts.extend(('label',names[6] if task=='missing' and a==owner else a,labels[i]) for i,a in enumerate(stations))
    facts.append((kind,owner if task=='conflict' else names[6],labels[6]))
    # Add 0–2 unrelated distractors uniformly across task types. No answer lookup at inference.
    for i in range(rng.randrange(3)):facts.append((kind,names[6],labels[7+i]))
    rng.shuffle(facts);answer=resolve(facts,kind,wanted);require((answer is not None)==(task in ('direct','bridge')),'Gold oracle mismatch')
    # Some questions have two sentences in style 5. The encoder reads the full question.
    styles=[style if style in forced_styles else rng.choice(known_styles) for _ in facts];sentences=[template_fn(p,k,s).format(a=a,b=b) for (k,a,b),s in zip(facts,styles)];question=template_fn(q,qkind,style).format(a=wanted)
    row=dict(id=group,group=group,split=split,task=task,family=family,passageLanguage=p,questionLanguage=q,style=style,passage=' '.join(sentences),question=question,answer=answer,sentences=sentences,source='xsus-original-synthetic-v6',license='CC0-1.0',provenance='original-synthetic');cf=None
    if answer is not None:
        alt=next(b for k,a,b in facts if k==kind and b!=answer);swap={answer:alt,alt:answer};changed=[(k,a,swap.get(b,b)) for k,a,b in facts];cs=[template_fn(p,k,s).format(a=a,b=b) for (k,a,b),s in zip(changed,styles)];require(resolve(changed,kind,wanted)==alt,'Counterfactual oracle mismatch');cf={**row,'id':group+'-cf','split':'counterfactual','answer':alt,'passage':' '.join(cs),'sentences':cs}
    return row,cf


COUNTS={'train':648,'calibration':288,'challenge':432,'counterfactual':216}


def validate(parts,prior):
    seen={r['group'] for r in prior};names=set().union(*(entities(r) for r in prior));values=set().union(*(codes(r) for r in prior));originals={};ids=set()
    for part,rows in parts.items():
        require(len(rows)==COUNTS[part],'Wrong partition count');tasks=('direct','bridge') if part=='counterfactual' else TASKS;counts=collections.Counter((r['task'],r['passageLanguage'],r['questionLanguage']) for r in rows);require(set(counts)=={(t,p,q) for t in tasks for p in LANGS for q in LANGS} and set(counts.values())=={COUNTS[part]//(len(tasks)*9)},'Unbalanced task/language partition')
        for r in rows:
            require(r['id'] not in ids and r['split']==part and 7<=len(r['sentences'])<=9 and ' '.join(r['sentences'])==r['passage'] and r['license']=='CC0-1.0' and r['provenance']=='original-synthetic','Invalid evidence row');ids.add(r['id'])
            if part=='counterfactual':
                orig=originals.get(r['group']);require(orig and orig['question']==r['question'] and orig['answer']!=r['answer'] and codes(orig)==codes(r) and entities(orig)==entities(r),'Invalid counterfactual isolation')
            else:
                n,c=entities(r),codes(r);require(r['group'] not in seen and not n&names and not c&values,'Cross-partition world leakage');seen.add(r['group']);names|=n;values|=c;require(part=='challenge' or r['style']!=5,'Unseen style leaked into fitting')
                if part=='challenge':originals[r['group']]=r
            require((r['answer'] is not None)==(r['task'] in ('direct','bridge')),'Invalid answerability')
            if r['answer'] is not None:require(len(re.findall(r'(?<!\w)'+re.escape(r['answer'])+r'(?!\w)',r['passage']))==1,'Invalid gold span')


def build():
    base,ba=build_v4();cal,ca=policy_v4();v5,va=build_v5();prior=sum(base.values(),[])+sum(cal.values(),[])+sum(v5.values(),[]);names=set().union(*(entities(r) for r in prior));values=set().union(*(codes(r) for r in prior));rng=random.Random(8162026);parts={};counter=[]
    for part,count in [('train',18),('calibration',8),('challenge',12)]:
        rows=[]
        for p in LANGS:
            for q in LANGS:
                for t in TASKS:
                    for i in range(count):
                        while True:
                            ns,cs=sample_world(rng,names,values)
                            if not any(n.casefold() in KNOWN for n in ns):break
                        while len(cs)<9:
                            extra='Z'+str(rng.randrange(100000,999999))
                            if extra not in values:values.add(extra);cs.append(extra)
                        style=5 if part=='challenge' and i%2 else (0,1,3,4)[i%4];r,cf=world(f'v6-{part}-{p}-{q}-{t}-{i:02d}',part,t,p,q,style,ns,cs,rng);rows.append(r)
                        if part=='challenge' and cf:counter.append(cf)
        parts[part]=rows
    parts['counterfactual']=counter;validate(parts,prior)
    def stats(v):return dict(records=len(v),answerable=sum(r['answer'] is not None for r in v),unanswerable=sum(r['answer'] is None for r in v),crossLanguage=sum(r['passageLanguage']!=r['questionLanguage'] for r in v),unseenStyle=sum(r['style']==5 for r in v),tokens=sum(len(words(r['passage']+' '+r['question'])) for r in v),sha256=digest(v))
    audit=dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8162026,priorDataAuditSha256=digest(va),priorV4AuditSha256=digest(ba),priorV4PolicySha256=digest(ca),novelTemplatesSha256=digest(NOVEL),splits={k:stats(v) for k,v in parts.items()},notes='All new worlds are isolated from earlier phases. Style 4 now permitted in fresh ranker training, but previous exact rows are excluded; new style 5 wholly withheld from training/calibration. Original fictional synthetic single-word registry codes, not natural language factual QA. No independent human or legal audit.')
    return parts,audit


if __name__=='__main__':print(json.dumps(build()[1],ensure_ascii=False,indent=2))
