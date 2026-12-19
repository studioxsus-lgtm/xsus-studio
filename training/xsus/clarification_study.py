"""Cross-language checks with independent partition-based utility calculation."""
import argparse
from fractions import Fraction as F
from itertools import product
from pathlib import Path
import random
import json
from formalization_model import digest
from clarification_model import LANGS,reason,verify


def example():
    return dict(profiles={'A':{'Platform':'Android','Storage':'Local'},
                          'B':{'Platform':'IOS','Storage':'Cloud'}},
                known={},costs={'Platform':1,'Storage':2},horizon=2,budget=3,
                payoffs={'BuildA':{'A':'10','B':'0'},'BuildB':{'A':'0','B':'10'}})


def make(rng):
    slots=rng.sample(['Platform','Access','Language','Storage'],2)
    values={'Platform':['Android','IOS','Web'],'Access':['Personal','Team','Public'],
            'Storage':['Local','Cloud'],'Language':['SQ','EN','FR']}
    pairs=list(product(*(rng.sample(values[f],2) for f in slots)))
    profiles={f'S{i}':dict(zip(slots,pair)) for i,pair in enumerate(pairs)}
    known={slots[0]:pairs[0][0]} if rng.randrange(4)==0 else {}
    return dict(profiles=profiles,known=known,costs={k:rng.randrange(3) for k in slots},
                budget=rng.randrange(5),horizon=rng.randrange(3),
                payoffs={k:{s:str(rng.randrange(-4,16)) for s in profiles} for k in ('PlanA','PlanB','PlanC')})


def reference(b,active,t,budget):
    # Sum utility across equally weighted profiles without building kernels.
    scores={d:sum(int(v[s]) for s in active) for d,v in b['payoffs'].items()}
    gaps={}
    for f,c in b['costs'].items():
        groups={}
        for s in active:
            groups.setdefault(b['profiles'][s][f],[]).append(s)
        if len(groups)>1:
            gaps[f]=sorted(groups)
            if t and c<=budget:
                scores[f]=sum(reference(b,g,t-1,budget-c)[0] for g in groups.values())-c*len(active)
    best=max(scores.values())
    winner=min((k for k,v in scores.items() if v==best),key=lambda k:(k in gaps,k))
    return best,winner,gaps


def evaluate():
    rng=random.Random(843031)
    inventory=set()
    samples=[]
    checks=asks=stops=mutations=0
    fields=set()
    for i in range(400):
        b=make(rng)
        assert digest(b) not in inventory
        inventory.add(digest(b))
        active=[s for s,p in b['profiles'].items() if all(p[f]==v for f,v in b['known'].items())]
        expected,choice,gaps=reference(b,active,b['horizon'],b['budget'])
        for lang in LANGS:
            r=reason(b,lang)
            assert verify(b,lang,[],r)
            assert r['gaps']==gaps and r['selected']==choice
            assert F(r['expectedNetUtility'])==F(expected,len(active))
            if choice in gaps:
                asks+=1
                fields.add(choice)
                assert r['question'].endswith('?') and sorted(r['options'])==gaps[choice]
                assert all(x in r['question'] for x in r['options'].values())
                for k,text in r['options'].items():
                    history=[[choice,text]]
                    x=reason(b,lang,history)
                    subset=[s for s in active if b['profiles'][s][choice]==k]
                    v,w,g=reference(b,subset,b['horizon']-1,b['budget']-b['costs'][choice])
                    assert verify(b,lang,history,x) and x['selected']==w and x['gaps']==g
                    assert F(x['expectedNetUtility'])==F(v,len(subset))
                    checks+=1
            else:
                stops+=1
                assert r['question'] is None and r['decision']=='stop'
            for key,bad in [('question','forged'),('selected','forged'),('gaps',{'fake':[]})]:
                assert not verify(b,lang,[],dict(r,**{key:bad}))
                mutations+=1
    for lang in LANGS:
        samples.append(dict(brief=example(),result=reason(example(),lang)))
    assert len(fields)==4 and asks+stops==1200
    return dict(seed=843031,worlds=len(inventory),inventory=digest(sorted(inventory)),
                languages=list(LANGS),asks=asks,stops=stops,answerChecks=checks,
                mutationsRejected=mutations,fields=sorted(fields),productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-certificates',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2,ensure_ascii=False)+'\n')
    print(report)
