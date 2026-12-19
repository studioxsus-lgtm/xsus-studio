"""Small exhaustive reference for one-use questions with binary answers."""
import argparse
import random
import json
from itertools import product
from pathlib import Path
from fractions import Fraction as F
from belief_study import event,example
from formalization_model import digest
from information_model import reason,verify


def complementary():
    states=['AA','AB','BA','BB']
    return dict(prior={s:'1/4' for s in states},horizon=2,budget=2,
                decisions={k:{s:'10' if (s[0]==s[1])==same else '0' for s in states}
                           for k,same in [('Equal',True),('Different',False)]},
                actions={k:dict(cost=1,kernel={s:[event(s,s[i],'1')] for s in states})
                         for i,k in enumerate(['First','Second'])})


def world(rng):
    m=example()
    p=F(rng.randrange(1,10),10)
    m.update(horizon=2,budget=rng.randrange(1,5),prior={'A':str(p),'B':str(1-p)})
    for d in m['decisions'].values():
        for s in d:
            d[s]=str(rng.randrange(-8,18))
    for k in ('Inspect','Check'):
        kernel={}
        for s in 'AB':
            p=F(rng.randrange(6),5)
            kernel[s]=[event(s,z,q) for z,q in [('yes',p),('no',1-p)] if q]
        m['actions'][k]=dict(cost=rng.randrange(3),kernel=kernel)
    return m


def brute(m):
    # Enumerate all mappings from answers to remaining plans, including
    # responses to unreachable signals, and score each hidden state directly.
    def plans(available,b,t):
        for d,pay in m['decisions'].items():
            yield d,{s:F(x) for s,x in pay.items()}
        for name in sorted(available):
            a=m['actions'][name]
            if t and b>=a['cost']:
                pool=list(plans(available-{name},b-a['cost'],t-1))
                for yes,no in product(pool,repeat=2):
                    by_answer={'yes':yes[1],'no':no[1]}
                    yield name,{s:sum(F(o['probability'])*by_answer[o['signal']][s]
                                      for o in row)-a['cost'] for s,row in a['kernel'].items()}
    scores={}
    count=0
    for name,pay in plans(set(m['actions']),m['budget'],m['horizon']):
        v=sum(F(q)*pay[s] for s,q in m['prior'].items())
        scores[name]=max(scores.get(name,v),v)
        count+=1
    return scores,count


def evaluate():
    rng=random.Random(842031)
    inventory=set()
    samples=[]
    trees=nodes=asked=changes=mutations=0
    for i in range(400):
        m=world(rng)
        assert digest(m) not in inventory
        inventory.add(digest(m))
        scores,n=brute(m)
        trees+=n
        result=reason(m)
        c=result['certificate']
        root=c['nodes'][0]
        nodes+=len(c['nodes'])
        baseline=max(scores[k] for k in m['decisions'])
        assert F(root['stopValue'])==baseline and F(root['value'])==max(scores.values())
        assert set(root['optimalChoices'])=={k for k,v in scores.items() if v==max(scores.values())}
        assert set(root['questions'])==set(scores)-set(m['decisions'])
        edits=[(root,'perfectInformationGain','-1'),(root,'value','999'),
               (root,'selected','Fake'),(root,'belief',{}),(c,'inputSha256','changed')]
        for name,q in root['questions'].items():
            assert F(q['adaptiveNetGain'])==scores[name]-baseline
            for key in ('informationGain','oneStepNetGain','adaptiveNetGain','impurityReduction'):
                edits.append((q,key,'999'))
        if result['decision']=='ask':
            asked+=1
            q=root['questions'][root['selected']]
            changes+=len({c['nodes'][e['child']]['selected'] for e in q['answers'].values()})>1
        for obj,key,bad in edits:
            orig=obj[key]
            obj[key]=bad
            assert not verify(m,c)
            obj[key]=orig
            mutations+=1
        if i<4:
            samples.append(dict(model=m,certificate=c))
    m=complementary()
    r=reason(m)
    assert r['expectedNetUtility']=='8'
    samples.append(dict(model=m,certificate=r['certificate']))
    assert all(verify(s['model'],s['certificate']) for s in samples)
    return dict(seed=842031,worlds=len(inventory),inventory=digest(sorted(inventory)),
                policyTrees=trees,verifiedNodes=nodes,ask=asked,stop=400-asked,
                answerDependentNextChoice=changes,mutationsRejected=mutations,
                trainingRecords=0,productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-certificates',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2)+'\n')
    print(report)
