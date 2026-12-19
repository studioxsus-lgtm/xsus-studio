"""Generate decision-relevant clarification questions for structured app briefs."""
from fractions import Fraction as F
import unicodedata
import information_model as info
from formalization_model import require, digest
from planning_model import fields, ident, integer, rational
from probabilistic_model import exact

LANGS = ('sq','en','fr')
# The catalog holds field semantics and localized answers. Candidate profiles
# determine which fields are missing and which options can still occur.
CATALOG = {
    'Platform': (
        ('Për cilën platformë e dëshiron aplikacionin',
         'Which platform should the app run on',
         'Sur quelle plateforme souhaitez-vous utiliser l’application'),
        {'Android':('Android',)*3, 'IOS':('iOS',)*3, 'Web':('ueb','the web','le Web')}),
    'Storage': (
        ('Ku dëshiron të ruhen të dhënat','Where should the app store data',
         'Où souhaitez-vous enregistrer les données'),
        {'Local':('në pajisje','on the device','sur l’appareil'),
         'Cloud':('në re','in the cloud','dans le cloud')}),
    'Access': (
        ('Kush do ta përdorë aplikacionin','Who will use the app',
         'Qui utilisera l’application'),
        {'Personal':('vetëm ti','only you','vous seul'),
         'Team':('ekipi yt','your team','votre équipe'),
         'Public':('publiku','the public','le public')}),
    'Language': (
        ('Në cilën gjuhë duhet të jetë aplikacioni','Which language should the app use',
         'Quelle langue souhaitez-vous pour l’application'),
        {'SQ':('shqip','Albanian','albanais'),'EN':('anglisht','English','anglais'),
         'FR':('frëngjisht','French','français')})
}
OR = (' apo ',' or ',' ou ')
FLAGS = dict(experimental=True,productionReady=False,actionsExecuted=False)


def normal(s):
    require(type(s) is str and 0<len(s)<=100,'answer')
    require(all(unicodedata.category(c)[0]!='C' for c in s),'control character')
    return ' '.join(unicodedata.normalize('NFC',s).casefold().replace("’","'").split())


def decode(field,text,language):
    token=normal(text)
    found=[k for k,labels in CATALOG[field][1].items()
           if token in (normal(k),normal(labels[LANGS.index(language)]))]
    require(len(found)==1,'ambiguous or unknown answer')
    return found[0]


def render(field,options,language):
    i=LANGS.index(language)
    stem,labels=CATALOG[field]
    words=[labels[k][i] for k in sorted(options)]
    require(len(words)>=2,'no gap')
    return stem[i]+', '+', '.join(words[:-1])+OR[i]+words[-1]+(' ?' if language=='fr' else '?')


def compile_brief(brief):
    fields(brief,('profiles','known','costs','payoffs','budget','horizon'))
    profiles=brief['profiles']
    costs=brief['costs']
    known=brief['known']
    require(type(profiles) is dict and 1<=len(profiles)<=8,'profiles')
    require(type(costs) is dict and 1<=len(costs)<=4 and set(costs)<=set(CATALOG),'fields')
    require(type(known) is dict and set(known)<=set(costs),'facts')
    for f,c in costs.items():
        integer(c,0,24)
    for s,row in profiles.items():
        ident(s)
        fields(row,costs)
        for f,v in row.items():
            require(v in CATALOG[f][1],'profile option')
    for f,v in known.items():
        require(v in CATALOG[f][1],'known option')
    pay=brief['payoffs']
    require(type(pay) is dict and 1<=len(pay)<=8 and not set(pay)&set(CATALOG),'decisions')
    for d,values in pay.items():
        ident(d)
        fields(values,profiles)
        for v in values.values():
            rational(v)
    integer(brief['horizon'],0,4)
    integer(brief['budget'],0,24)
    valid=sorted(s for s,row in profiles.items() if all(row[f]==v for f,v in known.items()))
    if not valid:
        return None
    actions={}
    for f,c in sorted(costs.items()):
        if len({profiles[s][f] for s in valid})>1:
            actions[f]=dict(cost=c,kernel={s:[dict(next=s,signal=profiles[s][f],probability='1')]
                                           for s in valid})
    return dict(prior={s:str(F(1,len(valid))) for s in valid},actions=actions,
                decisions={k:{s:v[s] for s in valid} for k,v in pay.items()},
                horizon=brief['horizon'],budget=brief['budget'])


def select(node):
    # A free question may become redundant after a correlated answer.
    # Among equal-value plans, always bypass deterministic replies.
    for key in node['optimalChoices']:
        if key not in node['questions'] or len(node['questions'][key]['answers'])>1:
            return key
    raise ValueError('no informative optimum')


def present(brief,m,cert,language,history):
    require(language in LANGS and type(history) is list and len(history)<=m['horizon'],'history')
    node=cert['nodes'][0]
    answered=set(brief['known'])
    for item in history:
        require(type(item) is list and len(item)==2,'pair')
        f,text=item
        require(f==select(node) and f in node['questions'],'unexpected question')
        v=decode(f,text,language)
        edges=node['questions'][f]['answers']
        require(v in edges,'inconsistent reply')
        node=cert['nodes'][edges[v]['child']]
        answered.add(f)
    active=[s for s,p in node['belief'].items() if F(p)>0]
    gaps={}
    implied={}
    for f in sorted(set(brief['costs'])-answered):
        values=sorted({brief['profiles'][s][f] for s in active})
        if len(values)>1:
            gaps[f]=values
        else:
            implied[f]=values[0]
    chosen=select(node)
    ask=chosen in node['questions']
    result=dict(FLAGS,decision='ask' if ask else 'stop',selected=chosen,gaps=gaps,
                implied=implied,remainingProfiles=active,expectedNetUtility=node['value'],
                remainingBudget=node['remainingBudget'],remainingSteps=node['remainingSteps'],
                language=language,question=None,options={},reason='no-unresolved-field')
    if ask:
        require(chosen in gaps,'redundant question')
        result.update(question=render(chosen,gaps[chosen],language),
                      options={k:CATALOG[chosen][1][k][LANGS.index(language)] for k in gaps[chosen]},
                      reason='positive-adaptive-value',netGain=node['questions'][chosen]['adaptiveNetGain'])
    elif gaps:
        if not node['remainingSteps']:
            result['reason']='horizon-exhausted'
        elif not set(gaps)&set(node['questions']):
            result['reason']='budget-limited'
        else:
            result['reason']='no-positive-net-gain'
    return result


def reason(brief,language='sq',history=None):
    history=[] if history is None else history
    try:
        require(language in LANGS,'language')
        m=compile_brief(brief)
        if m is None:
            return dict(FLAGS,decision='abstain',reason='incompatible-facts')
        r=info.reason(m)
        if r['decision']=='abstain':
            return dict(FLAGS,decision='abstain',reason=r['reason'])
        result=present(brief,m,r['certificate'],language,history)
        result['certificate']=dict(binding=digest([brief,language,history]),policy=r['certificate'])
        return result
    except info.ERRORS:
        return dict(FLAGS,decision='abstain',reason='invalid-brief-or-answer')


def verify(brief,language,history,result):
    try:
        m=compile_brief(brief)
        cert=result['certificate']
        fields(cert,('binding','policy'))
        require(cert['binding']==digest([brief,language,history]),'binding')
        require(m is not None and info.verify(m,cert['policy']),'policy')
        return exact(result,dict(present(brief,m,cert['policy'],language,history),certificate=cert))
    except info.ERRORS:
        return False
