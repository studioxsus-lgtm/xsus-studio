"""Finite-horizon stochastic policy planning over a declared, fully observed MDP.

Exact Bellman certificates, integer pathwise budget, optional zero-hazard
constraint, two explicit lexicographic objectives, independent verifier.
No action execution, learned transition probabilities or real-world claims.
"""
from collections import defaultdict
from dataclasses import dataclass
from fractions import Fraction as F
from math import lcm
import re
from formalization_model import require, digest
from probabilistic_model import exact

MAX_STATES=16
MAX_ACTIONS=6
MAX_OUTCOMES=8
MAX_HORIZON=8
MAX_BUDGET=24
MAX_WORK=2_000_000
KINDS=('active','goal','hazard','failure')
KEYS=('goalProbability','hazardProbability','netUtility','expectedCost','expectedSteps')
TERMINAL=('goal','hazard','failure','timeout','dead-end')

class WorkLimit(ValueError):pass

class Work:
    def __init__(self,n):
        require(type(n) is int and 0<=n<=MAX_WORK,'Work budget')
        self.left=n;self.used=0
    def charge(self,n=1):
        self.left-=n;self.used+=n
        if self.left<0:raise WorkLimit('Work limit')

def fields(x,names):
    require(type(x) is dict and set(x)==set(names),'Unexpected fields')
