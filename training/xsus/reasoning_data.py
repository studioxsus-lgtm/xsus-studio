"""Deterministic, original synthetic multilingual grounded-reasoning benchmark.

The inference model receives only rendered text and a question.  The structured
world and answers are used to generate/verify training and evaluation labels.
"""
import collections
import hashlib
import json
import pathlib
import random
import re
import string
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[2]
DIR = ROOT / 'data/xsus-reasoning-v4'
LANGS = ('sq', 'en', 'fr')
TASKS = ('direct', 'bridge', 'missing')
# Original templates; style 2 is excluded from all training examples.
TEMPLATES = {
    'en': {
        'key': ('{a} has access code {b}.', 'The access code for {a} is {b}.', 'For {a}, the recorded access code is {b}.'),
        'box': ('{a} has storage code {b}.', 'The storage code for {a} is {b}.', 'For {a}, the listed storage code is {b}.'),
        'assign': ('{a} uses station {b}.', 'The station assigned to {a} is {b}.', 'The register assigns {a} to station {b}.'),
        'label': ('Station {a} has label {b}.', 'The label of station {a} is {b}.', 'For station {a}, the recorded label is {b}.'),
        'qkey': ('What is the access code for {a}?', 'Which access code belongs to {a}?', 'Give the recorded access code of {a}.'),
        'qbox': ('What is the storage code for {a}?', 'Which storage code belongs to {a}?', 'Give the listed storage code of {a}.'),
        'qbridge': ('What is the label of the station used by {a}?', 'Which label belongs to the station assigned to {a}?', 'Give the recorded station label for {a}.'),
    },
    'sq': {
        'key': ('{a} ka kodin e hyrjes {b}.', 'Kodi i hyrjes për {a} është {b}.', 'Për {a}, kodi i regjistruar i hyrjes është {b}.'),
        'box': ('{a} ka kodin e ruajtjes {b}.', 'Kodi i ruajtjes për {a} është {b}.', 'Për {a}, kodi i shënuar i ruajtjes është {b}.'),
        'assign': ('{a} përdor stacionin {b}.', 'Stacioni i caktuar për {a} është {b}.', 'Regjistri cakton {a} te stacioni {b}.'),
        'label': ('Stacioni {a} ka etiketën {b}.', 'Etiketa e stacionit {a} është {b}.', 'Për stacionin {a}, etiketa e regjistruar është {b}.'),
        'qkey': ('Cili është kodi i hyrjes për {a}?', 'Cili kod hyrjeje i përket {a}?', 'Jep kodin e regjistruar të hyrjes për {a}.'),
        'qbox': ('Cili është kodi i ruajtjes për {a}?', 'Cili kod ruajtjeje i përket {a}?', 'Jep kodin e shënuar të ruajtjes për {a}.'),
        'qbridge': ('Cila është etiketa e stacionit që përdor {a}?', 'Cila etiketë i përket stacionit të caktuar për {a}?', 'Jep etiketën e regjistruar të stacionit për {a}.'),
    },
    'fr': {
        'key': ('{a} a le code d’accès {b}.', 'Le code d’accès pour {a} est {b}.', 'Pour {a}, le code d’accès enregistré est {b}.'),
        'box': ('{a} a le code de stockage {b}.', 'Le code de stockage pour {a} est {b}.', 'Pour {a}, le code de stockage indiqué est {b}.'),
        'assign': ('{a} utilise la station {b}.', 'La station attribuée à {a} est {b}.', 'Le registre affecte {a} à la station {b}.'),
        'label': ('La station {a} porte le label {b}.', 'Le label de la station {a} est {b}.', 'Pour la station {a}, le label enregistré est {b}.'),
        'qkey': ('Quel est le code d’accès pour {a} ?', 'Quel code d’accès appartient à {a} ?', 'Donne le code d’accès enregistré pour {a}.'),
        'qbox': ('Quel est le code de stockage pour {a} ?', 'Quel code de stockage appartient à {a} ?', 'Donne le code de stockage indiqué pour {a}.'),
        'qbridge': ('Quel est le label de la station utilisée par {a} ?', 'Quel label appartient à la station attribuée à {a} ?', 'Donne le label de station enregistré pour {a}.'),
    },
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(obj):
    return hashlib.sha256(json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def words(text):
    return list(re.finditer(r"[^\W_]+(?:['’][^\W_]+)*|[^\w\s]", text, re.UNICODE))


TEMPLATE_WORDS = {m[0].casefold() for t in TEMPLATES.values() for styles in t.values() for text in styles for m in words(text.format(a='',b=''))}

def sample_world(rng, used_names, used_codes):
    def name():
        while True:
            value = ''.join(rng.choices(string.ascii_lowercase, k=7)).capitalize()
            if value not in used_names and value.casefold() not in TEMPLATE_WORDS:
                used_names.add(value); return value
    def code():
        while True:
            value = 'Z' + str(rng.randrange(100000, 999999))
            if value not in used_codes:
                used_codes.add(value); return value
    return [name() for _ in range(7)], [code() for _ in range(6)]


def render(group, split, task, plang, qlang, style, names, codes, rng):
    people, stations = names[:3], names[3:6]
    target = rng.randrange(3)
    family = 'bridge' if task == 'bridge' or (task == 'missing' and rng.randrange(2)) else 'direct'
    kind = rng.choice(('key', 'box')) if family == 'direct' else 'label'
    facts = []
    if family == 'direct':
        for i, p in enumerate(people):
            for j, k in enumerate(('key', 'box')):
                a = names[6] if task == 'missing' and i == target and k == kind else p
                facts.append((k, a, codes[i*2+j]))
        qkind = 'q' + kind
        answer = None if task == 'missing' else codes[target*2+('key','box').index(kind)]
    else:
        mapping = rng.sample(stations, len(stations)); dest = mapping[target]
        for i, p in enumerate(people):
            facts.append(('assign', p, mapping[i]))
        for i, s in enumerate(stations):
            a = names[6] if task == 'missing' and s == dest else s
            facts.append(('label', a, codes[i]))
        qkind = 'qbridge'
        answer = None if task == 'missing' else codes[stations.index(dest)]
    rng.shuffle(facts)
    # Sentence-specific style variation in training; held-out style 2 is never trained.
    sentences = [TEMPLATES[plang][k][style if style == 2 else rng.randrange(2)].format(a=a,b=b) for k,a,b in facts]
    question = TEMPLATES[qlang][qkind][style].format(a=people[target])
    row = dict(id=group,group=group,split=split,task=task,family=family,passageLanguage=plang,questionLanguage=qlang,style=style,passage=' '.join(sentences),question=question,answer=answer,sentences=sentences,source='xsus-original-synthetic-v4',license='CC0-1.0',provenance='original-synthetic')
    # Counterfactual: swap the target code with a different code of the same kind.
    # World/order/question are unchanged, answer location text is new.
    cf = None
    if answer is not None:
        alt = next(b for k,a,b in facts if k == kind and b != answer)
        replace = {answer:alt, alt:answer}
        alt_sentences = [re.sub(r'\bZ\d{6}\b',lambda m:replace.get(m[0],m[0]),s) for s in sentences]
        cf = {**row,'id':group+'-cf','split':'counterfactual','answer':alt,'sentences':alt_sentences,'passage':' '.join(alt_sentences)}
    return row, cf


def validate(rows):
    groups={}; ids=set(); questions=set(); values={}; names={}; n=collections.Counter(); originals={}
    known_words=TEMPLATE_WORDS
    for r in rows:
        require(r['id'] not in ids and r['split'] in ('train','eval','counterfactual'),'Invalid row identity'); ids.add(r['id'])
        require(r['questionLanguage'] in LANGS and r['passageLanguage'] in LANGS and r['task'] in TASKS and r['license']=='CC0-1.0' and r['provenance']=='original-synthetic','Invalid metadata')
        require(len(r['sentences'])==6 and ' '.join(r['sentences'])==r['passage'],'Invalid passage')
        require(r['passage']==unicodedata.normalize('NFC',r['passage']) and r['question']==unicodedata.normalize('NFC',r['question']),'Noncanonical Unicode')
        if r['split']=='counterfactual':
            q=originals.get(r['group']); require(q and q['split']=='eval' and r['question']==q['question'] and q['answer'] and r['answer'] and q['answer']!=r['answer'] and set(re.findall(r'\bZ\d{6}\b',q['passage']))==set(re.findall(r'\bZ\d{6}\b',r['passage'])),'Invalid counterfactual pair')
        else:
            require(r['group'] not in groups and r['question'] not in questions,'Duplicate question or group'); groups[r['group']]=r['split']; questions.add(r['question']); originals[r['group']]=r
            require(r['split']!='train' or r['style'] in (0,1),'Held-out template in training')
        if r['answer'] is not None: require(r['task']!='missing' and len(re.findall(r'(?<!\w)'+re.escape(r['answer'])+r'(?!\w)',r['passage']))==1,'Answer must occur exactly once')
        else: require(r['task']=='missing','Unexpected missing answer')
        for value in re.findall(r'\bZ\d{6}\b',r['passage']):
            require(values.get(value,r['group'])==r['group'],'Answer/code leaks between worlds'); values[value]=r['group']
        for name in re.findall(r'\b[A-Z][a-z]{6}\b',r['passage']+' '+r['question']):
            if name.casefold() in known_words: continue
            require(names.get(name,r['group'])==r['group'],'Entity leaks between worlds'); names[name]=r['group']
        n[(r['split'],r['task'],r['passageLanguage'],r['questionLanguage'])]+=1
    require(len(groups)==1242 and len(ids)==1422 and len(questions)==1242,'Unexpected benchmark size')
    for p in LANGS:
        for q in LANGS:
            for t in TASKS:
                require(n[('train',t,p,q)]==36 and n[('eval',t,p,q)]==10 and n[('counterfactual',t,p,q)]==(0 if t=='missing' else 10),'Unbalanced benchmark')


def build():
    rng=random.Random(8142026); used_names=set(); used_codes=set(); rows=[]; counter=[]
    for split,count in (('train',36),('eval',10)):
        for plang in LANGS:
            for qlang in LANGS:
                for task in TASKS:
                    for i in range(count):
                        group=f'v4-{split}-{plang}-{qlang}-{task}-{i:02d}'; style=i%2 if split=='train' else (2 if i%2 else (i//2)%2)
                        names,codes=sample_world(rng,used_names,used_codes)
                        row,cf=render(group,split,task,plang,qlang,style,names,codes,rng); rows.append(row)
                        if split=='eval' and cf: counter.append(cf)
    rows+=counter; validate(rows)
    parts={k:[r for r in rows if r['split']==k] for k in ('train','eval','counterfactual')}
    audit=dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8142026,templatesSha256=digest(TEMPLATES),total=len(rows),splits={k:dict(records=len(v),words=sum(len(words(r['passage']+' '+r['question'])) for r in v),sha256=digest(v),crossLanguage=sum(r['questionLanguage']!=r['passageLanguage'] for r in v),answerable=sum(r['answer'] is not None for r in v),unseenTemplate=sum(r['style']==2 for r in v)) for k,v in parts.items()},notes='Original fictional generated worlds. Entity/code generation is unique across worlds; counterfactuals share only their held-out parent. Fixed template family, single-token answers, no independent human review or general factual-knowledge claim.')
    return parts,audit


if __name__=='__main__':
    _,a=build(); print(json.dumps(a,ensure_ascii=False,indent=2))
