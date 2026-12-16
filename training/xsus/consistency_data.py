"""Fresh-world paired paraphrase, evidence-order and contrast benchmark."""
import collections
import json
import pathlib
import random
import string
from semantic_data import T,ENTITY,VALUE,TASKS,LANGS,build as first,oracle,digest,require
from semantic_followup_data import NEW,build as second

DIR=pathlib.Path(__file__).resolve().parents[2]/'data/xsus-consistency-v8'
# Style 10 calibration, 11 and 12 held out; all syntax newly authored.
STYLES={
'en':{
'key':('The entry credential recorded for {a} is {b}.','Entry for {a} has the following credential: {b}.','The passcode {b} lets {a} gain admission.'),
'box':('The storage credential recorded for {a} is {b}.','Locker assigned to {a} has the following code: {b}.','The code {b} lets {a} retrieve stored belongings.'),
'assignf':('{a} is the operator of terminal {b}.','Operator {a} works at station {b}.','During the shift, {a} is the worker allocated to terminal {b}.'),
'assignr':('Terminal {b} has operator {a}.','Station {b} has worker {a}.','During the shift, terminal {b} is staffed by worker {a}.'),
'label':('Terminal {a} is identified by marker {b}.','Station {a} can be recognized by label {b}.','The mark {b} is the identifier on terminal {a}.'),
'ignore':('It is false that {a} received {b}.','Do not retain the denied credential {b} for {a}.','The claim assigning {b} to {a} was incorrect.'),
'qkey':('Identify the entry credential recorded for {a}.','Which credential is required for entry of {a}?','Which passcode lets {a} gain admission?'),
'qbox':('Identify the storage credential recorded for {a}.','Which code opens the locker assigned to {a}?','Which code lets {a} retrieve stored belongings?'),
'qbridge':('Identify the marker of the terminal operated by {a}.','Which label identifies the station where {a} works?','Which identifier is on the terminal allocated to worker {a}?'),
},
'sq':{
'key':('Kredenciali i hyrjes i regjistruar për {a} është {b}.','Hyrja për {a} ka këtë kredencial: {b}.','Fjalëkalimi {b} i mundëson {a} pranimin.'),
'box':('Kredenciali i ruajtjes i regjistruar për {a} është {b}.','Dollapi i caktuar për {a} ka këtë kod: {b}.','Kodi {b} i mundëson {a} marrjen e sendeve të ruajtura.'),
'assignf':('{a} është operatori i terminalit {b}.','Operatori {a} punon te stacioni {b}.','Gjatë turnit, {a} është punonjësi i caktuar te terminali {b}.'),
'assignr':('Terminali {b} ka operator {a}.','Stacioni {b} ka punonjës {a}.','Gjatë turnit, terminali {b} drejtohet nga punonjësi {a}.'),
'label':('Terminali {a} identifikohet nga shenjuesi {b}.','Stacioni {a} njihet nga etiketa {b}.','Shenja {b} është identifikuesi në terminalin {a}.'),
'ignore':('Është e rreme që {a} mori {b}.','Mos ruaj kredencialin e mohuar {b} për {a}.','Pretendimi që cakton {b} për {a} ishte i pasaktë.'),
'qkey':('Identifiko kredencialin e hyrjes të regjistruar për {a}.','Cili kredencial kërkohet për hyrjen e {a}?','Cili fjalëkalim i mundëson {a} pranimin?'),
'qbox':('Identifiko kredencialin e ruajtjes të regjistruar për {a}.','Cili kod hap dollapin e caktuar për {a}?','Cili kod i mundëson {a} marrjen e sendeve të ruajtura?'),
'qbridge':('Identifiko shenjuesin e terminalit që drejton {a}.','Cila etiketë identifikon stacionin ku punon {a}?','Cili identifikues është në terminalin e caktuar për punonjësin {a}?'),
},
'fr':{
'key':('Le justificatif d’entrée enregistré pour {a} est {b}.','L’entrée de {a} exige ce justificatif : {b}.','Le mot de passe {b} permet l’admission de {a}.'),
'box':('Le justificatif de stockage enregistré pour {a} est {b}.','Le casier attribué à {a} porte ce code : {b}.','Le code {b} permet à {a} de récupérer les effets stockés.'),
'assignf':('{a} est l’opérateur du terminal {b}.','L’opérateur {a} travaille à la station {b}.','Pendant le service, {a} est l’employé affecté au terminal {b}.'),
'assignr':('Le terminal {b} a pour opérateur {a}.','La station {b} a pour employé {a}.','Pendant le service, le terminal {b} est tenu par l’employé {a}.'),
'label':('Le terminal {a} est identifié par le repère {b}.','La station {a} se reconnaît au label {b}.','La marque {b} est l’identifiant du terminal {a}.'),
'ignore':('Il est faux que {a} ait reçu {b}.','Ne retiens pas le justificatif démenti {b} de {a}.','L’affirmation attribuant {b} à {a} était incorrecte.'),
'qkey':('Identifie le justificatif d’entrée enregistré pour {a}.','Quel justificatif est requis pour l’entrée de {a} ?','Quel mot de passe permet l’admission de {a} ?'),
'qbox':('Identifie le justificatif de stockage enregistré pour {a}.','Quel code ouvre le casier attribué à {a} ?','Quel code permet à {a} de récupérer les effets stockés ?'),
'qbridge':('Identifie le repère du terminal exploité par {a}.','Quel label identifie la station où travaille {a} ?','Quel identifiant figure sur le terminal attribué à l’employé {a} ?'),
}}
COUNTS={'train':2160,'calibration':720,'challenge':720,'paraphrase':720,'counterfactual':360,'reordered':720,'crossQuestion':720}

