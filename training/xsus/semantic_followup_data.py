"""Fresh worlds and unseen constructions after the first semantic experiment failed."""
import collections
import json
import random
import string
from semantic_data import T,ENTITY,VALUE,TASKS,LANGS,DIR,build as first,oracle,digest,require

# New style 7 calibration; 8–9 held out entirely. Use known concepts in novel
# syntactic arrangements, not a claim about arbitrary unknown vocabulary.
NEW={
'en':{
'key':('The credential {b} authorizes entry for {a}.','Admission credential — {a}: {b}.','Entry is authorized for {a} only with passcode {b}.'),
'box':('The credential {b} authorizes locker access for {a}.','Storage credential — {a}: {b}.','For deposited belongings, the locker opens for {a} with code {b}.'),
'assignf':('{a} has been allocated the terminal {b}.','Worker {a} — assigned station {b}.','The operator named {a} is at the service point {b}.'),
'assignr':('Terminal {b} has been allocated to {a}.','Assigned station {b} — worker {a}.','The service point named {b} is operated by {a}.'),
'label':('The label {b} identifies the terminal {a}.','Station {a} — unique marker {b}.','The emblem {b} distinguishes service point {a}.'),
'ignore':('The credential {b} was not assigned to {a}.','Denied claim — {a}: {b}.','The alleged passcode {b} for {a} is false.'),
'qkey':('Which credential authorizes entry for {a}?','Admission credential for {a}: which one?','With which passcode is entry authorized for {a}?'),
'qbox':('Which credential authorizes locker access for {a}?','Storage credential for {a}: which one?','With which code does the locker open for the belongings of {a}?'),
'qbridge':('Which label identifies the terminal allocated to {a}?','Unique marker of the assigned station for {a}: which one?','Which emblem distinguishes the service point operated by {a}?'),
},
'sq':{
'key':('Kredenciali {b} autorizon hyrjen për {a}.','Kredenciali i pranimit — {a}: {b}.','Hyrja lejohet për {a} vetëm me fjalëkalimin {b}.'),
'box':('Kredenciali {b} autorizon hapjen e dollapit për {a}.','Kredenciali i ruajtjes — {a}: {b}.','Për sendet e depozituara, dollapi hapet për {a} me kodin {b}.'),
'assignf':('{a} është caktuar te terminali {b}.','Punonjësi {a} — stacioni i caktuar {b}.','Operatori me emrin {a} ndodhet te pika e shërbimit {b}.'),
'assignr':('Terminali {b} i është caktuar {a}.','Stacioni i caktuar {b} — punonjësi {a}.','Pika e shërbimit me emrin {b} përdoret nga {a}.'),
'label':('Etiketa {b} identifikon terminalin {a}.','Stacioni {a} — shenjuesi unik {b}.','Emblema {b} dallon pikën e shërbimit {a}.'),
'ignore':('Kredenciali {b} nuk i është caktuar {a}.','Pretendimi i mohuar — {a}: {b}.','Fjalëkalimi i pretenduar {b} për {a} është i rremë.'),
'qkey':('Cili kredencial autorizon hyrjen për {a}?','Kredenciali i pranimit për {a}: cili është?','Me cilin fjalëkalim lejohet hyrja për {a}?'),
'qbox':('Cili kredencial autorizon hapjen e dollapit për {a}?','Kredenciali i ruajtjes për {a}: cili është?','Me cilin kod hapet dollapi i sendeve të {a}?'),
'qbridge':('Cila etiketë identifikon terminalin e caktuar për {a}?','Shenjuesi unik i stacionit të caktuar për {a}: cili është?','Cila emblemë dallon pikën e shërbimit që përdor {a}?'),
},
'fr':{
'key':('Le justificatif {b} autorise l’entrée de {a}.','Justificatif d’admission — {a} : {b}.','L’entrée est autorisée pour {a} uniquement avec le mot de passe {b}.'),
'box':('Le justificatif {b} autorise l’ouverture du casier de {a}.','Justificatif de stockage — {a} : {b}.','Pour les effets déposés, le casier de {a} s’ouvre avec le code {b}.'),
'assignf':('{a} est affecté au terminal {b}.','Employé {a} — station attribuée {b}.','L’opérateur nommé {a} se trouve au point de service {b}.'),
'assignr':('Le terminal {b} est affecté à {a}.','Station attribuée {b} — employé {a}.','Le point de service nommé {b} est utilisé par {a}.'),
'label':('Le label {b} identifie le terminal {a}.','Station {a} — repère unique {b}.','L’emblème {b} distingue le point de service {a}.'),
'ignore':('Le justificatif {b} n’a pas été attribué à {a}.','Affirmation démentie — {a} : {b}.','Le mot de passe présumé {b} de {a} est faux.'),
'qkey':('Quel justificatif autorise l’entrée de {a} ?','Justificatif d’admission pour {a} : lequel ?','Avec quel mot de passe l’entrée est autorisée pour {a} ?'),
'qbox':('Quel justificatif autorise l’ouverture du casier de {a} ?','Justificatif de stockage pour {a} : lequel ?','Avec quel code s’ouvre le casier des effets de {a} ?'),
'qbridge':('Quel label identifie le terminal attribué à {a} ?','Repère unique de la station attribuée à {a} : lequel ?','Quel emblème distingue le point de service utilisé par {a} ?'),
}}
COUNTS={'train':2160,'calibration':360,'challenge':720,'counterfactual':360,'paraphrase':720}
def render(facts,qkind,target,p,q,ss,qs):
    def template(l,k,s):return T[l][k][s] if s<7 else NEW[l][k][s-7]
    sent=[template(p,k,s).format(a=a,b=b) for (k,a,b),s in zip(facts,ss)]
    return dict(passage=' '.join(sent),question=template(q,qkind,qs).format(a=target),sentences=sent)

