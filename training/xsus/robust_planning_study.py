"""Small interval models, independent lattice checks and fixed-law regression."""
import argparse
import copy
import json
import random
from fractions import Fraction as F
from collections import Counter
from itertools import product
from pathlib import Path
import planning_model as fixed
from planning_study import make_world, MODES, checksum, state, model, act, out
from robust_planning_model import reason, verify, fill, vertices


def uncertain(m):
    m = copy.deepcopy(m)
    for s in m['states']:
        for a in s['actions']:
            for o in a['outcomes']:
                q = F(o['probability'])
                o['probability'] = [str(max(0,q-F(1,4))),str(min(1,q+F(1,4)))]
    return m


def example():
    return model([state('Start',act('Risk',0,out('Goal','3/4'),out('Loss','1/4')),
                        act('Stable',1,out('Goal','2/3'),out('Loss','1/3'))),
                  state('Goal',kind='goal'),state('Loss',kind='failure')],1,1)


def lattice():
    count = 0
    intervals = [(F(i,3),F(j,3)) for i in range(4) for j in range(i,4)]
    for bounds in product(intervals,repeat=3):
        grid = [tuple(F(i,3) for i in v) for v in product(range(4),repeat=3)
                if sum(v)==3 and all(l<=F(i,3)<=h for i,(l,h) in zip(v,bounds))]
        if not grid:
            continue
        box = tuple((str(i),l,h) for i,(l,h) in enumerate(bounds))
        points = vertices(box,fixed.Work(1000))
        for keys in ((2,0,1),(1,1,1),(-1,4,-1)):
            def rank(v):
                return sum(q*k for q,k in zip(v,keys)),tuple(-q for q in v)
            assert fill(box,keys,fixed.Work(1000))==min(grid,key=rank)==min(points,key=rank)
            count+=1
    return count


def evaluate():
    rng = random.Random(840031)
    inventory, samples, totals = set(), [], Counter()
    for i in range(400):
        while True:
            m = make_world(rng,i//50,i)
            if checksum(m) not in inventory:
                inventory.add(checksum(m))
                break
        for objective,safe in MODES:
            m.update(objective=objective,avoidHazards=safe)
            old = fixed.reason(m)
            point = reason(m)
            assert point['summary'] is not None and old['summary'] is not None
            assert point['summary']['worstCaseMetrics']==old['summary']['metrics']
            rows = point['certificate']['rows']
            assert len(rows)==len(old['certificate']['rows'])
            for x,y in zip(rows,old['certificate']['rows']):
                assert all(x[k]==y[k] for k in y if k!='alternatives')
            totals['fixedLawMatches']+=1
            u = uncertain(m)
            r = reason(u)
            assert r['summary'] is not None
            c = r['certificate']
            totals['intervalCases']+=1
            totals['verifiedRows']+=len(c['rows'])
            totals['noSafePolicy']+=not r['summary']['feasible']
            totals['changedInitialChoices']+=r['summary']['optimalActions']!=point['summary']['optimalActions']
            if r['summary']['feasible']:
                assert point['summary']['feasible']
                def rank(res):
                    v=res['summary']['worstCaseMetrics']
                    return fixed.score(tuple(F(v[k]) for k in fixed.KEYS),objective)
                assert rank(r)<=rank(point)
                totals['boundedByNominal']+=1
            if objective=='goal-first' and not safe:
                if i%50==0:
                    samples.append(dict(model=u,certificate=c))
                for target,key,bad in [(c,'inputSha256','changed'),(c['summary'],'feasible',False),
                                       (c['rows'][0],'remainingSteps',True),(c['summary'],'policy',[{}])]:
                    orig=target[key]
                    target[key]=bad
                    assert not verify(u,c)
                    target[key]=orig
                    totals['mutationsRejected']+=1
                witness=next((x for row in c['rows'] for x in row['alternatives'] if x['witness']),None)
                if witness:
                    witness['witness']={}
                    assert not verify(u,c)
                    totals['witnessMutationsRejected']+=1
                    # Keep archive examples intact.
                    if i%50==0:
                        samples[-1]['certificate']=reason(u)['certificate']
    stress = model([state('Start',act('Try',1,out('Goal','1/2'),out('Start','1/2'))),
                    state('Goal',kind='goal')]+[state('S'+str(i)) for i in range(14)],8,24)
    r = reason(uncertain(stress))
    assert r['summary']['worstCaseMetrics']['goalProbability']==str(1-F(3,4)**8)
    assert all(verify(s['model'],s['certificate']) for s in samples)
    assert totals['intervalCases']==totals['fixedLawMatches']==1600
    return dict(seed=840031,worlds=len(inventory),inventorySha256=checksum(sorted(inventory)),
                totals=dict(totals),latticeChecks=lattice(),stressRows=len(r['certificate']['rows']),
                stressGoal=r['summary']['worstCaseMetrics']['goalProbability'],
                trainingRecords=0,productionReady=False,actionsExecuted=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-certificates',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2)+'\n')
    print(json.dumps(report,indent=2))