def template(l,k,s):
    return T[l][k][s] if s<7 else NEW[l][k][s-7] if s<10 else STYLES[l][k][s-10]

def render(facts,order,qkind,target,p,q,ss,qs):
    sentences=[template(p,facts[j][0],ss[j]).format(a=facts[j][1],b=facts[j][2]) for j in order]
    return dict(passage=' '.join(sentences),question=template(q,qkind,qs).format(a=target),sentences=sentences)

def build():
    a,aa=first();b,ba=second();prior=sum(a.values(),[])+sum(b.values(),[]);ns=set().union(*(set(ENTITY.findall(r['passage']+' '+r['question'])) for r in prior));vs=set().union(*(set(VALUE.findall(r['passage'])) for r in prior));rng=random.Random(8182026);parts={};para=[];cf=[];reorder=[];cross=[]
    def unique(pool,fn):
        while True:
            x=fn()
            if x not in pool:pool.add(x);return x
    for part,count,styles in [('train',30,tuple(range(10))),('calibration',10,(10,)),('challenge',20,(11,12))]:
      rows=[]
      for p in LANGS:
       for q in LANGS:
        for task in TASKS:
         for i in range(count):
            n=[unique(ns,lambda:'X'+''.join(rng.choices(string.ascii_lowercase,k=8))) for _ in range(8)]
            v=[unique(vs,lambda:rng.choice('RVW')+str(rng.randrange(100000,1000000))) for _ in range(9)]
            people=n[:3];station=n[3:6];target=rng.choice(people);bridge=task=='bridge' or (task in ('missing','conflict') and i%2==0);kind='label' if bridge else rng.choice(('key','box'));qkind='qbridge' if bridge else 'q'+kind
            link_issue=bridge and task in ('missing','conflict') and (i//2)%2==0
            if bridge:
                mapping=rng.sample(station,3);owner=mapping[people.index(target)]
                facts=[(rng.choice(('assignf','assignr')),n[6] if task=='missing' and link_issue and a==target else a,z) for a,z in zip(people,mapping)]
                facts += [('label',n[6] if task=='missing' and not link_issue and a==owner else a,v[j]) for j,a in enumerate(station)]
                if task=='conflict' and link_issue:
                    facts.append((rng.choice(('assignf','assignr')),target,next(z for z in station if z!=owner)))
                    facts.append(('label',n[7],v[6]))
                else:facts.append(('label',owner if task=='conflict' else n[7],v[6]))
            else:
                owner=target
                facts=[(k,n[6] if task=='missing' and a==owner and k==kind else a,v[2*j+b]) for j,a in enumerate(people) for b,k in enumerate(('key','box'))]
                facts.append((kind,owner if task=='conflict' else n[7],v[6]))
            facts += [('ignore',owner,v[7]),('ignore',n[7],v[8])]
            answer=oracle(facts,qkind,target);require((answer is not None)==(task in ('direct','bridge')),'Gold oracle check')
            order=list(range(len(facts)));rng.shuffle(order);order2=order[:];rng.shuffle(order2)
            if order2==order:order2.reverse()
            ss=[rng.choice(styles) for _ in facts];qs=rng.choice(styles)
            if part=='train':ss2=[rng.choice(tuple(a for a in styles if a!=s)) for s in ss];qs2=rng.choice(tuple(a for a in styles if a!=qs))
            elif part=='calibration':ss2=[rng.choice((7,8,9)) for _ in ss];qs2=rng.choice((7,8,9))
            else:ss2=[23-s for s in ss];qs2=23-qs
            g=f'v8-{part}-{p}-{q}-{task}-{i:02d}'
            base=dict(group=g,task=task,subtask=('link-'+task if link_issue else 'value-'+task),passageLanguage=p,questionLanguage=q,answer=answer,source='xsus-original-synthetic-v8',license='CC0-1.0')
            def row(ident,split,idx,styleset,qstyle,lang=q,fs=facts,ans=answer):
                r={**base,'id':ident,'split':split,'style':qstyle,'questionLanguage':lang,'answer':ans,**render(fs,idx,qkind,target,p,lang,styleset,qstyle)}
                if split=='train':r.update(labels=[facts[j][0] for j in idx],factIds=idx,questionLabel=qkind)
                return r
            r=row(g,part,order,ss,qs);rows.append(r)
            if part in ('train','calibration'):rows.append(row(g+'-pair',part,order2,ss2,qs2))
            else:
                para.append(row(g+'-para','paraphrase',order2,ss2,qs2))
                reorder.append(row(g+'-order','reordered',order2,ss,qs))
                nq=LANGS[(LANGS.index(q)+1)%len(LANGS)];cross.append(row(g+'-cross','crossQuestion',order2,ss2,qs2,nq))
                if answer:
                    alt=next(z for k,a,z in facts if k==kind and z!=answer);swap={answer:alt,alt:answer};changed=[(k,a,swap.get(z,z)) for k,a,z in facts];require(oracle(changed,qkind,target)==alt,'Counterfactual oracle');cf.append(row(g+'-cf','counterfactual',order,ss,qs,fs=changed,ans=alt))
      parts[part]=rows
    parts.update(paraphrase=para,counterfactual=cf,reordered=reorder,crossQuestion=cross);validate(parts,prior)
    def stat(r):return dict(records=len(r),worlds=len({x['group'] for x in r}),answerable=sum(x['answer'] is not None for x in r),crossLanguage=sum(x['passageLanguage']!=x['questionLanguage'] for x in r),sha256=digest(r))
    return parts,dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8182026,priorAudits=[digest(aa),digest(ba)],templatesSha256=digest(STYLES),splits={k:stat(v) for k,v in parts.items()},notes='Original synthetic only, prior world tokens excluded. Fresh worlds; train styles 0–9 in paired views, calibration style 10 paired with seen styles 7–9 in fresh worlds, challenge 11–12 withheld. New ambiguity at assignment link and label/value. Paired stress sets are not independent samples. No human review.')

