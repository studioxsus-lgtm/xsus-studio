"""Bounded multilingual text adapter for VIII.43 app clarification."""
import re
import unicodedata
from collections import defaultdict
from formalization_model import digest, require
from probabilistic_model import exact
from clarification_model import CATALOG, LANGS, FLAGS, compile_brief, render
import clarification_model as planner

ALIASES = {
    'Platform': {'Android':'android', 'IOS':'ios|iphone|ipad',
                 'Web':'web|ueb|website|browser|navigateur|shfletues'},
    'Storage': {'Cloud':'cloud|ne re|dans le nuage',
                'Local':'local|locally|localement|lokal|lokale|lokalisht|ne pajisje|ne telefon|on the device|on my device|sur mon appareil|sur l appareil'},
    'Access': {'Personal':'vetem une|vetem per mua|vetem ti|just me|only me|only you|personal use|moi seul|moi seule|vous seul|usage personnel',
               'Team':'ekip|ekipi|ekipin|ekipit|team|equipe',
               'Public':'publik|publike|publiku|publikun|public|publique|everyone|te gjithe|tout le monde'},
    'Language': {'SQ':'shqip|shqipe|albanian|albanais|albanaise',
                 'EN':'anglisht|angleze|english|anglais|anglaise',
                 'FR':'frengjisht|frenge|french|francais|francaise'}
}
LOOKUP={term:(field,key) for field,items in ALIASES.items()
        for key,terms in items.items() for term in terms.split('|')}
MATCH=re.compile(r'(?<!\w)(?:'+'|'.join(map(re.escape,sorted(LOOKUP,key=len,reverse=True)))+r')(?!\w)')
NEG=re.compile(r"\b(?:jo|mos|nuk|pa|not|no|without|avoid|instead of|ne vend te|au lieu de|don t|do not|pas|sans|eviter|ni)\b")
CORRECT=re.compile(r"\b(?:korrigjim|ndryshoje|ne fakt|me mire|actually|instead|correction|switch to|rather|en fait|plutot|finalement)\b")
UNCERTAIN=re.compile(r"\b(?:maybe|perhaps|not sure|ndoshta|nuk jam i sigurt|peut etre|pas sur)\b")
ORDINAL={'first':0,'the first':0,'e para':0,'i pari':0,'le premier':0,'la premiere':0,
         'second':1,'the second':1,'e dyta':1,'i dyti':1,'le deuxieme':1,'la deuxieme':1,
         'third':2,'e treta':2,'la troisieme':2}
APP=re.compile(r'\b(?:app|application|appli|aplikacion|aplikacionin|aplikacioni)\b')


def normalize(text):
    require(type(text) is str and 0<len(text)<=1500,'turn length')
    require(all(unicodedata.category(c)[0]!='C' or c in '\n\t' for c in text),'control')
    s=''.join(c for c in unicodedata.normalize('NFD',text.casefold()) if not unicodedata.combining(c))
    s=re.sub(r"['’\-]",' ',s)
    s=' '.join(s.split())
    require(s,'empty turn')
    return s


def extract(text,previous=None):
    s=normalize(text)
    ordinal=s.strip('.! ')
    if ordinal in ORDINAL:
        require(previous and previous['decision']=='ask','ordinal without question')
        options=list(previous['options'])
        n=ORDINAL[ordinal]
        require(n<len(options),'ordinal bounds')
        return [(previous['selected'],options[n],'positive')]
    found=[]
    last=0
    for hit in MATCH.finditer(s):
        field,value=LOOKUP[hit.group()]
        prefix=re.split(r'[.,!?;]|\b(?:but|por|mais)\b',s[last:hit.start()])[-1]
        if found and found[-1][2]=='negative' and re.search(r'\b(or|ou|ose|apo)\b',prefix):
            kind='uncertain'
        elif UNCERTAIN.search(prefix):
            kind='uncertain'
        elif NEG.search(prefix):
            kind='negative'
        elif CORRECT.search(prefix) or (last==0 and CORRECT.search(s[:hit.start()])):
            kind='correction'
        else:
            kind='positive'
        found.append((field,value,kind))
        last=hit.end()
    require(found or (previous is None and APP.search(s)),'unrecognized turn')
    return found


