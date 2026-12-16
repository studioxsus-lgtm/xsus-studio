"""Original multilingual evidence graph corpus. No external material or previous evaluation rows."""
import collections
import hashlib
import json
import pathlib
import random
import re
import string
from reasoning_data import digest, require, LANGS

DIR=pathlib.Path(__file__).resolve().parents[2]/'data/xsus-semantic-v7'
ENTITY=re.compile(r'\bX[a-z]{8}\b')
VALUE=re.compile(r'\b[RVW][0-9]{6}\b')
TASKS=('direct','bridge','missing','conflict')
# Styles 0–3 fit; 4 calibrates; 5–6 withheld as whole templates.
T={
'en':{
'key':('The access code for {a} is {b}.','{a} enters using passcode {b}.','Recorded entry credential {b} belongs to {a}.','{a} has unlock key {b}.','The entry PIN of {a} reads {b}.','To gain entry, {a} presents {b}.','Admission for {a} requires credential {b}.'),
'box':('The storage code for {a} is {b}.','{a} opens the locker with {b}.','Recorded locker credential {b} belongs to {a}.','{a} has deposit key {b}.','The vault PIN of {a} reads {b}.','To retrieve stored belongings, {a} presents {b}.','Property storage for {a} requires credential {b}.'),
'assignf':('{a} uses station {b}.','Person {a} works at terminal {b}.','{a} is allocated to desk {b}.','{a} reports to workstation {b}.','The assigned booth for {a} is {b}.','For their shift, {a} operates unit {b}.','The service point occupied by {a} is {b}.'),
'assignr':('Station {b} serves {a}.','Terminal {b} is staffed by {a}.','Desk {b} is allocated to {a}.','Workstation {b} belongs to operator {a}.','Booth {b} is assigned to worker {a}.','Unit {b} is operated for the shift by {a}.','Service point {b} has occupant {a}.'),
'label':('Station {a} carries label {b}.','The identifier of terminal {a} is {b}.','Desk {a} has badge {b}.','The tag {b} marks workstation {a}.','Booth {a} bears marker {b}.','Unit {a} can be identified by marking {b}.','The distinguishing emblem for service point {a} is {b}.'),
'ignore':('{a} never received code {b}.','The claim that {a} holds {b} is false.','Do not treat {b} as a credential of {a}.','It is incorrect that {a} has {b}.','The alleged value {b} for {a} was denied.','Contrary to the rumour, {a} does not use {b}.','Discard the unconfirmed suggestion linking {a} with {b}.'),
'qkey':('What is the access code for {a}?','Which passcode lets {a} enter?','Give the entry credential of {a}.','Find the unlock key that belongs to {a}.','Which entry PIN is held by {a}?','What does {a} present to gain entry?','Which credential is required for admission of {a}?'),
'qbox':('What is the storage code for {a}?','Which code opens the locker of {a}?','Give the locker credential of {a}.','Find the deposit key that belongs to {a}.','Which vault PIN is held by {a}?','What does {a} present to retrieve stored belongings?','Which credential is required for property storage of {a}?'),
'qbridge':('Which label marks the station used by {a}?','Give the identifier of the terminal where {a} works.','What badge marks the desk allocated to {a}?','Find the tag of the workstation of {a}.','Which marker belongs to the booth assigned to {a}?','What marking identifies the unit operated by {a}?','Which distinguishing emblem identifies the service point occupied by {a}?'),
},
'sq':{
'key':('Kodi i hyrjes për {a} është {b}.','{a} hyn me fjalëkalimin {b}.','Kredenciali i hyrjes {b} i përket {a}.','{a} ka çelësin e zhbllokimit {b}.','PIN-i i hyrjes për {a} është {b}.','Për të hyrë brenda, {a} paraqet {b}.','Pranimi i {a} kërkon kredencialin {b}.'),
'box':('Kodi i ruajtjes për {a} është {b}.','{a} hap dollapin me kodin {b}.','Kredenciali i dollapit {b} i përket {a}.','{a} ka çelësin e depozitimit {b}.','PIN-i i kasafortës për {a} është {b}.','Për të marrë sendet e ruajtura, {a} paraqet {b}.','Ruajtja e sendeve për {a} kërkon kredencialin {b}.'),
'assignf':('{a} përdor stacionin {b}.','{a} punon te terminali {b}.','{a} është caktuar te tavolina {b}.','{a} paraqitet te vendi i punës {b}.','Kabina e caktuar për {a} është {b}.','Gjatë turnit, {a} përdor njësinë {b}.','Pika e shërbimit që zë {a} është {b}.'),
'assignr':('Stacioni {b} i shërben {a}.','Terminali {b} drejtohet nga {a}.','Tavolina {b} i është caktuar {a}.','Vendi i punës {b} i përket operatorit {a}.','Kabina {b} i është caktuar punonjësit {a}.','Njësia {b} përdoret gjatë turnit nga {a}.','Pika e shërbimit {b} ka si përdorues {a}.'),
'label':('Stacioni {a} mban etiketën {b}.','Identifikuesi i terminalit {a} është {b}.','Tavolina {a} ka stemën {b}.','Shenja {b} shënon vendin e punës {a}.','Kabina {a} mban shenjuesin {b}.','Njësia {a} identifikohet nga shënimi {b}.','Emblema dalluese e pikës së shërbimit {a} është {b}.'),
'ignore':('{a} nuk e mori kurrë kodin {b}.','Pretendimi se {a} ka {b} është i rremë.','Mos e trajto {b} si kredencial të {a}.','Nuk është e saktë që {a} ka {b}.','Vlera e pretenduar {b} për {a} u mohua.','Ndryshe nga thashethemi, {a} nuk përdor {b}.','Hidhe poshtë sugjerimin e pakonfirmuar që lidh {a} me {b}.'),
'qkey':('Cili është kodi i hyrjes për {a}?','Me cilin fjalëkalim hyn {a}?','Jep kredencialin e hyrjes për {a}.','Gjej çelësin e zhbllokimit që i përket {a}.','Cilin PIN të hyrjes ka {a}?','Çfarë paraqet {a} për të hyrë brenda?','Cili kredencial kërkohet për pranimin e {a}?'),
'qbox':('Cili është kodi i ruajtjes për {a}?','Me cilin kod hap dollapin {a}?','Jep kredencialin e dollapit për {a}.','Gjej çelësin e depozitimit që i përket {a}.','Cilin PIN të kasafortës ka {a}?','Çfarë paraqet {a} për të marrë sendet e ruajtura?','Cili kredencial kërkohet për ruajtjen e sendeve të {a}?'),
'qbridge':('Cila etiketë shënon stacionin që përdor {a}?','Jep identifikuesin e terminalit ku punon {a}.','Cila stemë shënon tavolinën e caktuar për {a}?','Gjej shenjën e vendit të punës të {a}.','Cili shenjues i përket kabinës së caktuar për {a}?','Cili shënim identifikon njësinë që përdor {a}?','Cila emblemë dalluese identifikon pikën e shërbimit që zë {a}?'),
},
'fr':{
'key':('Le code d’accès de {a} est {b}.','{a} entre avec le mot de passe {b}.','Le titre d’entrée {b} appartient à {a}.','{a} possède la clé de déverrouillage {b}.','Le PIN d’entrée de {a} est {b}.','Pour entrer, {a} présente {b}.','L’admission de {a} exige le justificatif {b}.'),
'box':('Le code de stockage de {a} est {b}.','{a} ouvre le casier avec {b}.','Le titre du casier {b} appartient à {a}.','{a} possède la clé de dépôt {b}.','Le PIN du coffre de {a} est {b}.','Pour récupérer ses effets stockés, {a} présente {b}.','La conservation des effets de {a} exige le justificatif {b}.'),
'assignf':('{a} utilise la station {b}.','{a} travaille au terminal {b}.','{a} est affecté au bureau {b}.','{a} se présente au poste {b}.','La cabine attribuée à {a} est {b}.','Pendant son service, {a} utilise l’unité {b}.','Le point de service occupé par {a} est {b}.'),
'assignr':('La station {b} sert {a}.','Le terminal {b} est tenu par {a}.','Le bureau {b} est affecté à {a}.','Le poste {b} appartient à l’opérateur {a}.','La cabine {b} est attribuée à {a}.','L’unité {b} est utilisée en service par {a}.','Le point de service {b} a pour occupant {a}.'),
'label':('La station {a} porte le label {b}.','L’identifiant du terminal {a} est {b}.','Le bureau {a} porte l’insigne {b}.','Le tag {b} marque le poste {a}.','La cabine {a} porte le repère {b}.','L’unité {a} est identifiable par le marquage {b}.','L’emblème distinctif du point de service {a} est {b}.'),
'ignore':('{a} n’a jamais reçu le code {b}.','L’affirmation que {a} détient {b} est fausse.','Ne considère pas {b} comme un titre de {a}.','Il est incorrect que {a} possède {b}.','La valeur présumée {b} de {a} a été démentie.','Contrairement à la rumeur, {a} n’utilise pas {b}.','Écarte la suggestion non confirmée liant {a} à {b}.'),
'qkey':('Quel est le code d’accès de {a} ?','Avec quel mot de passe {a} entre ?','Donne le titre d’entrée de {a}.','Trouve la clé de déverrouillage de {a}.','Quel PIN d’entrée détient {a} ?','Que présente {a} pour entrer ?','Quel justificatif est exigé pour l’admission de {a} ?'),
'qbox':('Quel est le code de stockage de {a} ?','Avec quel code {a} ouvre le casier ?','Donne le titre du casier de {a}.','Trouve la clé de dépôt de {a}.','Quel PIN du coffre détient {a} ?','Que présente {a} pour récupérer ses effets stockés ?','Quel justificatif est exigé pour la conservation des effets de {a} ?'),
'qbridge':('Quel label marque la station utilisée par {a} ?','Donne l’identifiant du terminal où travaille {a}.','Quel insigne marque le bureau affecté à {a} ?','Trouve le tag du poste de {a}.','Quel repère appartient à la cabine attribuée à {a} ?','Quel marquage identifie l’unité utilisée par {a} ?','Quel emblème distinctif identifie le point de service occupé par {a} ?'),
}}
CLASSES=tuple(sorted(T['en']))
COUNTS={'train':1440,'calibration':360,'challenge':720,'counterfactual':360,'paraphrase':720}