def validate(parts,prior):
    ns=set().union(*(set(ENTITY.findall(r['passage']+' '+r['question'])) for r in prior));vs=set().union(*(set(VALUE.findall(r['passage'])) for r in prior));ids={r['id'] for r in prior};parents={}
    for part,rows in parts.items():
        require(len(rows)==COUNTS[part],'Wrong partition count')
        counts=collections.Counter((r['task'],r['passageLanguage'],r['questionLanguage']) for r in rows);tasks=('direct','bridge') if part=='counterfactual' else TASKS
        require(set(counts)=={(t,p,q) for t in tasks for p in LANGS for q in LANGS} and len(set(counts.values()))==1,'Incorrect group balance')
        for r in rows:
            n=set(ENTITY.findall(r['passage']+' '+r['question']));v=set(VALUE.findall(r['passage']));require(r['id'] not in ids and r['split']==part and 9<=len(r['sentences'])<=10 and ' '.join(r['sentences'])==r['passage'] and r['license']=='CC0-1.0','Invalid record');ids.add(r['id'])
            require((r['answer'] is not None)==(r['task'] in ('direct','bridge')) and (r['answer'] is None or VALUE.findall(r['passage']).count(r['answer'])==1),'Invalid source span')
            require(all((k in r)==(part=='train') for k in ('labels','factIds','questionLabel')),'Training supervision leakage')
            if r['group'] in parents:
                o=parents[r['group']];require(n==set(ENTITY.findall(o['passage']+' '+o['question'])) and v==set(VALUE.findall(o['passage'])),'Pair world mismatch')
                if part=='counterfactual':require(r['answer']!=o['answer'] and r['question']==o['question'],'Counterfactual mismatch')
                else:require(r['answer']==o['answer'] and r['passage']!=o['passage'],'Pair mismatch')
                if part=='paraphrase':require(r['style']!=o['style'] and r['question']!=o['question'],'Paraphrase mismatch')
                if part=='train':require(dict(zip(r['factIds'],r['labels']))==dict(zip(o['factIds'],o['labels'])) and r['questionLabel']==o['questionLabel'],'Pair supervision alignment')
                if part in ('train','calibration'):require(o['split']==part and r['id']==r['group']+'-pair','Cross-partition world leak')
                else:require(o['split']=='challenge','Challenge pair leak')
            else:
                require(part in ('train','calibration','challenge') and not ns&n and not vs&v,'Previous or cross-partition entity/value leakage');ns|=n;vs|=v;parents[r['group']]=r
            if part in ('train','calibration','challenge'):require(r['style'] in {'train':range(10),'calibration':(7,8,9,10),'challenge':(11,12)}[part],'Style leak')
    for s in ('train','calibration'):require(set(collections.Counter(r['group'] for r in parts[s]).values())=={2},'Missing paired worlds')
if __name__=='__main__':print(json.dumps(build()[1],ensure_ascii=False,indent=2))
