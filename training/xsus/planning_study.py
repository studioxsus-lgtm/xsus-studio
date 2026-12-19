"""Reproducible, original synthetic finite-policy benchmark.
The reference enumerates complete contingent policy trees and terminal paths;
it does not call the engine's Bellman solver or verification implementation.
"""
import argparse
import copy
from collections import Counter, defaultdict
from functools import lru_cache
from fractions import Fraction as F
from itertools import product
import json
from pathlib import Path
import random
from hashlib import sha256
from planning_model import reason, verify

SEED=839031
WORLDS=400
MODES=tuple(product(('goal-first','utility-first'),(False,True)))
KEYS=('goalProbability','hazardProbability','netUtility','expectedCost','expectedSteps')

def checksum(x):
    return sha256(json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()

def out(s,p='1'):return dict(state=s,probability=str(p))
def act(n,c,*o):return dict(id=n,cost=c,outcomes=list(o))
def state(n,*a,kind='active'):return dict(id=n,kind=kind,actions=list(a))

def model(states,h=3,b=3,objective='goal-first',safe=False,rewards=None,initial='Start'):
    return dict(states=list(states),initial=initial,horizon=h,budget=b,objective=objective,avoidHazards=safe,
                rewards=rewards or dict(goal='12',hazard='-8',failure='-2'))

def make_world(rng,f,i):
    q=rng.choice([F(1,4),F(1,3),F(1,2),F(2,3),F(3,4)])
    x=rng.randrange(0,4);y=rng.randrange(0,4);z=rng.randrange(0,3)
    g=state('Goal',kind='goal');w=state('Hazard',kind='hazard');l=state('Loss',kind='failure')
    if f==0: # deterministic chain versus immediate imperfect option
        s=[state('Start',act('Direct',x,out('Goal',q),out('Loss',1-q)),act('Prepare',y,out('Mid'))),
           state('Mid',act('Finish',z,out('Goal')))]
    elif f==1: # retry loop
        s=[state('Start',act('Try',x,out('Goal',q),out('Start',1-q)),act('Quit',y,out('Loss')))]
    elif f==2: # costly high-success alternative vs cheaper fallback
        s=[state('Start',act('Assure',x+1,out('Goal')),act('Cheap',0,out('Goal',q),out('Loss',1-q)))]
    elif f==3: # pathwise budget, divergent costs
        s=[state('Start',act('Branch',x,out('Left',q),out('Right',1-q)),act('Direct',y,out('Goal'))),
           state('Left',act('Finish',z,out('Goal'))),state('Right',act('Finish',y+1,out('Goal')))]
    elif f==4: # hazard can be reached indirectly
        s=[state('Start',act('Fast',x,out('Mid')),act('Slow',y,out('Left'))),
           state('Mid',act('Finish',z,out('Goal',q),out('Hazard',1-q))),
           state('Left',act('Finish',z,out('Loss',q),out('Goal',1-q)))]
    elif f==5: # observed branch requires contingent actions
        s=[state('Start',act('Inspect',x,out('Left',q),out('Right',1-q))),
           state('Left',act('Alpha',y,out('Goal')),act('Beta',z,out('Hazard'))),
           state('Right',act('Alpha',y,out('Hazard')),act('Beta',z,out('Goal')))]
    elif f==6: # convergence with different remaining budgets
        s=[state('Start',act('Branch',x,out('Left',q),out('Right',1-q))),
           state('Left',act('Move',y,out('Mid'))),state('Right',act('Move',z,out('Mid'))),
           state('Mid',act('Finish',x,out('Goal')),act('Risk',0,out('Goal',q),out('Hazard',1-q)))]
    else: # general graph with stochastic cycles and dead ends
        s=[]
        pool=['Start','Left','Right','Goal','Hazard','Loss']
        for sid in pool[:3]:
            a=[]
            for j in range(rng.randrange(0,3)):
                t,u=rng.sample(pool,2)
                a.append(act('A'+str(j),rng.randrange(0,4),out(t,q),out(u,1-q)))
            s.append(state(sid,*a))
    r=dict(goal=str(rng.randrange(1,30)),hazard=str(rng.randrange(-25,6)),failure=str(rng.randrange(-9,6)))
    return model(s+[g,w,l],rng.randrange(1,4),rng.randrange(0,6),rewards=r)

def metric(dist,rewards):
    g=F(0);haz=F(0);u=F(0);cost=F(0);steps=F(0)
    for (kind,c,n),p in dist:
        if kind=='goal':g+=p
        if kind=='hazard':haz+=p
        u+=(F(rewards.get(kind,rewards['failure']))-c)*p
        cost+=c*p;steps+=n*p
    return (g,haz,u,cost,steps)

def preference(v,mode):
    if mode=='goal-first':return (v[0],-v[1],v[2],-v[3],-v[4])
    return (v[2],-v[1],v[0],-v[3],-v[4])

def encoded(v):return None if v is None else dict(zip(KEYS,map(str,v)))

def oracle(m):
    """Enumerate contingent trees, not a Bellman optimum. Dedup identical
    distributions to avoid redundant histories, retaining each root action.
    Enumerates even suboptimal continuations, including history dependence.
    """
    states={s['id']:s for s in m['states']};rewards=m['rewards']
    @lru_cache(None)
    def trees(s,t,b):
        node=states[s];kind=node['kind']
        aa=[a for a in node['actions'] if a['cost']<=b]
        if kind=='hazard' and m['avoidHazards']:return ()
        if kind!='active' or t==0 or not aa:
            k=kind if kind!='active' else ('timeout' if t==0 else 'dead-end')
            return ((None,(((k,0,0),F(1)),)),)
        choices=set()
        for a in aa:
            successors=[trees(o['state'],t-1,b-a['cost']) for o in a['outcomes']]
            for branch in product(*successors):
                d=defaultdict(F)
                for o,(_,dist) in zip(a['outcomes'],branch):
                    for (kind,c,n),w in dist:d[(kind,c+a['cost'],n+1)]+=F(o['probability'])*w
                choices.add((a['id'],tuple(sorted(d.items()))))
        return tuple(sorted(choices))
    @lru_cache(None)
    def best(s,t,b):
        alltrees=trees(s,t,b)
        if not alltrees:return None,[],{}
        best_by_action={}
        for aid,d in alltrees:
            v=metric(d,rewards);old=best_by_action.get(aid)
            if old is None or preference(v,m['objective'])>preference(old,m['objective']):best_by_action[aid]=v
        winner=max(best_by_action.values(),key=lambda v:preference(v,m['objective']))
        return winner,sorted(aid for aid,v in best_by_action.items() if aid is not None and v==winner),best_by_action
    return best,trees

def evaluate_case(m):
    r=reason(m);cert=r.get('certificate');assert cert and verify(m,cert),r
    ref,trees=oracle(m);rows=cert['rows'];root=(m['initial'],m['horizon'],m['budget'])
    for row in rows:
        key=(row['state'],row['remainingSteps'],row['remainingBudget'])
        v,actions,options=ref(*key)
        assert row['metrics']==encoded(v) and row['optimalActions']==actions,(m,key,row,encoded(v),actions)
        for option in row['alternatives']:
            assert option['metrics']==encoded(options.get(option['action'])),(key,option,options)
    v,actions,_=ref(*root);summary=cert['summary']
    assert summary['metrics']==encoded(v) and summary['feasible']==(v is not None)
    if v is None:
        assert r['decision']=='verified-no-safe-policy' and not summary['policy']
    else:
        assert r['decision']=='verified-conditional-policy'
        dist=tuple(((x['outcome'],x['cost'],x['steps']),F(x['probability'])) for x in summary['terminalDistribution'])
        assert sum(p for _,p in dist)==1 and metric(dist,m['rewards'])==v
        assert any(d==dist for _,d in trees(*root))
        assert summary['maxCost']<=m['budget'] and summary['maxSteps']<=m['horizon']
        if m['avoidHazards']:assert v[1]==0
        # Independently walk all *selected* policy histories, including convergent
        # branches, to check reachable policy probabilities and terminal mass.
        policy={(a['state'],a['remainingSteps'],a['remainingBudget']):a for a in summary['policy']}
        by_state={s['id']:s for s in m['states']};arr=defaultdict(F);ends=defaultdict(F)
        def walk(s,t,b,mass):
            n=by_state[s]
            if n['kind']!='active':k=n['kind']
            elif t==0:k='timeout'
            elif not any(a['cost']<=b for a in n['actions']):k='dead-end'
            else:
                key=(s,t,b);arr[key]+=mass
                a=next(a for a in n['actions'] if a['id']==policy[key]['selectedAction'])
                for o in a['outcomes']:walk(o['state'],t-1,b-a['cost'],mass*F(o['probability']))
                return
            ends[(k,m['budget']-b,m['horizon']-t)]+=mass
        walk(*root,F(1))
        assert set(arr)==set(policy) and all(str(v)==policy[k]['reachProbability'] for k,v in arr.items())
        assert tuple(sorted(ends.items()))==dist
    return r,len(rows),sum(len(row['alternatives']) for row in rows),len(trees(*root))

def invalid_models():
    m=model([state('Start',act('Go',1,out('Goal'))),state('Goal',kind='goal')])
    bad=[]
    def change(fn):
        x=copy.deepcopy(m);fn(x);bad.append(x)
    change(lambda x:x.update(horizon=9));change(lambda x:x.update(horizon=True))
    change(lambda x:x.update(budget=25));change(lambda x:x.update(budget=-1))
    change(lambda x:x.update(initial='Unknown'));change(lambda x:x.update(avoidHazards=1))
    change(lambda x:x.update(objective='invented'));change(lambda x:x.update(extra=True))
    change(lambda x:x.update(states=[]));change(lambda x:x['states'].append(copy.deepcopy(x['states'][0])))
    change(lambda x:x['states'][0].update(id='bad name'));change(lambda x:x['states'][0].update(kind='unknown'))
    change(lambda x:x['states'][1]['actions'].append(copy.deepcopy(x['states'][0]['actions'][0])))
    change(lambda x:x['states'][0]['actions'].append(copy.deepcopy(x['states'][0]['actions'][0])))
    change(lambda x:x['states'][0]['actions'][0].update(cost=True));change(lambda x:x['states'][0]['actions'][0].update(cost=-1))
    change(lambda x:x['states'][0]['actions'][0].update(outcomes=[]))
    for p in ('0','1/2','2','NaN','-1','1/0','1/1001',0.5):
        change(lambda x,p=p:x['states'][0]['actions'][0]['outcomes'][0].update(probability=p))
    change(lambda x:x['states'][0]['actions'][0]['outcomes'][0].update(state='Missing'))
    change(lambda x:x['states'][0]['actions'][0]['outcomes'].append(out('Goal')))
    change(lambda x:x['rewards'].update(goal='1.5'));change(lambda x:x['rewards'].pop('failure'))
    change(lambda x:x['states'][0]['actions'][0].update(extra='x'))
    return bad

def stress():
    # 16 states, 8 steps, 24 budget: 3,600 Bellman rows. A repeated
    # fair transition yields an exact 255/256 chance of finishing.
    states=[state('Start',act('Try',1,out('Start','1/2'),out('Goal','1/2'))),state('Goal',kind='goal')]
    states += [state('Spare'+str(i),act('Go',0,out('Goal'))) for i in range(14)]
    m=model(states,8,24,safe=True)
    r=reason(m);assert r['decision']=='verified-conditional-policy',r
    assert r['summary']['metrics']['goalProbability']=='255/256'
    assert r['summary']['maxCost']==8 and r['summary']['maxSteps']==8
    assert verify(m,r['certificate'])
    assert reason(m,inference_budget=0)['decision']=='abstain'
    assert reason(m,verification_budget=0)['decision']=='abstain'
    return dict(states=16,horizon=8,budget=24,rows=len(r['certificate']['rows']),goalProbability='255/256',
                maxCost=8,verificationPassed=True,inferenceBudgetAbstained=True,verifierBudgetAbstained=True)

def grid():
    count=0
    states=[state('Start',act('Retry',1,out('Goal','1/2'),out('Start','1/2')),
                  act('Direct',2,out('Goal','3/4'),out('Hazard','1/4'))),
            state('Goal',kind='goal'),state('Hazard',kind='hazard')]
    for h,b,mode,safe in product(range(5),range(5),('goal-first','utility-first'),(False,True)):
        evaluate_case(model(states,h,b,mode,safe));count+=1
    return count

def evaluate():
    rng=random.Random(SEED);inventory=set();families=Counter();modes=defaultdict(Counter);mut=Counter();samples=[]
    total_rows=total_options=total_trees=0;objective_disagreements=0;safe_disagreements=0;ties=0;contingent=0
    for i in range(WORLDS):
        family=i//(WORLDS//8)
        while True:
            original=make_world(rng,family,i);fingerprint=checksum(original)
            if fingerprint not in inventory:break
        inventory.add(fingerprint);families[str(family)]+=1;summary={}
        for objective,safe in MODES:
            m=copy.deepcopy(original);m.update(objective=objective,avoidHazards=safe)
            r,rows,options,trees=evaluate_case(m);cert=r['certificate'];s=r['summary']
            name=objective+('/zero-hazard' if safe else '/hazards-allowed')
            a=modes[name];a['passed']+=1;a['rows']+=rows;a['alternatives']+=options
            a['no_safe_policy']+=not s['feasible'];a['feasible']+=s['feasible'];total_rows+=rows;total_options+=options;total_trees+=trees
            winner=tuple(next((x['optimalActions'] for x in s['policy'] if x['state']==m['initial'] and x['remainingSteps']==m['horizon'] and x['remainingBudget']==m['budget']),[]))
            summary[(objective,safe)]=winner
            if len(winner)>1:ties+=1
            if len({x['state'] for x in s['policy']})>1 and any(F(x['reachProbability'])<1 for x in s['policy']):contingent+=1
            if i<4:samples.append(dict(world=i,case=name,model=m,certificate=cert))
            if objective=='goal-first' and not safe:
                attacks=[]
                def corrupt(label,fn):
                    bad=copy.deepcopy(cert);fn(bad);attacks.append((label,bad))
                corrupt('omit_row',lambda x:x['rows'].pop())
                corrupt('duplicate_row',lambda x:x['rows'].append(copy.deepcopy(x['rows'][0])))
                corrupt('row_order',lambda x:x['rows'].reverse())
                corrupt('row_status',lambda x:x['rows'][0].update(status='forged'))
                corrupt('row_value',lambda x:x['rows'][0].update(metrics={'goalProbability':'7'}))
                corrupt('row_choice',lambda x:x['rows'][0].update(selectedAction='Forged'))
                corrupt('row_ties',lambda x:x['rows'][0].update(optimalActions=['Forged']))
                corrupt('row_alternative',lambda x:x['rows'][0].update(alternatives=[{'action':'Forged'}]))
                corrupt('root_value',lambda x:x['summary'].update(metrics={'goalProbability':'7'}))
                corrupt('policy',lambda x:x['summary']['policy'].append({'state':'Forged'}))
                corrupt('terminal_distribution',lambda x:x['summary']['terminalDistribution'].append({'outcome':'Forged'}))
                corrupt('max_cost',lambda x:x['summary'].update(maxCost=999))
                for label,bad in attacks:
                    mut[label+'_attempted']+=1;mut[label+'_rejected']+=not verify(m,bad)
                changed=copy.deepcopy(m);changed['rewards']['goal']=str(F(changed['rewards']['goal'])+1)
                mut['input_replay_attempted']+=1;mut['input_replay_rejected']+=not verify(changed,cert)
        objective_disagreements+=any(summary[('goal-first',s)]!=summary[('utility-first',s)] for s in (False,True))
        safe_disagreements+=any(summary[(o,False)]!=summary[(o,True)] for o in ('goal-first','utility-first'))
    controls=invalid_models();reject=sum(reason(x)['decision']=='abstain' for x in controls)
    g=grid();s=stress()
    assert len(inventory)==WORLDS and reject==len(controls)
    assert all(v==mut[k.replace('_attempted','_rejected')] for k,v in mut.items() if k.endswith('_attempted'))
    return dict(schema='xsus-finite-policy-v1',seed=SEED,worlds=WORLDS,inventorySha256=checksum(sorted(inventory)),
                dataset='original synthetic finite fully observed transition models',families=dict(families),modes={k:dict(v) for k,v in modes.items()},
                bellman_rows=total_rows,alternatives=total_options,distinct_root_action_distributions=total_trees,
                objective_disagreement_worlds=objective_disagreements,hazard_constraint_disagreement_worlds=safe_disagreements,
                tied_initial_cases=ties,contingent_reachable_cases=contingent,grid={'passed':g,'total':100},
                mutation_checks=dict(mut),invalid_controls={'passed':reject,'total':len(controls)},stress=s,
                failures=[],training_records=0,productionReady=False,sourceTruthVerified=False,actionsExecuted=False),samples

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    report,samples=evaluate();args.output.mkdir(parents=True,exist_ok=True)
    (args.output/'comparison-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
    (args.output/'sample-certificates.json').write_text(json.dumps(samples,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
    print(json.dumps(report,indent=2,ensure_ascii=False,sort_keys=True))
if __name__=='__main__':main()