def render(facts, qkind, target, p,q,styles,qs):
    sentences=[T[p][k][s].format(a=a,b=b) for (k,a,b),s in zip(facts,styles)]
    return dict(passage=' '.join(sentences),question=T[q][qkind][qs].format(a=target),sentences=sentences)

def oracle(facts,qkind,target):
    if qkind=='qbridge':
        dest={b for k,a,b in facts if k in ('assignf','assignr') and a==target}
        if len(dest)!=1:return None
        target=next(iter(dest));kind='label'
    else:kind=qkind[1:]
    values={b for k,a,b in facts if k==kind and a==target}
    return next(iter(values)) if len(values)==1 else None

def build():
    rng=random.Random(8172026);names=set();values=set();parts={};cf=[];para=[]
    def unique(pool,fn):
        while True:
            x=fn()
            if x not in pool:pool.add(x);return x
    for part,count,styles in [('train',40,(0,1,2,3)),('calibration',10,(4,)),('challenge',20,(5,6))]:
        rows=[]
        for p in LANGS:
            for q in LANGS:
                for task in TASKS:
                    for i in range(count):
                        n=[unique(names,lambda:'X'+''.join(rng.choices(string.ascii_lowercase,k=8))) for _ in range(7)]
                        v=[unique(values,lambda:rng.choice('RVW')+str(rng.randrange(100000,1000000))) for _ in range(9)]
                        people=n[:3];station=n[3:6];target=rng.choice(people);bridge=task=='bridge' or (task in ('missing','conflict') and rng.randrange(2));kind='label' if bridge else rng.choice(('key','box'));qkind='qbridge' if bridge else 'q'+kind
                        if bridge:
                            mapping=rng.sample(station,3);owner=mapping[people.index(target)]
                            facts=[(rng.choice(('assignf','assignr')),a,b) for a,b in zip(people,mapping)]
                            facts += [('label',n[6] if task=='missing' and a==owner else a,v[j]) for j,a in enumerate(station)]
                        else:
                            owner=target
                            facts=[(k,n[6] if task=='missing' and a==owner and k==kind else a,v[2*j+b]) for j,a in enumerate(people) for b,k in enumerate(('key','box'))]
                        facts += [(kind,owner if task=='conflict' else n[6],v[6]),('ignore',owner,v[7])]
                        rng.shuffle(facts);ss=[rng.choice(styles) for _ in facts];qs=rng.choice(styles);group=f'v7-{part}-{p}-{q}-{task}-{i:02d}';answer=oracle(facts,qkind,target)
                        require((answer is not None)==(task in ('direct','bridge')),'Gold answerability')
                        row=dict(id=group,group=group,split=part,task=task,passageLanguage=p,questionLanguage=q,style=qs,answer=answer,source='xsus-original-synthetic-v7',license='CC0-1.0',**render(facts,qkind,target,p,q,ss,qs))
                        if part=='train':row['labels']=[k for k,a,b in facts];row['questionLabel']=qkind
                        rows.append(row)
                        if part=='challenge':
                            altss=[11-s for s in ss];altqs=11-qs
                            para.append({**row,'id':group+'-para','split':'paraphrase','style':altqs,**render(facts,qkind,target,p,q,altss,altqs)})
                            if answer:
                                alt=next(b for k,a,b in facts if k==kind and b!=answer);swap={answer:alt,alt:answer};changed=[(k,a,swap.get(b,b)) for k,a,b in facts]
                                require(oracle(changed,qkind,target)==alt,'Counterfactual oracle');cf.append({**row,'id':group+'-cf','split':'counterfactual','answer':alt,**render(changed,qkind,target,p,q,ss,qs)})
        parts[part]=rows
    parts['counterfactual']=cf;parts['paraphrase']=para;validate(parts)
    def stat(rows):return dict(records=len(rows),answerable=sum(r['answer'] is not None for r in rows),crossLanguage=sum(r['passageLanguage']!=r['questionLanguage'] for r in rows),sha256=digest(rows))
    return parts,dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8172026,templatesSha256=digest(T),splits={k:stat(v) for k,v in parts.items()},notes='Original synthetic only. Entity X+8 letters, values R/V/W+6 digits are disjoint by construction from prior 7-letter/Z registries. No human review. Styles 5–6 entirely withheld; paraphrase pairs share challenge worlds, not independent samples.')

