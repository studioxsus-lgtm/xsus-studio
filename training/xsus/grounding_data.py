"""Fresh natural-form extractive QA and a separately sourced factual holdout."""
import collections
import csv
import hashlib
import json
import pathlib
import random
import re
import unicodedata
from reasoning_data import digest,require,LANGS
ROOT=pathlib.Path(__file__).resolve().parents[2];DIR=ROOT/'data/xsus-grounding-v9'
WORD=re.compile(r"[^\W_]+(?:[-’'][^\W_]+)*",re.UNICODE)
KINDS=('person','place','date','duration','material','title')
# 0/1 train; 2 calibration; 3/4 challenge constructed with new phrasing.
T={
'en':{
'person':(('The coordinator of {a} is {b}.','For {a}, the organizer is {b}.','The event {a} lists {b} as its coordinator.','{b} took responsibility for organizing {a}.','The arrangements for {a} were led by {b}.'),('Who coordinates {a}?','Who is the organizer of {a}?','Which person is responsible for {a}?','Name the person who organized {a}.','Who led the arrangements for {a}?')),
'place':(('{a} takes place in {b}.','The venue for {a} is {b}.','The location of {a} is given as {b}.','Visitors will find {a} at {b}.','The report locates {a} in {b}.'),('Where does {a} take place?','What is the venue of {a}?','Which location is listed for {a}?','Where can visitors find {a}?','Name the place in which {a} is located.')),
'date':(('{a} begins on {b}.','The opening date for {a} is {b}.','The schedule puts the start of {a} on {b}.','The opening of {a} is planned for {b}.','The report records {b} as the day when {a} starts.'),('When does {a} begin?','What is the opening date of {a}?','Which date is given for the start of {a}?','On what date is the opening of {a} planned?','State the day when {a} starts.')),
'duration':(('{a} lasts {b}.','The duration of {a} is {b}.','The schedule allows {b} for {a}.','Participants spend {b} at {a}.','The time allocated to {a} totals {b}.'),('How long does {a} last?','What is the duration of {a}?','How much time is allowed for {a}?','How long do participants spend at {a}?','State the length of time allocated to {a}.')),
'material':(('The display for {a} is made of {b}.','The material used for {a} is {b}.','The builders selected {b} for {a}.','In constructing the display for {a}, the team used {b}.','The report describes {b} as the substance chosen for {a}.'),('What material is used for {a}?','Which substance is the display for {a} made of?','Which material did the builders select for {a}?','What did the team use to construct the display for {a}?','Name the substance chosen for {a}.')),
'title':(('The main work at {a} is titled {b}.','The title of the work presented at {a} is {b}.','The programme of {a} names its featured work as {b}.','The featured work at {a} carries the title {b}.','The presentation at {a} centres on the piece named {b}.'),('What is the title of the main work at {a}?','Which work is presented at {a}?','Name the featured work listed for {a}.','What title does the featured work at {a} carry?','Which piece is at the centre of {a}?')),
},
'sq':{
'person':(('Koordinatori i {a} është {b}.','Për {a}, organizatori është {b}.','Veprimtaria {a} shënon {b} si koordinator.','{b} mori përgjegjësinë për organizimin e {a}.','Përgatitjet për {a} u drejtuan nga {b}.'),('Kush koordinon {a}?','Kush është organizatori i {a}?','Cili person është përgjegjës për {a}?','Emërto personin që organizoi {a}.','Kush drejtoi përgatitjet për {a}?')),
'place':(('{a} zhvillohet në {b}.','Vendi i zhvillimit të {a} është {b}.','Vendndodhja e {a} shënohet si {b}.','Vizitorët e gjejnë {a} në {b}.','Raporti e vendos {a} në {b}.'),('Ku zhvillohet {a}?','Cili është vendi i zhvillimit të {a}?','Cila vendndodhje shënohet për {a}?','Ku mund ta gjejnë vizitorët {a}?','Emërto vendin ku ndodhet {a}.')),
'date':(('{a} nis më {b}.','Data e hapjes së {a} është {b}.','Kalendari e cakton fillimin e {a} më {b}.','Hapja e {a} është planifikuar për {b}.','Raporti shënon {b} si ditën e nisjes së {a}.'),('Kur nis {a}?','Cila është data e hapjes së {a}?','Cila datë është caktuar për fillimin e {a}?','Në cilën datë planifikohet hapja e {a}?','Jep ditën kur fillon {a}.')),
'duration':(('{a} zgjat {b}.','Kohëzgjatja e {a} është {b}.','Programi lë {b} për {a}.','Pjesëmarrësit kalojnë {b} te {a}.','Koha e ndarë për {a} arrin në {b}.'),('Sa zgjat {a}?','Cila është kohëzgjatja e {a}?','Sa kohë është lënë për {a}?','Sa kohë kalojnë pjesëmarrësit te {a}?','Jep kohën e ndarë për {a}.')),
'material':(('Ekspozita për {a} është ndërtuar nga {b}.','Materiali i përdorur për {a} është {b}.','Ndërtuesit zgjodhën {b} për {a}.','Për ndërtimin e ekspozitës së {a}, ekipi përdori {b}.','Raporti përshkruan {b} si lëndën e zgjedhur për {a}.'),('Cili material përdoret për {a}?','Nga cila lëndë është ndërtuar ekspozita për {a}?','Cilin material zgjodhën ndërtuesit për {a}?','Çfarë përdori ekipi për ndërtimin e ekspozitës së {a}?','Emërto lëndën e zgjedhur për {a}.')),
'title':(('Vepra kryesore te {a} titullohet {b}.','Titulli i veprës së paraqitur te {a} është {b}.','Programi i {a} shënon veprën kryesore si {b}.','Vepra e paraqitur te {a} mban titullin {b}.','Paraqitja te {a} përqendrohet te pjesa me emrin {b}.'),('Cili është titulli i veprës kryesore te {a}?','Cila vepër paraqitet te {a}?','Emërto veprën kryesore të shënuar për {a}.','Çfarë titulli mban vepra te {a}?','Cila pjesë është në qendër të {a}?')),
},
'fr':{
'person':(('Le coordinateur de {a} est {b}.','Pour {a}, la personne organisatrice est {b}.','Le programme de {a} indique {b} comme coordinateur.','{b} a pris en charge l’organisation de {a}.','Les préparatifs de {a} ont été dirigés par {b}.'),('Qui coordonne {a} ?','Qui organise {a} ?','Quelle personne est responsable de {a} ?','Nomme la personne qui a organisé {a}.','Qui a dirigé les préparatifs de {a} ?')),
'place':(('{a} se déroule à {b}.','Le lieu de {a} est {b}.','Le programme situe {a} à {b}.','Les visiteurs trouveront {a} à {b}.','Le rapport localise {a} à {b}.'),('Où se déroule {a} ?','Quel est le lieu de {a} ?','Quelle localisation est indiquée pour {a} ?','Où les visiteurs peuvent-ils trouver {a} ?','Nomme le lieu où se trouve {a}.')),
'date':(('{a} commence le {b}.','La date d’ouverture de {a} est le {b}.','Le calendrier fixe le début de {a} au {b}.','L’ouverture de {a} est prévue pour le {b}.','Le rapport indique le {b} comme jour de début de {a}.'),('Quand commence {a} ?','Quelle est la date d’ouverture de {a} ?','Quelle date est indiquée pour le début de {a} ?','À quelle date est prévue l’ouverture de {a} ?','Indique le jour où commence {a}.')),
'duration':(('{a} dure {b}.','La durée de {a} est de {b}.','Le programme prévoit {b} pour {a}.','Les participants passent {b} à {a}.','Le temps alloué à {a} totalise {b}.'),('Combien de temps dure {a} ?','Quelle est la durée de {a} ?','Combien de temps est prévu pour {a} ?','Combien de temps les participants passent-ils à {a} ?','Indique le temps alloué à {a}.')),
'material':(('La présentation de {a} est fabriquée en {b}.','Le matériau utilisé pour {a} est le {b}.','Les constructeurs ont choisi le {b} pour {a}.','Pour construire la présentation de {a}, l’équipe a utilisé le matériau {b}.','Le rapport décrit le {b} comme matériau choisi pour {a}.'),('Quel matériau est utilisé pour {a} ?','De quelle matière est faite la présentation de {a} ?','Quel matériau les constructeurs ont-ils choisi pour {a} ?','Qu’a utilisé l’équipe pour construire la présentation de {a} ?','Nomme la matière choisie pour {a}.')),
'title':(('L’œuvre principale de {a} s’intitule {b}.','Le titre de l’œuvre présentée à {a} est {b}.','Le programme de {a} nomme son œuvre principale {b}.','L’œuvre présentée à {a} porte le titre {b}.','La présentation de {a} se concentre sur la pièce nommée {b}.'),('Quel est le titre de l’œuvre principale de {a} ?','Quelle œuvre est présentée à {a} ?','Nomme l’œuvre principale indiquée pour {a}.','Quel titre porte l’œuvre présentée à {a} ?','Quelle pièce est au centre de {a} ?')),
}}
MATERIAL={
'en':('oak wood','recycled glass','woven cotton','stainless steel','natural stone','pressed paper','linen fabric','fired clay'),
'sq':('dru lisi','xham të ricikluar','pambuk të endur','çelik inox','gur natyror','letër të presuar','pëlhurë liri','argjilë të pjekur'),
'fr':('bois de chêne','verre recyclé','coton tissé','acier inoxydable','pierre naturelle','papier pressé','tissu en lin','argile cuite')}
MONTH={'en':('January','February','March','April','May','June','July','August','September','October','November','December'),'sq':('janar','shkurt','mars','prill','maj','qershor','korrik','gusht','shtator','tetor','nëntor','dhjetor'),'fr':('janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre')}
INTRO={'en':'The programme brings together several independent events. The following notes describe their arrangements.','sq':'Programi përmbledh disa veprimtari të pavarura. Shënimet në vijim përshkruajnë organizimin e tyre.','fr':'Le programme réunit plusieurs manifestations indépendantes. Les notes suivantes décrivent leur organisation.'}
EXTRA={'en':'Visitors are advised to consult the published programme.','sq':'Vizitorët këshillohen të shohin programin e publikuar.','fr':'Les visiteurs sont invités à consulter le programme publié.'}