def build():
    previous,pa=first();old=sum(previous.values(),[]);ns=set().union(*(set(ENTITY.findall(r['passage']+' '+r['question'])) for r in old));vs=set().union(*(set(VALUE.findall(r['passage'])) for r in old));rng=random.Random(8173026);parts={};cf=[];para=[]
    def unique(pool,fn):
        while True:
            x=fn()
            if x not in pool:pool.add(x);return x
    for part,count,styles in [('train',60,tuple(range(7))),('calibration',10,(7,)),('challenge',20,(8,9))]:
        rows=[]
        for p in LANGS:
          for q in LANGS:
            for task in TASKS:
              for i in range(count):
                n=[unique(ns,lambda:'X'+''.join(rng.choices(string.ascii_lowercase,k=8))) for _ in range(7)];v=[unique(vs,lambda:rng.choice('RVW')+str(rng.randrange(100000,1000000))) for _ in range(9)]
                people=n[:3];station=n[3:6];target=rng.choice(people);bridge=task=='bridge' or (task in ('missing','conflict') and rng.randrange(2));kind='label' if bridge else rng.choice(('key','box'));qkind='qbridge' if bridge else 'q'+kind
                if bridge:
                    mapping=rng.sample(station,3);owner=mapping[people.index(target)];facts=[(rng.choice(('assignf','assignr')),a,b) for a,b in zip(people,mapping)]+[('label',n[6] if task=='missing' and a==owner else a,v[j]) for j,a in enumerate(station)]
                else:
                    owner=target;facts=[(k,n[6] if task=='missing' and a==owner and k==kind else a,v[2*j+b]) for j,a in enumerate(people) for b,k in enumerate(('key','box'))]
                # Hard negative is tied to the actual query owner, not a separate entity.
                facts += [(kind,owner if task=='conflict' else n[6],v[6]),('ignore',owner,v[7])];rng.shuffle(facts);ss=[rng.choice(styles) for _ in facts];qs=rng.choice(styles)
                group=f'v7b-{part}-{p}-{q}-{task}-{i:02d}';answer=oracle(facts,qkind,target);require((answer is not None)==(task in ('direct','bridge')),'Gold answerability')
                row=dict(id=group,group=group,split=part,task=task,style=qs,passageLanguage=p,questionLanguage=q,answer=answer,source='xsus-original-synthetic-v7b',license='CC0-1.0',**render(facts,qkind,target,p,q,ss,qs))
                if part=='train':row.update(labels=[k for k,a,b in facts],questionLabel=qkind)
                rows.append(row)
                if part=='challenge':
                    para.append({**row,'id':group+'-para','split':'paraphrase','style':17-qs,**render(facts,qkind,target,p,q,[17-s for s in ss],17-qs)})
                    if answer:
                        alt=next(b for k,a,b in facts if k==kind and b!=answer);swap={answer:alt,alt:answer};changed=[(k,a,swap.get(b,b)) for k,a,b in facts];require(oracle(changed,qkind,target)==alt,'Pair oracle')
                        cf.append({**row,'id':group+'-cf','split':'counterfactual','answer':alt,**render(changed,qkind,target,p,q,ss,qs)})
        parts[part]=rows
    parts['counterfactual']=cf;parts['paraphrase']=para;validate(parts,old)
    def stat(rows):return dict(records=len(rows),answerable=sum(r['answer'] is not None for r in rows),crossLanguage=sum(r['passageLanguage']!=r['questionLanguage'] for r in rows),sha256=digest(rows))
    return parts,dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8173026,previousAuditSha256=digest(pa),newTemplatesSha256=digest(NEW),splits={k:stat(v) for k,v in parts.items()},notes='Follow-up after first outcome inspected; novel independently generated worlds and style 8–9 withheld. Styles 0–6 fit in fresh worlds, including prior template families but no prior exact rows. Style 7 calibration. Shared-world paired tests not independent. Original synthetic, not independently human-reviewed.')

