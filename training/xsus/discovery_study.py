"""Controlled synthetic grammar and graph admission checks. No external data."""
import argparse
import json
from itertools import permutations, product
from pathlib import Path
from tempfile import TemporaryDirectory
from association_study import DAY, FACTS, QUERIES
from discovery_model import DiscoveryMemory, extract

LANGS=('sq','en','fr')
LABELS=('requires','supports','related')
FR=['la plateforme','le stockage','l’accès','la langue','les commandes','les clients','les paiements']
SQ_OBJ=['platformën','ruajtjen','qasjen','gjuhën','porositë','klientët','pagesat']
NAMES=list(QUERIES)


def sentence(a,b,r,lang,negative=False,inverse=False):
    if inverse:
        a,b=b,a
    i,j=NAMES.index(a),NAMES.index(b)
    plural=i>=4
    k=LABELS.index(r)
    x,y=QUERIES[a][0],SQ_OBJ[j]
    if lang=='sq':
        verbs=(('kërkon','mbështet','lidhet me'),('kërkojnë','mbështesin','lidhen me'))[plural]
        if inverse:
            verbs=(('kërkohet nga','mbështetet nga'),('kërkohen nga','mbështeten nga'))[plural]
            y=QUERIES[b][0]
        verb=('nuk ' if negative else '')+verbs[k]
    elif lang=='en':
        x,y=['access' if n=='Access' else QUERIES[n][1] for n in (a,b)]
        aux='are ' if plural else 'is '
        verb=('require' if plural else 'requires','support' if plural else 'supports',aux+'related to')[k]
        if negative:
            neg='do not ' if plural else 'does not '
            verb=(neg+'require',neg+'support',aux+'not related to')[k]
        if inverse:
            verb=aux+('required by','supported by')[k]
    else:
        x,y=FR[i],FR[j]
        fem=i in (0,3,4)
        suffix=('e' if fem else '')+('s' if plural else '')
        aux='sont ' if plural else 'est '
        verb=('nécessitent' if plural else 'nécessite','prennent en charge' if plural else 'prend en charge',
              aux+'lié'+suffix+' à')[k]
        if negative:
            verb=('ne nécessitent pas' if plural else 'ne nécessite pas',
                  'ne prennent pas en charge' if plural else 'ne prend pas en charge',
                  ('ne sont pas ' if plural else 'n’est pas ')+'lié'+suffix+' à')[k]
        if inverse:
            verb=aux+('requis'+(suffix if fem else '')+' par',
                      'pris'+(suffix if fem else '')+' en charge par')[k]
        if k==2:
            if y.startswith(('les ','le ')):
                verb=verb[:-1]+('aux' if y.startswith('les ') else 'au')
                y=y.split(' ',1)[1]
    return f'{x.capitalize()} {verb} {y}.'


def run(out):
    samples=[]
    checks=cases=0
    with TemporaryDirectory() as d:
        for (a,b),r in product(permutations(NAMES,2),LABELS):
            for lang in LANGS:
                for neg,inv in [(False,False),(True,False)]+([(False,True)] if r!='related' else []):
                    s=sentence(a,b,r,lang,neg,inv)
                    e=extract(s,lang)
                    assert e and [e[t] for t in ('source','target','relation','negative','inverse')]==[a,b,r,neg,inv],s
                    checks+=1
            docs=[dict(id='D'+l,family=l,language=l,text=sentence(a,b,r,l,l=='fr')) for l in LANGS]
            with DiscoveryMemory(str(Path(d)/'study.db'),'owner','p'+str(cases),'writer') as m:
                m.commit(FACTS,0,confirmed=True,day=DAY)
                def check(batch,status):
                    report=m.discover(batch,day=DAY)
                    candidate,=report['candidates']
                    assert candidate['status']==status and not report['unmatched']
                    return report
                check(docs,'contradiction')
                check([docs[0],dict(docs[1],family='sq')],'insufficient-evidence')
                check([docs[0],dict(docs[0],id='clone',family='other')],'insufficient-evidence')
                batch=docs[:2]
                report=check(batch,'eligible')
                assert report['candidates'][0]['support']==2 and m.verify_discovery(batch,report,day=DAY)
                assert not m.verify_discovery(batch,dict(report,binding='changed'),day=DAY)
                if cases<3:
                    samples.append(dict(inputs=batch,report=report))
                m.approve(batch,report,[0],confirmed=True,day=DAY)
                hit=m.retrieve(QUERIES[a][1],day=DAY)['hits'][1]
                assert hit['node']==b and hit['strength']=='7/10' and hit['evidence'][0]['relation']==r
                assert not m.verify_discovery(batch,report,day=DAY)
                cases+=1
    summary=dict(synthetic=True,productionReady=False,languages=LANGS,labels=LABELS,
                 controlledExtractions=checks,approvedAndRetrieved=cases,contradictionsBlocked=cases,
                 duplicateClaimsBlocked=cases,singleFamiliesBlocked=cases,staleReportsRejected=cases,
                 alteredBindingsRejected=cases)
    out.mkdir(parents=True,exist_ok=True)
    for name,obj in [('comparison-report',summary),('sample-discoveries',samples)]:
        (out/(name+'.json')).write_text(json.dumps(obj,sort_keys=True,indent=2,ensure_ascii=False)+'\n')
    print(summary)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    run(parser.parse_args().output)