def exact_span(text,answer):
    hits=list(re.finditer(r'(?<!\w)'+re.escape(answer)+r'(?!\w)',text,re.I))
    return (hits[0].start(),hits[0].end()) if len(hits)==1 else None
def make_row(ident,group,split,lang,passage,question,answer,kind,task,source):
    span=exact_span(passage,answer) if answer else None
    require(answer is None or span is not None,'Unique literal answer required: '+ident)
    return dict(id=ident,group=group,split=split,language=lang,passage=passage,question=question,answer=passage[slice(*span)] if span else None,start=span[0] if span else None,end=span[1] if span else None,kind=kind,task=task,source=source)
def build():
    rng=random.Random(8192026);names=set();parts={};para=[];counter=[]
    def name():
        while True:
            x=''.join(rng.choice(('al','be','di','el','fa','go','ha','il','jo','ka','le','mi','no','or','pa','ra','se','ta','vi','za')) for _ in range(4)).capitalize()
            if x not in names:names.add(x);return x
    def values(k,l):
        if k=='person':return [name()+' '+name() for _ in range(4)]
        if k=='place':return [name()+' '+name() for _ in range(4)]
        if k=='date':
            return [str(d)+' '+MONTH[l][rng.randrange(12)]+' '+str(rng.randrange(2028,2090)) for d in rng.sample(range(1,29),4)]
        if k=='duration':return [str(n)+' '+('minutes' if l!='sq' else 'minuta') for n in rng.sample(range(12,180),4)]
        if k=='material':return rng.sample(MATERIAL[l],4)
        return [name()+' '+name() for _ in range(4)]
    for split,count,styles in [('train',30,(0,1)),('calibration',8,(2,)),('challenge',12,(3,4))]:
        rows=[]
        for l in LANGS:
          for k in KINDS:
            for i in range(count):
                group=f'v9-{split}-{l}-{k}-{i:02d}';subjects=[name()+' '+name() for _ in range(3)];v=values(k,l);target=rng.randrange(3);s=subjects[target];gold=v[target]
                styleset=[rng.choice(styles) for _ in subjects];qstyle=rng.choice(styles);order=list(range(3));rng.shuffle(order);claims=[T[l][k][0][st].format(a=a,b=b) for st,a,b in zip(styleset,subjects,v)]
                q=T[l][k][1][qstyle].format(a=s);otherkind=next(x for x in KINDS if x!=k);other=T[l][otherkind][0][rng.choice(styles)].format(a=s,b=values(otherkind,l)[0]);base=[claims[j] for j in order];pos=' '.join([INTRO[l]]+base+[other,EXTRA[l]])
                r=make_row(group,group,split,l,pos,q,gold,k,'answerable','original-fictional');rows.append(r)
                # Same subject and same candidate types in neighbouring facts.
                if i%2==0:
                    neg=' '.join([INTRO[l]]+[claims[j] for j in order if j!=target]+[other,EXTRA[l]]);task='missing'
                else:
                    rival=T[l][k][0][styleset[target]].format(a=s,b=v[3]);neg=' '.join([INTRO[l]]+base+[rival,other,EXTRA[l]]);task='conflict'
                rows.append(make_row(group+'-null',group,split,l,neg,q,None,k,task,'original-fictional'))
                if split=='challenge':
                    alt=7-qstyle;ss=[7-st for st in styleset];claims2=[T[l][k][0][st].format(a=a,b=b) for st,a,b in zip(ss,subjects,v)];p2=' '.join([INTRO[l]]+[claims2[j] for j in reversed(order)]+[other,EXTRA[l]])
                    para.append(make_row(group+'-para',group,'paraphrase',l,p2,T[l][k][1][alt].format(a=s),gold,k,'answerable','original-fictional'))
                    altidx=next(j for j in order if j!=target);swap=v[:];swap[target],swap[altidx]=swap[altidx],swap[target];p3=' '.join([INTRO[l]]+[T[l][k][0][styleset[j]].format(a=subjects[j],b=swap[j]) for j in order]+[other,EXTRA[l]])
                    counter.append(make_row(group+'-cf',group,'counterfactual',l,p3,q,swap[target],k,'answerable','original-fictional'))
        parts[split]=rows
    parts.update(paraphrase=para,counterfactual=counter)
    # Reuse only extractive earlier *training* cards; evaluation cards retrospective only.
    old=ROOT/'data/xsus-knowledge-v3/cards.tsv';manifest=json.loads((old.parent/'manifest.json').read_text());require(hashlib.sha256(old.read_bytes()).hexdigest()==manifest['cardsSha256'],'Prior card checksum mismatch')
    prior={'knowledgeTrain':[],'knowledgeRetrospective':[]}
    for line in old.read_text().splitlines():
        if line.startswith('#') or not line:continue
        spl,group,domain,l,p,q,y,probe,alt=line.split('\t');span=exact_span(p,y)
        if not span or len(WORD.findall(y))>5 or not WORD.match(y):continue
        dest='knowledgeTrain' if spl=='train' else 'knowledgeRetrospective';ident=f'v3-{group}-{l}';prior[dest].append(make_row(ident,group,dest,l,p,q if spl=='train' else probe,y,domain,'answerable','prior-original-card'))
    parts.update(prior)
    raw=(DIR/'source-facts.json').read_bytes();src=json.loads(raw);source=[];ids=set()
    for topic in src['topics']:
        require(topic['id'] not in ids and topic['source'].startswith('https://') and set(topic['cards'])==set(LANGS),'Invalid source manifest');ids.add(topic['id'])
        for l,(p,q,qp,y,missing) in topic['cards'].items():
            for kind,question,answer in [('direct',q,y),('paraphrase',qp,y),('missing',missing,None)]:
                source.append(make_row(f'factual-{topic["id"]}-{l}-{kind}',topic['id'],'factual',l,p,question,answer,topic['domain'],kind,topic['source']))
    parts['factual']=source
    validate(parts)
    def stat(r):return dict(records=len(r),answerable=sum(x['answer'] is not None for x in r),groups=len({x['group'] for x in r}),languages=dict(collections.Counter(x['language'] for x in r)),sha256=digest(r))
    return parts,dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8192026,templatesSha256=digest(T),priorCardsSha256=manifest['cardsSha256'],factualManifestSha256=hashlib.sha256(raw).hexdigest(),sourceTopics=len(src['topics']),splits={k:stat(v) for k,v in parts.items()},notes='Natural-form fictional authored passages, not real-world documents. Prior original cards only train if literal extractive answer. New source-checked factual paraphrases/translations held out by source topic, no independent human review. All stress views of same worlds correlated. Prior facts may share concepts, no exact source text in training.')

def validate(parts):
    ids=set();groups={}
    for split,rows in parts.items():
        for r in rows:
            require(r['id'] not in ids and r['split']==split and r['language'] in LANGS and 0<len(r['passage'])<=2000 and 0<len(r['question'])<=500,'Invalid row');ids.add(r['id'])
            if r['answer'] is not None:require(r['passage'][r['start']:r['end']]==r['answer'] and exact_span(r['passage'],r['answer'])==(r['start'],r['end']),'Bad evidence span')
            else:require(r['start'] is None and r['end'] is None,'Null with span')
            if split in ('train','calibration','challenge','knowledgeTrain','knowledgeRetrospective','factual'):
                require(groups.get(r['group'],split)==split,'Group leakage');groups[r['group']]=split
            else:require(groups.get(r['group'])=='challenge','Challenge pair leakage')
    require(len(parts['train'])==1080 and len(parts['calibration'])==288 and len(parts['challenge'])==432 and len(parts['paraphrase'])==216 and len(parts['counterfactual'])==216,'Wrong generated counts')
    require(len(parts['factual'])==117,'Factual count mismatch')
if __name__=='__main__':print(json.dumps(build()[1],ensure_ascii=False,indent=2))