def update(facts,excluded,ambiguous,mentions,previous):
    groups=defaultdict(list)
    for f,v,k in mentions:
        groups[f].append((v,k))
    for f,items in groups.items():
        replacements=[v for v,k in items if k=='correction']
        positives={v for v,k in items if k in ('positive','correction')}
        negatives={v for v,k in items if k=='negative'}
        pending=previous and previous['decision']=='ask' and previous['selected']==f
        if replacements:
            require(len(replacements)==1,'multiple corrections')
            positives={replacements[0]}
        if positives&negatives or len(positives)>1 or any(k=='uncertain' for _,k in items):
            facts.pop(f,None)
            ambiguous.add(f)
            continue
        if facts.get(f) in negatives:
            facts.pop(f)
        excluded[f].update(negatives)
        if positives:
            value=next(iter(positives))
            if not (replacements or pending) and (facts.get(f,value)!=value or value in excluded[f]):
                facts.pop(f,None)
                ambiguous.add(f)
                continue
            facts[f]=value
            excluded[f].discard(value)
            ambiguous.discard(f)


def run(brief,turns,language):
    require(language in LANGS and type(turns) is list and 1<=len(turns)<=8,'dialogue')
    require(compile_brief(brief) is not None,'inconsistent brief')
    facts=dict(brief['known'])
    excluded=defaultdict(set)
    ambiguous=set()
    budget,steps=brief['budget'],brief['horizon']
    previous=None
    trace=[]
    for text in turns:
        mentions=extract(text,previous)
        require(all(f in brief['costs'] for f,_,_ in mentions),'unsupported field')
        if previous and previous['decision']=='ask':
            budget-=brief['costs'][previous['selected']]
            steps-=1
        update(facts,excluded,ambiguous,mentions,previous)
        profiles={s:p for s,p in brief['profiles'].items()
                  if all(p[f] not in blocked for f,blocked in excluded.items())}
        active=[p for p in profiles.values() if all(p[f]==v for f,v in facts.items())]
        require(active,'incompatible evidence')
        pay={d:{s:v[s] for s in profiles} for d,v in brief['payoffs'].items()}
        current=dict(brief,profiles=profiles,payoffs=pay,known=dict(facts),budget=budget,horizon=steps)
        plan=planner.reason(current,language)
        require(plan['decision'] in ('ask','stop'),'unverified plan')
        # An explicit unresolved choice must not become an implicit assumption.
        if ambiguous:
            f=sorted(ambiguous)[0]
            options=sorted({p[f] for p in active})
            require(len(options)>1 and steps and budget>=brief['costs'][f],'unresolved conflict')
            prefix=('Më duhet një sqarim. ','Please clarify. ','Une précision, s’il vous plaît. ')[LANGS.index(language)]
            previous=dict(decision='ask',selected=f,question=prefix+render(f,options,language),
                          options={k:CATALOG[f][1][k][LANGS.index(language)] for k in options},
                          reason='resolve-ambiguity')
        else:
            previous={k:plan[k] for k in ('decision','selected','question','options','reason')}
        trace.append(dict(mentions=[list(x) for x in mentions],facts=dict(facts),
                          excluded={f:sorted(v) for f,v in excluded.items() if v},
                          ambiguous=sorted(ambiguous),choice=previous,policyDigest=digest(plan)))
    return dict(FLAGS,**previous,known=facts,excluded=trace[-1]['excluded'],
                unresolved=sorted(ambiguous),implied=plan['implied'],gaps=plan['gaps'],
                remainingSteps=steps,remainingBudget=budget,language=language,
                certificate=dict(binding=digest([brief,turns,language]),trace=trace))


def reason(brief,turns,language='sq'):
    try:
        return run(brief,turns,language)
    except planner.info.ERRORS:
        return dict(FLAGS,decision='abstain',reason='invalid-unsupported-or-inconsistent-dialogue')


def verify(brief,turns,language,result):
    try:
        return exact(result,run(brief,turns,language))
    except planner.info.ERRORS:
        return False