def validate(parts,prior):
    ns=set().union(*(set(ENTITY.findall(r['passage']+' '+r['question'])) for r in prior));vs=set().union(*(set(VALUE.findall(r['passage'])) for r in prior));ids={r['id'] for r in prior};parents={}
    for part,rows in parts.items():
        require(len(rows)==COUNTS[part],'Wrong followup count')
        counts=collections.Counter((r['task'],r['passageLanguage'],r['questionLanguage']) for r in rows);tasks=('direct','bridge') if part=='counterfactual' else TASKS
        require(set(counts)=={(t,p,q) for t in tasks for p in LANGS for q in LANGS} and len(set(counts.values()))==1,'Unbalanced followup')
        for r in rows:
            n=set(ENTITY.findall(r['passage']+' '+r['question']));v=set(VALUE.findall(r['passage']));require(r['id'] not in ids and r['split']==part and len(r['sentences'])==8 and ' '.join(r['sentences'])==r['passage'] and ('labels' in r)==(part=='train') and ('questionLabel' in r)==(part=='train'),'Invalid followup record');ids.add(r['id'])
            require((r['answer'] is not None)==(r['task'] in ('direct','bridge')) and (r['answer'] is None or VALUE.findall(r['passage']).count(r['answer'])==1),'Invalid gold value')
            if part in ('counterfactual','paraphrase'):
                o=parents[r['group']];require(n==set(ENTITY.findall(o['passage']+' '+o['question'])) and v==set(VALUE.findall(o['passage'])),'Pair leakage')
                require((r['question']==o['question'] and r['answer']!=o['answer']) if part=='counterfactual' else (r['question']!=o['question'] and r['answer']==o['answer']),'Invalid followup pair')
            else:
                require(not ns&n and not vs&v,'Previous or cross-partition entity/value leakage');ns|=n;vs|=v
                require(r['style'] in {'train':range(7),'calibration':(7,),'challenge':(8,9)}[part],'Style leak')
                if part=='challenge':parents[r['group']]=r

if __name__=='__main__':print(json.dumps(build()[1],ensure_ascii=False,indent=2))
