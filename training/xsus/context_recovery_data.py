"""Fresh independent follow-up for context training, with a second unseen template."""
import collections
import json
import pathlib
import random
import re
from reasoning_data import LANGS,build as build_v4,digest,require,sample_world,words
from reasoning_calibration import build_calibration as policy_v4,codes
from reliability_data import TASKS,build as build_v5
from recovery_data import KNOWN,build as build_v6,world,template as template_v6

DIR=pathlib.Path(__file__).resolve().parents[2]/'data/xsus-recovery-v6'
NOVEL={
 'en':{'key':'The assigned access value for {a} is code {b}.','box':'The assigned storage value for {a} is code {b}.','assign':'Person {a} is associated with station {b}.','label':'The identifier recorded for station {a} is label {b}.','qkey':'From these entries, identify the access code assigned to {a}.','qbox':'From these entries, identify the storage code assigned to {a}.','qbridge':'From these entries, identify the label of the station associated with {a}.'},
 'sq':{'key':'Vlera e caktuar e hyrjes për {a} është kodi {b}.','box':'Vlera e caktuar e ruajtjes për {a} është kodi {b}.','assign':'Personi {a} lidhet me stacionin {b}.','label':'Identifikuesi i shënuar për stacionin {a} është etiketa {b}.','qkey':'Nga këto shënime, identifiko kodin e hyrjes të caktuar për {a}.','qbox':'Nga këto shënime, identifiko kodin e ruajtjes të caktuar për {a}.','qbridge':'Nga këto shënime, identifiko etiketën e stacionit që lidhet me {a}.'},
 'fr':{'key':'La valeur d’accès attribuée à {a} est le code {b}.','box':'La valeur de stockage attribuée à {a} est le code {b}.','assign':'La personne {a} est associée à la station {b}.','label':'L’identifiant enregistré pour la station {a} est le label {b}.','qkey':'À partir de ces entrées, identifie le code d’accès attribué à {a}.','qbox':'À partir de ces entrées, identifie le code de stockage attribué à {a}.','qbridge':'À partir de ces entrées, identifie le label de la station associée à {a}.'},
}
ALL=KNOWN|{m[0].casefold() for t in NOVEL.values() for s in t.values() for m in words(s.format(a='',b=''))}


def template(p,k,s):return NOVEL[p][k] if s==6 else template_v6(p,k,s)

def entities(row):return {s for s in re.findall(r'\b[A-Z][a-z]{6}\b',row['passage']+' '+row['question']) if s.casefold() not in ALL}


def build():
    p4,a4=build_v4();c4,_=policy_v4();p5,a5=build_v5();p6,a6=build_v6();prior=sum(p4.values(),[])+sum(c4.values(),[])+sum(p5.values(),[])+sum(p6.values(),[]);ns=set().union(*(entities(r) for r in prior));cs=set().union(*(codes(r) for r in prior));rng=random.Random(8162027);new={};counter=[]
    for part,count in [('supplement',18),('calibration',8),('challenge',12)]:
        rows=[]
        for p in LANGS:
            for q in LANGS:
                for t in TASKS:
                    for i in range(count):
                        while True:
                            names,values=sample_world(rng,ns,cs)
                            if not any(n.casefold() in ALL for n in names):break
                        while len(values)<9:
                            v='Z'+str(rng.randrange(100000,999999))
                            if v not in cs:cs.add(v);values.append(v)
                        # Additional training has style 5, but all exact VIII.16 phase-A worlds are excluded.
                        style=6 if part=='challenge' and i%2 else (5 if i%2==0 else (0,1,3,4,5)[i%5]);r,cf=world(f'v6b-{part}-{p}-{q}-{t}-{i:02d}','train' if part=='supplement' else part,t,p,q,style,names,values,rng,template_fn=template,known_styles=(0,1,3,4,5),forced_styles=(5,6));r['source']='xsus-original-synthetic-v6b';rows.append(r)
                        if part=='challenge' and cf:cf['source']='xsus-original-synthetic-v6b';counter.append(cf)
        new[part]=rows
    new['counterfactual']=counter;seen={r['group'] for r in prior};names=set().union(*(entities(r) for r in prior));values=set().union(*(codes(r) for r in prior));orig={};expected={'supplement':648,'calibration':288,'challenge':432,'counterfactual':216}
    for part,rows in new.items():
        tasks=('direct','bridge') if part=='counterfactual' else TASKS;counts=collections.Counter((r['task'],r['passageLanguage'],r['questionLanguage']) for r in rows);require(len(rows)==expected[part] and set(counts)=={(t,p,q) for t in tasks for p in LANGS for q in LANGS} and set(counts.values())=={expected[part]//(len(tasks)*9)},'Invalid context partition balance')
        for r in rows:
            require(7<=len(r['sentences'])<=9 and ' '.join(r['sentences'])==r['passage'] and (r['answer'] is not None)==(r['task'] in ('direct','bridge')),'Invalid context row')
            if r['answer'] is not None:require(len(re.findall(r'(?<!\w)'+re.escape(r['answer'])+r'(?!\w)',r['passage']))==1,'Invalid context gold span')
            if part=='counterfactual':
                o=orig.get(r['group']);require(o and o['question']==r['question'] and o['answer']!=r['answer'] and entities(o)==entities(r) and codes(o)==codes(r),'Invalid context counterfactual')
            else:
                n,c=entities(r),codes(r);require(r['group'] not in seen and not n&names and not c&values,'Context world leakage');seen.add(r['group']);names|=n;values|=c;require(part=='challenge' or r['style']!=6,'Novel context style leaked')
                if part=='challenge':orig[r['group']]=r
    parts={'train':p5['train']+p6['train']+new['supplement'],'calibration':new['calibration'],'challenge':new['challenge'],'counterfactual':new['counterfactual'],'firstChallenge':p6['challenge']}
    def stat(v):return dict(records=len(v),answerable=sum(r['answer'] is not None for r in v),unanswerable=sum(r['answer'] is None for r in v),crossLanguage=sum(r['passageLanguage']!=r['questionLanguage'] for r in v),unseenStyle=sum(r['style']==6 for r in v),tokens=sum(len(words(r['passage']+' '+r['question'])) for r in v),sha256=digest(v))
    return parts,dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8162027,priorV5Sha256=digest(a5),priorV6Sha256=digest(a6),novelTemplatesSha256=digest(NOVEL),supplement=stat(new['supplement']),splits={k:stat(v) for k,v in parts.items()},notes='Follow-up context model trains on earlier training only plus new isolated supplement; style 5 now present in supplemental fitted worlds but original challenge remains untouched. Style 6 never in training/policy fitting. First challenge retrospective, fresh context challenge held out. Original synthetic single-word codes only; no independent human/legal audit.')


if __name__=='__main__':print(json.dumps(build()[1],ensure_ascii=False,indent=2))
