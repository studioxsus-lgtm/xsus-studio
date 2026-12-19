"""Bounded reference resolution over VIII.45 app feature mentions."""
import re
from formalization_model import digest, require
from probabilistic_model import exact
from intent_model import VERBS, FEATURES, FLAGS, parse_turn, summarize
from dialogue_model import normalize, LANGS

LIMIT=24
LABELS={
    'app':('aplikacioni','app','application'),
    'tasks':('detyrat','tasks','tâches'),
    'orders':('porositë','orders','commandes'),
    'clients':('klientët','clients','clients'),
    'menu':('menuja','menu','menu'),
    'bookings':('rezervimet','bookings','réservations'),
    'payments':('pagesat','payments','paiements'),
    'notifications':('njoftimet','notifications','notifications'),
    'reports':('raportet','reports','rapports'),
    'login':('hyrja','login','connexion'),
    'search':('kërkimi','search','recherche'),
    'inventory':('inventari','inventory','inventaire'),
    'export':('eksporti','export','exportation')
}
REFS={
    'one':'it|that|that one|this one|ate|kete|le|la|cela|celui ci|celle ci',
    'all':'them|all of them|all|ato|ata|te gjitha|te gjithe|les|tous|toutes',
    'both':'both|both of them|te dyja|te dy|les deux|tous les deux|toutes les deux',
    'first':'the first|first|the first one|te paren|te parin|e para|i pari|le premier|la premiere',
    'second':'the second|second|the second one|te dyten|te dytin|e dyta|i dyti|le deuxieme|la deuxieme',
    'last':'the last|last|the last one|te fundit|e fundit|i fundit|le dernier|la derniere',
    'other':'the other|the other one|tjetren|tjetrin|tjetra|tjetri|l autre'
}
ALIASES={word:k for k,terms in REFS.items() for word in terms.split('|')}
OPS={word:k for k,terms in VERBS.items() for word in terms.split('|')}
NOUN={word:k for k,terms in FEATURES.items() for word in terms.split('|')}
NOUN.update({normalize(word):k for k,terms in LABELS.items() for word in terms})
RESET={'start over','reset context','nga fillimi','fillo nga e para','recommence','nouveau sujet'}
SAME=('same for ','do the same for ','edhe per ','e njejta gje per ','pareil pour ','meme chose pour ')
ASK=('Për cilin funksion e ke fjalën','Which feature do you mean','De quelle fonctionnalité parlez-vous')
REPHRASE=('Cilin funksion dhe veprim dëshiron','Which feature and action do you want',
          'Quelle fonctionnalité et quelle action souhaitez-vous')


def command(s):
    """Recognize a whole reference command. Avoid binding substrings."""
    polarity='requested'
    for prefix in ('mos e ','mos i ','mos ','do not ','don t ','ne pas '):
        if s.startswith(prefix):
            polarity='prohibited'
            s=s[len(prefix):]
            break
    if s.startswith('ne ') and s.endswith(' pas'):
        polarity='prohibited'
        s=s[3:-4]
    clitics={'testoje':('test','one'),'testoji':('test','all'),
              'ndryshoje':('edit','one'),'ndryshoji':('edit','all'),
              'hiqe':('remove','one'),'hiqi':('remove','all'),
              'fshije':('remove','one'),'fshiji':('remove','all'),
              'kontrolloje':('test','one'),'kontrolloji':('test','all')}
    head,_,tail=s.partition(' ')
    if head in clitics and (not tail or tail in ALIASES):
        op,default=clitics[head]
        return op,polarity,ALIASES.get(tail,default)
    for verb in sorted(OPS,key=len,reverse=True):
        if s.startswith(verb+' ') and s[len(verb)+1:] in ALIASES:
            return OPS[verb],polarity,ALIASES[s[len(verb)+1:]]
        if s.endswith(' '+verb) and s[:-len(verb)-1] in ('le','la','les'):
            return OPS[verb],polarity,ALIASES[s[:-len(verb)-1]]
    return None


def resolve(ref,group,focus):
    if ref=='one':
        return focus if len(focus)==1 else []
    if ref=='all':
        return group if len(group)>=2 else []
    if ref=='both':
        return group if len(group)==2 else []
    if ref=='other':
        return [v for v in group if v not in focus] if len(group)==2 and len(focus)==1 else []
    if ref in ('first','second','last') and len(group)>=2:
        return [group[{'first':0,'second':1,'last':-1}[ref]]]
    return []


