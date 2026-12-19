"""Controlled multi-intent extraction for multilingual app requests."""
import re
from collections import defaultdict
import dialogue_model as dialogue
from formalization_model import require, digest
from probabilistic_model import exact

VERBS = {
    'create':'krijo|nderto|zhvillo|build|create|make|develop|cree|creez|developpe|construis',
    'add':'shto|perfshi|vendos|add|include|enable|ajoute|ajoutez|integre|active',
    'remove':'hiq|fshi|largo|remove|delete|disable|supprime|supprimer|retire|desactive',
    'edit':'ndrysho|modifiko|perditeso|edit|change|update|modify|modifie|changez|mets a jour',
    'test':'testo|kontrollo|verifiko|test|check|verify|teste|verifie',
    'publish':'publiko|lanco|publish|deploy|release|publie|deploie',
}
FEATURES = {
    'tasks':'detyrat|detyra|detyrave|liste detyrash|menaxhim detyrash|tasks|task management|task list|to do list|taches|liste de taches',
    'orders':'porosite|porosi|porosive|orders|order management|commandes|gestion des commandes',
    'clients':'kliente|klientet|klienteve|clients|customers|customer management|clientele',
    'menu':'menu|menune|menuja|meny|menyja|menus|carte du restaurant',
    'bookings':'rezervime|rezervimet|rezervimeve|bookings|reservations|appointments|rendez vous',
    'payments':'pagesa|pagesat|pagesave|payments|checkout|paiements|reglements',
    'notifications':'njoftime|njoftimet|lajmerime|notifications|alerts|alertes',
    'reports':'raporte|raportet|statistika|reports|analytics|statistics|rapports|statistiques',
    'login':'hyrje|identifikim|identifikimin|login|log in|sign in|authentication|connexion|authentification',
    'search':'kerkim|kerkimin|search|search bar|recherche|barre de recherche',
    'inventory':'inventar|inventarin|stoku|stok|stock|inventory|stock management|inventaire|gestion des stocks',
    'export':'eksport|eksportim|eksportin|export|data export|exportation',
}
SYNTAX = {
    'app':'app|application|appli|aplikacion|aplikacionin|aplikacioni',
    'neg':'mos|jo|nuk dua|pa|not|no|do not|don t|without|avoid|never|sans|pas|ne pas|aucun|aucune',
    'reset':'por|ndersa|but|however|mais|en revanche|then|pastaj|ensuite|with|me|avec',
    'or':'ose|apo|or|ou',
    'fix':'korrigjim|ne fakt|actually|correction|en fait|finalement',
    'uncertain':'ndoshta|maybe|perhaps|peut etre',
    'join':'dhe|edhe|and|et|ni|nor|as|,',
    'boundary':'.|!|?|;'
}
LEX = {}
for group,items in [('verb',VERBS),('feature',FEATURES),('syntax',SYNTAX)]:
    for label,terms in items.items():
        for term in terms.split('|'):
            if term in LEX:
                raise ValueError(term)
            LEX[term]=(group,label)
PATTERN=re.compile(r'(?<!\w)(?:'+'|'.join(re.escape(t) for t in sorted(LEX,key=lambda x:(-len(x),x)) if t.isalpha() or ' ' in t)+r')(?!\w)|[,.!?;]')
MESSAGES={
    'alternatives':('Cilin opsion dëshiron','Which option do you want','Quelle option souhaitez-vous'),
    'conflict':('Cilin veprim dëshiron për','Which action do you want for','Quelle action souhaitez-vous pour'),
    'uncertain':('A ta përfshij','Should I include','Faut-il inclure'),
    'incomplete':('Për cilin funksion','Which feature do you mean','Quelle fonctionnalité souhaitez-vous préciser')
}
FLAGS=dict(experimental=True,productionReady=False,actionsExecuted=False)


def parse_turn(text,index):
    """Emit normalized evidence offsets and keep negation across coordinated lists."""
    s=dialogue.normalize(text)
    action=None
    negative=uncertain=correct=neg_since=False
    pending=False
    alternative=False
    events=[]
    incomplete=[]
    verb_span=None
    def flush():
        if pending:
            incomplete.append(dict(operation=action,turn=index,span=verb_span,
                                   polarity='uncertain' if uncertain else ('prohibited' if negative else 'requested')))
    for match in PATTERN.finditer(s):
        token=match.group()
        group,label=LEX[token]
        span=list(match.span())
        if group=='verb':
            flush()
            if events and not pending and not neg_since:
                negative=False
            action=label
            pending=True
            verb_span=span
            neg_since=False
        elif group=='feature' or label=='app':
            target=label
            op=action or ('create' if target=='app' else 'add')
            if target!='app' and op=='create':
                op='add'
            if target=='app' and op=='add':
                op='create'
            state='uncertain' if uncertain else ('prohibited' if negative else 'requested')
            record=dict(operation=op,target=target,polarity=state,turn=index,
                        span=span,phrase=token,verbSpan=verb_span,corrected=correct)
            if alternative and events:
                events[-1]['alternative']=True
                record['alternative']=True
            events.append(record)
            pending=False
            alternative=False
            neg_since=False
            if target=='app':
                action=None
                verb_span=None
        elif label in ('boundary','reset'):
            flush()
            action=verb_span=None
            pending=negative=uncertain=alternative=False
            neg_since=False
        elif label=='neg':
            if token in ('pa','without','sans') and not pending:
                action=verb_span=None
            negative=True
            neg_since=True
        elif label=='fix':
            correct=True
            negative=False
            neg_since=False
        elif label=='uncertain':
            uncertain=True
        elif label=='or':
            alternative=True
    flush()
    return s,events,incomplete


