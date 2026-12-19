"""Synthetic multilingual requests and contextual follow-up checks."""
from itertools import product
from pathlib import Path
import argparse
import json
from formalization_model import digest
from dialogue_model import reason,verify

WORDS={
    'sq':(('për Android','për iOS'),('me ruajtje në pajisje','me të dhënat në re'),
          ('vetëm për mua','për ekipin tim'),('në shqip','në anglisht')),
    'en':(('for Android','for iOS'),('with data on the device','with cloud storage'),
          ('just me','for my team'),('in Albanian','in English')),
    'fr':(('pour Android','pour iOS'),('avec stockage sur mon appareil','avec stockage dans le cloud'),
          ('pour moi seul','pour mon équipe'),('en albanais','en anglais'))}
FIELDS=['Platform','Storage','Access','Language']
CODES=[('Android','IOS'),('Local','Cloud'),('Personal','Team'),('SQ','EN')]
START={'sq':'Krijo një aplikacion për detyrat','en':'Build a task app','fr':'Crée une application de tâches'}
NEG={'sq':'jo','en':'not','fr':'pas'}
FIX={'sq':'Korrigjim','en':'Actually','fr':'Finalement'}
ORD={'sq':'e dyta','en':'the second','fr':'la deuxième'}


def example(fields=('Platform','Storage')):
    profiles={}
    for i,values in enumerate(product(*(CODES[FIELDS.index(f)] for f in fields))):
        profiles['S'+str(i)]=dict(zip(fields,values))
    return dict(profiles=profiles,known={},costs={f:1 for f in fields},budget=len(fields),
                horizon=len(fields),payoffs={'Plan'+s:{t:'20' if s==t else '0' for t in profiles}
                                            for s in profiles})


def evaluate():
    inventory=[]
    samples=[]
    checks=mutations=0
    for lang in WORDS:
        for i,j in product(range(4),repeat=2):
            if i==j:
                continue
            f,g=FIELDS[i],FIELDS[j]
            brief=example((f,g))
            def check(turns,known,decision):
                nonlocal checks,mutations
                r=reason(brief,turns,lang)
                assert r['decision']==decision and r['known']==known,(turns,r)
                assert verify(brief,turns,lang,r)
                if decision=='stop' and len(known)==2:
                    candidates=[s for s,p in brief['profiles'].items() if all(p[k]==v for k,v in known.items())]
                    assert len(candidates)==1 and r['selected']=='Plan'+candidates[0]
                for key,value in [('known',{'Invalid':'X'}),('question','forged')]:
                    assert not verify(brief,turns,lang,dict(r,**{key:value}))
                    mutations+=1
                checks+=1
                inventory.append([lang,f,g,turns])
                return r
            for x,y in product(range(2),repeat=2):
                first=START[lang]+' '+WORDS[lang][i][x]
                other=WORDS[lang][j][y]
                facts={f:CODES[i][x],g:CODES[j][y]}
                check([first+', '+other+'.'],facts,'stop')
                check([first,other],facts,'stop')
                corrected=FIX[lang]+', '+WORDS[lang][i][1-x]+', '+other
                check([first,corrected],{f:CODES[i][1-x],g:CODES[j][y]},'stop')
                neg=START[lang]+', '+NEG[lang]+' '+WORDS[lang][i][1-x]+', '+other
                r=check([neg],{g:CODES[j][y]},'stop')
                assert r['excluded']=={f:[CODES[i][1-x]]} and r['implied'][f]==CODES[i][x]
            for x in range(2):
                first=START[lang]+' '+WORDS[lang][i][x]
                r=check([first],{f:CODES[i][x]},'ask')
                assert r['selected']==g
                check([first,ORD[lang]],{f:CODES[i][x],g:sorted(CODES[j])[1]},'stop')
                if i==0 and j==1 and not x:
                    samples.append(dict(brief=brief,turns=[first],result=r))
    return dict(seed='exhaustive-pairs',cases=checks,perLanguage=checks//3,
                inventory=digest(inventory),mutationsRejected=mutations,productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-certificates',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2,ensure_ascii=False)+'\n')
    print(report)