def question(group,lang):
    i=LANGS.index(lang)
    if len(group)<2:
        return REPHRASE[i]+(' ?' if i==2 else '?')
    labels=[LABELS[k][i] for k in group]
    return ASK[i]+', '+', '.join(labels[:-1])+(' apo ',' or ',' ou ')[i]+labels[-1]+(' ?' if i==2 else '?')


def analyze(turns,language):
    require(language in LANGS and type(turns) is list and 1<=len(turns)<=LIMIT,'dialogue')
    group=[]
    focus=[]
    source=None
    prior=None
    pending=None
    log=[]
    for i,text in enumerate(turns):
        s=normalize(text).strip(' .!?')
        require(s,'empty')
        events=[]
        kind='explicit'
        origin=None
        if s in RESET:
            group,focus,source,prior,pending=[],[],None,None,None
            kind='reset'
        elif pending and (s in ALIASES or s in NOUN):
            op,pol,asked=pending
            selected=resolve(ALIASES[s],group,focus) if s in ALIASES else [NOUN[s]]
            if not group and s in NOUN:
                group=selected[:]
                source=i
            require(selected and all(x in group for x in selected),'invalid reference reply')
            events=[(op,x,pol) for x in selected]
            focus=selected
            origin=source if source!=i else None
            kind='clarification'
            pending=None
        elif (cmd:=command(s)):
            require(pending is None,'unresolved reference')
            op,pol,ref=cmd
            selected=resolve(ref,group,focus)
            origin=source
            kind=ref
            if selected:
                events=[(op,x,pol) for x in selected]
                focus=selected
            else:
                pending=(op,pol,i)
        elif (prefix:=next((x for x in SAME if s.startswith(x)),None)):
            require(not pending and prior and s[len(prefix):] in NOUN,'ambiguous action')
            target=NOUN[s[len(prefix):]]
            op,pol,origin=prior
            events=[(op,target,pol)]
            group=focus=[target]
            source=i
            kind='ellipsis'
        else:
            require(not pending or (not group and s not in ALIASES),'answer the pending question')
            _,parsed,missing=parse_turn(text,i)
            positive,negative,issues=summarize(parsed)
            require(parsed and not missing and not issues,'unsupported explicit request')
            require(not any(e['corrected'] for e in parsed),'start a new topic for corrections')
            require(not any(s.startswith(k+' ') for k in ('testoje','testoji','hiqe','hiqi','fshije','fshiji','ndryshoje','ndryshoji')),
                    'unrecognized clitic command')
            # Keep mention order, including repeated targets only once per operation.
            events=list(dict.fromkeys((e['operation'],e['target'],e['polarity']) for e in parsed))
            group=list(dict.fromkeys(x for _,x,p in events if p=='requested'))
            if len(group)>1 and 'app' in group:
                group.remove('app')
            focus=group[:]
            source=i if group else None
            pending=None
        if events:
            actions={(op,pol) for op,_,pol in events}
            prior=(*next(iter(actions)),i) if len(actions)==1 else None
        log.append(dict(turn=i,kind=kind,origin=origin,group=list(group),focus=list(focus),
                        events=[dict(operation=op,target=x,polarity=pol) for op,x,pol in events]))
    current=log[-1]
    return dict(FLAGS,decision='clarify' if pending else ('reset' if current['kind']=='reset' else 'parsed'),
                intents=current['events'],question=question(group,language) if pending else None,
                options=list(group) if pending else [],language=language,
                certificate=dict(binding=digest([turns,language]),trace=log))


def reason(turns,language='sq'):
    try:
        return analyze(turns,language)
    except (TypeError,KeyError,ValueError,IndexError,AttributeError,RecursionError):
        return dict(FLAGS,decision='abstain',reason='unsupported-or-inconsistent-history')


def verify(turns,language,result):
    try:
        if not exact(result,analyze(turns,language)):
            return False
        trace=result['certificate']['trace']
        for i,row in enumerate(trace):
            if row['origin'] is None:
                continue
            j=row['origin']
            require(0<=j<i and all(r['kind']!='reset' for r in trace[j:i]),'source')
            if row['kind']=='ellipsis':
                require(all(any((e['operation'],e['polarity'])==(old['operation'],old['polarity'])
                                for old in trace[j]['events']) for e in row['events']),'operation')
            else:
                require(all(e['target'] in trace[j]['group'] for e in row['events']),'antecedent')
        return True
    except (TypeError,KeyError,ValueError,IndexError,AttributeError,RecursionError):
        return False