def summarize(events):
    grouped=defaultdict(list)
    for e in events:
        k=e['target']
        if e['corrected'] and grouped[k] and (grouped[k][-1]['turn']!=e['turn'] or
                                              not grouped[k][-1]['corrected']):
            grouped[k].clear()
        if not any((old['operation'],old['polarity'],old.get('alternative'))==
                   (e['operation'],e['polarity'],e.get('alternative')) for old in grouped[k]):
            grouped[k].append(e)
    requested=[]
    prohibited=[]
    issues=[]
    for target,items in grouped.items():
        pos={e['operation'] for e in items if e['polarity']=='requested'}
        neg={e['operation'] for e in items if e['polarity']=='prohibited'}
        if any(e.get('alternative') for e in items):
            issues.append(('alternatives',target))
        elif any(e['polarity']=='uncertain' for e in items):
            issues.append(('uncertain',target))
        elif pos&neg or ('remove' in pos and pos&{'add','create','edit'}):
            issues.append(('conflict',target))
        else:
            for e in items:
                output=requested if e['polarity']=='requested' else prohibited
                output.append(dict(operation=e['operation'],target=target))
    return requested,prohibited,issues


def analyze(turns,language='sq',brief=None):
    require(language in dialogue.LANGS and type(turns) is list and 1<=len(turns)<=8,'turns')
    evidence=[]
    missing=[]
    normalized=[]
    slot_turns=[]
    for i,text in enumerate(turns):
        s,events,unfinished=parse_turn(text,i)
        # A bare feature reply can complete a pending verb or select a
        # previously offered alternative without guessing a new operation.
        if len(events)==1 and events[0]['verbSpan'] is None and events[0]['polarity']=='requested':
            reply=events[0]
            options=[e for e in evidence if e.get('alternative')]
            chosen=next((e for e in options if e['target']==reply['target']),None)
            if chosen and len({e['operation'] for e in options})==1:
                reply['operation']=chosen['operation']
                reply['polarity']=chosen['polarity']
                evidence=[e for e in evidence if not e.get('alternative')]
            elif len(missing)==1 and reply['target']!='app':
                pending=missing.pop()
                reply['operation']=pending['operation']
                reply['polarity']=pending['polarity']
        normalized.append(s)
        evidence.extend(events)
        missing.extend(unfinished)
        if not events and not unfinished and not (brief is not None and
                (dialogue.MATCH.search(s) or s.strip('.! ') in dialogue.ORDINAL)):
            raise ValueError('unsupported turn')
        if brief is not None:
            # Preserve slot evidence, while keeping feature negations out of
            # the VIII.44 slot parser by separating completed feature phrases.
            parts=list(s)
            for e in events:
                if e['target']!='app':
                    parts[e['span'][1]-1]='.'
            projected=''.join(parts)
            if dialogue.MATCH.search(s) or s.strip('.! ') in dialogue.ORDINAL or (not slot_turns and dialogue.APP.search(s)):
                slot_turns.append(projected)
    requested,prohibited,issues=summarize(evidence)
    if missing:
        issues.append(('incomplete',missing[0]['operation']))
    context=None
    if brief is not None and slot_turns:
        context=dialogue.reason(brief,slot_turns,language)
        require(context['decision']!='abstain','unsupported context')
    require(evidence or context or missing,'unknown request')
    question=None
    if issues:
        kind,target=issues[0]
        stem=MESSAGES[kind][dialogue.LANGS.index(language)]
        if kind=='uncertain' and any(e['target']==target and e['operation']!='add' for e in evidence):
            stem=MESSAGES['conflict'][dialogue.LANGS.index(language)]
        if kind in ('conflict','uncertain'):
            stem+=' «'+next(e['phrase'] for e in evidence if e['target']==target)+'»'
        if kind=='alternatives':
            names=[e['phrase'] for e in evidence if e.get('alternative')]
            stem+=', '+(' apo ',' or ',' ou ')[dialogue.LANGS.index(language)].join(names)
        question=stem+(' ?' if language=='fr' else '?')
    elif context:
        question=context['question']
    return dict(FLAGS,decision='clarify' if question else 'parsed',requested=requested,
                prohibited=prohibited,issues=[list(x) for x in issues],question=question,
                context=context,language=language,
                certificate=dict(binding=digest([turns,language,brief]),normalized=normalized,
                                 evidence=evidence,incomplete=missing))


def reason(turns,language='sq',brief=None):
    try:
        return analyze(turns,language,brief)
    except dialogue.planner.info.ERRORS:
        return dict(FLAGS,decision='abstain',reason='invalid-or-unsupported-input')


def verify(turns,language,result,brief=None):
    try:
        expected=analyze(turns,language,brief)
        for e in result['certificate']['evidence']:
            start,end=e['span']
            require(expected['certificate']['normalized'][e['turn']][start:end]==e['phrase'],'span')
        return exact(expected,result)
    except dialogue.planner.info.ERRORS+(IndexError,):
        return False
