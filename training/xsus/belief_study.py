"""Enumerate all small deterministic signal policies independently of inference."""
import argparse
import json
import random
from fractions import Fraction as F
from itertools import product
from pathlib import Path
from formalization_model import digest
from belief_model import reason,verify


def event(dest,z,p):
    return dict(next=dest,signal=z,probability=str(p))


def example():
    return dict(prior={'A':'1/2','B':'1/2'},horizon=1,budget=1,
                decisions={'ChooseA':{'A':'10','B':'0'},'ChooseB':{'A':'0','B':'10'}},
                actions={'Inspect':dict(cost=1,kernel={
                    'A':[event('A','red','4/5'),event('A','blue','1/5')],
                    'B':[event('B','red','1/5'),event('B','blue','4/5')]})})


def world(rng):
    m=example()
    p=F(rng.randrange(1,10),10)
    m.update(prior={'A':str(p),'B':str(1-p)},horizon=2,budget=rng.randrange(1,4))
    for d in m['decisions'].values():
        for s in d:
            d[s]=str(rng.randrange(-6,16))
    for a in ('Inspect','Move'):
        kernel={}
        for s in ('A','B'):
            flip=F(rng.randrange(5),4)
            red=F(rng.randrange(5),4)
            kernel[s]=[event(t,z,q*r) for t,q in [(s,1-flip),('B' if s=='A' else 'A',flip)]
                       for z,r in [('red',red),('blue',1-red)] if q*r]
        m['actions'][a]=dict(cost=rng.randrange(3),kernel=kernel)
    return m


def brute(m):
    # A complete plan assigns a continuation to each signal, including
    # impossible ones. Score each plan from every hidden starting state.
    def plans(t,b):
        for d,pay in m['decisions'].items():
            yield d,{s:F(v) for s,v in pay.items()}
        for name,a in m['actions'].items():
            if t and a['cost']<=b:
                options=list(plans(t-1,b-a['cost']))
                for left,right in product(options,repeat=2):
                    continuation={'red':left[1],'blue':right[1]}
                    yield name,{s:sum(F(o['probability'])*continuation[o['signal']][o['next']]
                                     for o in row)-a['cost'] for s,row in a['kernel'].items()}
    scores={}
    count=0
    for name,pay in plans(m['horizon'],m['budget']):
        value=sum(F(p)*pay[s] for s,p in m['prior'].items())
        scores[name]=max(scores.get(name,value),value)
        count+=1
    return {k:str(v) for k,v in scores.items()},count


def evaluate():
    rng=random.Random(841031)
    inventory=set()
    samples=[]
    nodes=plans=adaptive=reject=observed=0
    for i in range(400):
        m=world(rng)
        assert digest(m) not in inventory
        inventory.add(digest(m))
        r=reason(m)
        c=r['certificate']
        root=c['nodes'][0]
        scores,count=brute(m)
        assert scores==root['values']
        nodes+=len(c['nodes'])
        plans+=count
        edges=root['branches'].get(root['selected'],{})
        observed+=bool(edges)
        adaptive+=len({c['nodes'][edge['child']]['selected'] for edge in edges.values()})>1
        if i<4:
            samples.append(dict(model=m,certificate=c))
        targets=[(root,'selected','Fake'),(root,'value','99999'),(root,'belief',{}),
                 (root,'optimalChoices',[]),(c,'inputSha256','changed')]
        if root['branches']:
            edge=next(iter(next(iter(root['branches'].values())).values()))
            targets.extend([(edge,'probability','0'),(edge,'child',0)])
        for obj,key,bad in targets:
            original=obj[key]
            obj[key]=bad
            assert not verify(m,c)
            obj[key]=original
            reject+=1
        assert verify(m,c)
    return dict(seed=841031,worlds=len(inventory),inventory=digest(sorted(inventory)),
                policyTrees=plans,verifiedNodes=nodes,initialInformationActions=observed,
                differentNextChoices=adaptive,mutationsRejected=reject,trainingRecords=0,
                productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-certificates',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2)+'\n')
    print(report)