def ident(x):
    require(type(x) is str and re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{0,31}',x) is not None,'Symbolic identifier')
    return x
def integer(x,lo,hi):
    require(type(x) is int and lo<=x<=hi,'Integer bounds')
    return x
def rational(x,prob=False):
    require(type(x) is str and re.fullmatch(r'-?(0|[1-9][0-9]{0,5})(/[1-9][0-9]{0,3})?',x) is not None,'Rational syntax')
    n,d=map(int,x.split('/')) if '/' in x else (int(x),1)
    require(abs(n)<=100000 and d<=1000,'Rational bounds')
    require(not prob or 0<=n<=d,'Probability bounds')
    return F(n,d)

@dataclass(frozen=True)
class Action:
    id:str
    cost:int
    outcomes:tuple

@dataclass(frozen=True)
class State:
    id:str
    kind:str
    actions:tuple

@dataclass(frozen=True)
class Problem:
    states:tuple
    initial:str
    horizon:int
    budget:int
    objective:str
    avoid_hazards:bool
    rewards:dict
    input_sha256:str
    formal_sha256:str

def compile_input(model):
    fields(model,('states','initial','horizon','budget','objective','avoidHazards','rewards'))
    h=integer(model['horizon'],0,MAX_HORIZON);b=integer(model['budget'],0,MAX_BUDGET)
    require(model['objective'] in ('goal-first','utility-first'),'Objective')
    require(type(model['avoidHazards']) is bool,'Hazard flag')
    fields(model['rewards'],('goal','hazard','failure'))
    rewards={k:rational(v) for k,v in model['rewards'].items()}
    raw=model['states'];require(type(raw) is list and 1<=len(raw)<=MAX_STATES,'State bounds')
    ids=set();states=[]
    for item in raw:
        fields(item,('id','kind','actions'));sid=ident(item['id']);kind=item['kind']
        require(sid not in ids,'Duplicate state');ids.add(sid)
        require(kind in KINDS,'State kind')
        acts=item['actions'];require(type(acts) is list and len(acts)<=MAX_ACTIONS,'Action bounds')
        require(kind=='active' or not acts,'Terminal states cannot have actions')
        aids=set();actions=[]
        for a in acts:
            fields(a,('id','cost','outcomes'));aid=ident(a['id']);cost=integer(a['cost'],0,MAX_BUDGET)
            require(aid not in aids,'Duplicate action');aids.add(aid)
            outs=a['outcomes'];require(type(outs) is list and 1<=len(outs)<=MAX_OUTCOMES,'Outcome bounds')
            seen=set();parsed=[]
            for o in outs:
                fields(o,('state','probability'));t=ident(o['state']);q=rational(o['probability'],True)
                require(t not in seen,'Duplicate outcome');seen.add(t)
                require(q>0,'Zero probability outcome; omit it')
                parsed.append((t,q))
            require(sum(q for _,q in parsed)==1,'Transition probabilities must sum to one')
            actions.append(Action(aid,cost,tuple(sorted(parsed))))
        states.append(State(sid,kind,tuple(sorted(actions,key=lambda a:a.id))))
    initial=ident(model['initial']);require(initial in ids,'Unknown initial state')
    require(all(t in ids for s in states for a in s.actions for t,_ in a.outcomes),'Unknown destination')
    states=tuple(sorted(states,key=lambda s:s.id))
    ir=dict(states=[dict(id=s.id,kind=s.kind,actions=[dict(id=a.id,cost=a.cost,outcomes=[[t,str(q)] for t,q in a.outcomes]) for a in s.actions]) for s in states],
            initial=initial,horizon=h,budget=b,objective=model['objective'],avoidHazards=model['avoidHazards'],
            rewards={k:str(v) for k,v in rewards.items()})
    return Problem(states,initial,h,b,model['objective'],model['avoidHazards'],rewards,digest(model),digest(ir))

def encoded(v):
    return None if v is None else dict(zip(KEYS,map(str,v)))

def score(v,objective):
    g,h,u,c,s=v
    return (g,-h,u,-c,-s) if objective=='goal-first' else (u,-h,g,-c,-s)

def terminal(p,s,t,b):
    if s.kind=='hazard' and p.avoid_hazards:return 'forbidden-hazard',None
    if s.kind!='active':kind=s.kind
    elif t==0:kind='timeout'
    elif not any(a.cost<=b for a in s.actions):kind='dead-end'
    else:return None,None
    return kind,(F(kind=='goal'),F(kind=='hazard'),p.rewards.get(kind,p.rewards['failure']),F(0),F(0))

def row(s,t,b,status,value,alternatives=(),best=()):
    return dict(state=s,remainingSteps=t,remainingBudget=b,status=status,metrics=encoded(value),
                alternatives=list(alternatives),optimalActions=list(best),selectedAction=best[0] if best else None)

def forward(p,table,work):
    root=(p.initial,p.horizon,p.budget)
    if table[root]['metrics'] is None:
        return dict(feasible=False,metrics=None,policy=[],terminalDistribution=[],maxCost=None,maxSteps=None)
    states={s.id:s for s in p.states};front={root:F(1)};terminal_mass=defaultdict(F);policy=[]
    while front:
        nxt=defaultdict(F)
        for key,mass in sorted(front.items()):
            work.charge();state,t,b=key;r=table[key]
            if r['status']!='decision':
                require(r['status'] in TERMINAL,'Selected infeasible state')
                terminal_mass[(r['status'],p.budget-b,p.horizon-t)]+=mass
                continue
            policy.append(dict(state=state,remainingSteps=t,remainingBudget=b,reachProbability=str(mass),
                               optimalActions=r['optimalActions'],selectedAction=r['selectedAction']))
            a=next(x for x in states[state].actions if x.id==r['selectedAction'])
            for dest,q in a.outcomes:
                work.charge();nxt[(dest,t-1,b-a.cost)]+=mass*q
        front=nxt
    require(sum(terminal_mass.values())==1,'Policy mass conservation')
    return dict(feasible=True,metrics=table[root]['metrics'],policy=sorted(policy,key=lambda r:(-r['remainingSteps'],r['remainingBudget'],r['state'])),
                terminalDistribution=[dict(outcome=k,cost=c,steps=t,probability=str(m)) for (k,c,t),m in sorted(terminal_mass.items())],
                maxCost=max(c for _,c,_ in terminal_mass),maxSteps=max(t for _,_,t in terminal_mass))

def infer(p,work):
    vals={};table={}
    for t in range(p.horizon+1):
        for b in range(p.budget+1):
            for s in p.states:
                work.charge();key=(s.id,t,b);kind,v=terminal(p,s,t,b)
                if kind:
                    vals[key]=v;table[key]=row(s.id,t,b,kind,v);continue
                choices=[];alternatives=[]
                for a in s.actions:
                    work.charge()
                    if a.cost>b:
                        alternatives.append(dict(action=a.id,status='over-budget',metrics=None));continue
                    children=[(q,vals[(dst,t-1,b-a.cost)]) for dst,q in a.outcomes];work.charge(len(children))
                    if any(v is None for _,v in children):
                        alternatives.append(dict(action=a.id,status='unsafe-successor',metrics=None));continue
                    expected=tuple(sum((q*v[i] for q,v in children),F(0)) for i in range(5))
                    g,h,u,c,steps=expected;value=(g,h,u-a.cost,c+a.cost,steps+1)
                    alternatives.append(dict(action=a.id,status='feasible',metrics=encoded(value)));choices.append((a.id,value))
                if not choices:
                    vals[key]=None;table[key]=row(s.id,t,b,'no-safe-policy',None,alternatives);continue
                best_score=max(score(v,p.objective) for _,v in choices);ties=[(a,v) for a,v in choices if score(v,p.objective)==best_score]
                best=tuple(a for a,_ in ties);v=ties[0][1];vals[key]=v
                table[key]=row(s.id,t,b,'decision',v,alternatives,best)
    summary=forward(p,table,work)
    return dict(schema='xsus-finite-policy-v1',inputSha256=p.input_sha256,formalSha256=p.formal_sha256,
                rows=list(table.values()),summary=summary)

def verify(model,certificate,budget=MAX_WORK):
    """Independently verify every Bellman row, and replay the selected policy
    backwards as terminal outcome distributions. Uses integer common-denominator
    mixing and pairwise lexicographic comparisons, not solver routines."""
    try:
        p=compile_input(model);work=Work(budget);c=certificate
        fields(c,('schema','inputSha256','formalSha256','rows','summary'))
        require(c['schema']=='xsus-finite-policy-v1' and c['inputSha256']==p.input_sha256 and c['formalSha256']==p.formal_sha256,'Certificate identity')
        require(type(c['rows']) is list and len(c['rows'])==len(p.states)*(p.horizon+1)*(p.budget+1),'Rows count')
        states={s.id:s for s in p.states};V={};R={};D={};cursor=iter(c['rows'])
        def rank(v):
            # All coordinates are additive or expectations; lex ties must preserve all metrics.
            g,h,u,c,steps=v
            return (-g,h,-u,c,steps) if p.objective=='goal-first' else (-u,h,-g,c,steps)
        def pack(v):
            if v is None:return None
            return {k:str(v[i]) for i,k in enumerate(KEYS)}
        for t in range(p.horizon+1):
            for b in range(p.budget+1):
                for sid,s in states.items():
                    work.charge();key=(sid,t,b);altern=[];ties=[];selected=None;v=None;dist=None
                    affordable=[a for a in s.actions if a.cost<=b]
                    if s.kind=='hazard' and p.avoid_hazards:status='forbidden-hazard'
                    elif s.kind!='active' or t==0 or not affordable:
                        status=s.kind if s.kind!='active' else ('timeout' if t==0 else 'dead-end')
                        v=(F(int(status=='goal')),F(int(status=='hazard')),p.rewards[status if status in p.rewards else 'failure'],F(0),F(0))
                        dist={(status,0,0):F(1)}
                    else:
                        candidates={}
                        for a in s.actions:
                            work.charge();status='over-budget';av=None
                            if a.cost<=b:
                                children=[(dst,q,V[(dst,t-1,b-a.cost)]) for dst,q in a.outcomes];work.charge(len(children))
                                status='unsafe-successor'
                                if all(z is not None for _,_,z in children):
                                    den=lcm(*(q.denominator for _,q,_ in children))
                                    # Independent exact mixture with integer numerator weights.
                                    totals=[sum((q.numerator*(den//q.denominator)*z[i] for _,q,z in children),F(0))/den for i in range(5)]
                                    totals[2]-=a.cost;totals[3]+=a.cost;totals[4]+=1
                                    av=tuple(totals);candidates[a.id]=av;status='feasible'
                            altern.append(dict(action=a.id,status=status,metrics=pack(av)))
                        if not candidates:status='no-safe-policy'
                        else:
                            status='decision'
                            ties=[a for a,u in candidates.items() if not any(rank(w)<rank(u) for w in candidates.values())]
                            selected=ties[0];v=candidates[selected];dist=defaultdict(F)
                            a=next(a for a in affordable if a.id==selected)
                            for dst,q in a.outcomes:
                                for (kind,cost,steps),mass in D[(dst,t-1,b-a.cost)].items():
                                    work.charge();dist[(kind,cost+a.cost,steps+1)]+=q*mass
                    expected=dict(state=sid,remainingSteps=t,remainingBudget=b,status=status,metrics=pack(v),
                                  alternatives=altern,optimalActions=ties,selectedAction=selected)
                    require(exact(next(cursor),expected),'Bellman row mismatch')
                    V[key]=v;R[key]=expected;D[key]=dist
                    if dist is not None:
                        require(sum(dist.values())==1,'Distribution mass')
                        # Independent terminal-path accounting for all feasible rows.
                        g=sum(m for (k,_,_),m in dist.items() if k=='goal')
                        hazard=sum(m for (k,_,_),m in dist.items() if k=='hazard')
                        cost=sum(c*m for (_,c,_),m in dist.items())
                        steps=sum(n*m for (_,_,n),m in dist.items())
                        util=sum((p.rewards.get(k,p.rewards['failure'])-c)*m for (k,c,_),m in dist.items())
                        work.charge(len(dist))
                        require((g,hazard,util,cost,steps)==v,'Terminal accounting mismatch')
                        require(all(c<=b and n<=t for _,c,n in dist),'Path constraint')
                        require(not p.avoid_hazards or hazard==0,'Hazard constraint')
        root=(p.initial,p.horizon,p.budget);dist=D[root]
        if dist is None:summary=dict(feasible=False,metrics=None,policy=[],terminalDistribution=[],maxCost=None,maxSteps=None)
        else:
            # Compute reachable decision probabilities in topological order,
            # accumulating incoming flow rather than solver's frontier batches.
            arrivals=defaultdict(F,{root:F(1)});policy=[]
            for t in range(p.horizon,-1,-1):
                for b in range(p.budget+1):
                    for sid,s in states.items():
                        key=(sid,t,b);mass=arrivals[key];work.charge()
                        if not mass or R[key]['status']!='decision':continue
                        r=R[key];policy.append(dict(state=sid,remainingSteps=t,remainingBudget=b,reachProbability=str(mass),
                                    optimalActions=r['optimalActions'],selectedAction=r['selectedAction']))
                        a=next(a for a in s.actions if a.id==r['selectedAction'])
                        for dst,q in a.outcomes:
                            work.charge();arrivals[(dst,t-1,b-a.cost)]+=q*mass
            summary=dict(feasible=True,metrics=pack(V[root]),policy=policy,
                         terminalDistribution=[dict(outcome=k,cost=c,steps=n,probability=str(m)) for (k,c,n),m in sorted(dist.items())],
                         maxCost=max(c for _,c,_ in dist),maxSteps=max(n for _,_,n in dist))
        require(exact(c['summary'],summary),'Policy summary mismatch')
        return True
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError,ZeroDivisionError,StopIteration,OverflowError):return False

def reason(model,inference_budget=MAX_WORK,verification_budget=MAX_WORK):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False,modelAssumed=True,
              probabilitiesAssumed=True,preferencesAssumed=True,actionsExecuted=False)
    try:
        p=compile_input(model);work=Work(inference_budget);Work(verification_budget)
        cert=infer(p,work)
        if not verify(model,cert,verification_budget):
            return dict(**base,decision='abstain',reason='unverified-certificate-or-verifier-budget',summary=None)
        summary=cert['summary']
        return dict(**base,decision='verified-conditional-policy' if summary['feasible'] else 'verified-no-safe-policy',
                    reason='relative-to-declared-transition-model-and-objective',summary=summary,certificate=cert,
                    stats={'bellmanRows':len(cert['rows']),'inferenceWorkUnits':work.used})
    except WorkLimit:return dict(**base,decision='abstain',reason='inference-work-budget',summary=None)
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError,ZeroDivisionError,OverflowError):
        return dict(**base,decision='abstain',reason='unsupported-input-or-bounds',summary=None)