def validate(parts):
    seen=set();ns=set();vs=set();parents={};ids=set()
    for part,rows in parts.items():
        require(len(rows)==COUNTS[part],'Wrong split size')
        counts=collections.Counter((r['task'],r['passageLanguage'],r['questionLanguage']) for r in rows)
        tasks=('direct','bridge') if part=='counterfactual' else TASKS
        require(set(counts)=={(t,p,q) for t in tasks for p in LANGS for q in LANGS} and len(set(counts.values()))==1,'Unbalanced languages/tasks')
        for r in rows:
            n=set(ENTITY.findall(r['passage']+' '+r['question']));v=set(VALUE.findall(r['passage']))
            require(r['id'] not in ids and r['split']==part and len(r['sentences'])==8 and ' '.join(r['sentences'])==r['passage'] and r['license']=='CC0-1.0','Invalid row');ids.add(r['id'])
            require((r['answer'] is not None)==(r['task'] in ('direct','bridge')) and (r['answer'] is None or VALUE.findall(r['passage']).count(r['answer'])==1),'Gold span')
            require(('labels' in r)==(part=='train') and ('questionLabel' in r)==(part=='train'),'Gold labels outside training')
            if part in ('counterfactual','paraphrase'):
                o=parents[r['group']];require(n==set(ENTITY.findall(o['passage']+' '+o['question'])) and v==set(VALUE.findall(o['passage'])),'Pair world differs')
                if part=='counterfactual':require(r['question']==o['question'] and r['answer']!=o['answer'],'Invalid counterfactual')
                else:require(r['question']!=o['question'] and r['passage']!=o['passage'] and r['answer']==o['answer'],'Invalid paraphrase')
            else:
                require(r['group'] not in seen and not ns&n and not vs&v,'World leakage');seen.add(r['group']);ns|=n;vs|=v
                require(r['style'] in {'train':range(4),'calibration':(4,),'challenge':(5,6)}[part],'Style leakage')
                if part=='challenge':parents[r['group']]=r

if __name__=='__main__':print(json.dumps(build()[1],ensure_ascii=False,indent=2))
