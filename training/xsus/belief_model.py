"""Finite hidden-state planning with observed signals and terminal decisions."""
from fractions import Fraction as F
from collections import defaultdict
from formalization_model import digest, require
from planning_model import fields, ident, integer, rational, Work, WorkLimit
from probabilistic_model import exact

LIMIT = 250000
MAX_NODES = 4096
ERRORS = (ValueError, KeyError, TypeError, RecursionError, ZeroDivisionError, AttributeError)


def compile_input(m):
    fields(m, ('prior','actions','decisions','horizon','budget'))
    integer(m['horizon'],0,6)
    integer(m['budget'],0,24)
    for k in ('prior','actions','decisions'):
        require(type(m[k]) is dict and (0 if k=='actions' else 1)<=len(m[k])<=8,k)
        for name in m[k]:
            ident(name)
    require(not set(m['actions']).intersection(m['decisions']),'ambiguous choice')
    states=sorted(m['prior'])
    prior=tuple(rational(m['prior'][s],True) for s in states)
    require(sum(prior)==1,'prior mass')
    decisions={}
    for name,pay in sorted(m['decisions'].items()):
        fields(pay,states)
        decisions[name]=tuple(rational(pay[s]) for s in states)
    actions={}
    for name,a in sorted(m['actions'].items()):
        fields(a,('cost','kernel'))
        cost=integer(a['cost'],0,24)
        fields(a['kernel'],states)
        rows=[]
        for s in states:
            row=a['kernel'][s]
            require(type(row) is list and 1<=len(row)<=12,'kernel size')
            terms={}
            for e in row:
                fields(e,('next','signal','probability'))
                dest=states.index(ident(e['next']))
                key=ident(e['signal']),dest
                q=rational(e['probability'],True)
                require(q>0 and key not in terms,'duplicate or zero event')
                terms[key]=q
            require(sum(terms.values())==1,'kernel mass')
            rows.append(tuple((z,j,q) for (z,j),q in sorted(terms.items())))
        actions[name]=cost,rows
    return states,prior,decisions,actions


def predict(belief,rows,work):
    joint=defaultdict(lambda:[F(0)]*len(belief))
    for p,row in zip(belief,rows):
        work.charge(len(row))
        if p:
            for z,j,q in row:
                joint[z][j]+=p*q
    return {z:(sum(v),tuple(x/sum(v) for x in v)) for z,v in sorted(joint.items())}


def infer(m,work):
    states,prior,decisions,actions=compile_input(m)
    nodes=[]

    def visit(b,t,budget):
        work.charge()
        if len(nodes)>=MAX_NODES:
            raise WorkLimit('node limit')
        i=len(nodes)
        nodes.append(None)
        values={a:sum(p*r for p,r in zip(b,v)) for a,v in decisions.items()}
        branches={}
        for name,(cost,rows) in actions.items():
            if not t or cost>budget:
                continue
            values[name]=F(-cost)
            branches[name]={}
            for z,(mass,posterior) in predict(b,rows,work).items():
                child,value=visit(posterior,t-1,budget-cost)
                values[name]+=mass*value
                branches[name][z]=dict(probability=str(mass),child=child)
        optimum=max(values.values())
        # Prefer an immediate decision on exact ties, then symbolic order.
        winners=[k for k,v in values.items() if v==optimum]
        nodes[i]=dict(belief=dict(zip(states,map(str,b))),remainingSteps=t,remainingBudget=budget,
                      values={k:str(v) for k,v in values.items()},branches=branches,
                      optimalChoices=winners,selected=winners[0],value=str(optimum))
        return i,optimum

    visit(prior,m['horizon'],m['budget'])
    return dict(schema='xsus-belief-v1',inputSha256=digest(m),nodes=nodes)


def verify(m,cert,budget=LIMIT):
    """Rebuild path masses forward and conditional policy payoff vectors backward."""
    try:
        work=Work(budget)
        states,prior,decisions,actions=compile_input(m)
        fields(cert,('schema','inputSha256','nodes'))
        require(cert['schema']=='xsus-belief-v1' and cert['inputSha256']==digest(m),'identity')
        nodes=cert['nodes']
        require(type(nodes) is list and 1<=len(nodes)<=MAX_NODES,'nodes')
        cursor=0

        def check(path,t,b):
            nonlocal cursor
            work.charge()
            require(cursor<len(nodes),'missing row')
            node=nodes[cursor]
            cursor+=1
            total=sum(path)
            vectors=dict(decisions)
            branches={}
            for a,(cost,rows) in actions.items():
                if t==0 or b<cost:
                    continue
                masses={}
                for i,row in enumerate(rows):
                    work.charge(len(row))
                    for z,j,q in row:
                        if path[i]:
                            masses.setdefault(z,[F(0)]*len(states))[j]+=path[i]*q
                require(sum(map(sum,masses.values()))==total,'mass conservation')
                vectors[a]=[F(-cost)]*len(states)
                branches[a]={}
                for z,child in sorted(masses.items()):
                    branches[a][z]=dict(child=cursor,probability=str(sum(child)/total))
                    alpha=check(child,t-1,b-cost)
                    for i,row in enumerate(rows):
                        work.charge(len(row))
                        if path[i]:
                            vectors[a][i]+=sum(q*alpha[j] for signal,j,q in row if signal==z)
            scores={k:sum(path[i]*v[i] for i in range(len(path)))/total for k,v in vectors.items()}
            ties=[k for k,v in scores.items() if all(v>=x for x in scores.values())]
            best=ties[0]
            expected=dict(belief={s:str(path[i]/total) for i,s in enumerate(states)},
                          remainingSteps=t,remainingBudget=b,branches=branches,
                          values={k:str(x) for k,x in scores.items()},optimalChoices=ties,
                          selected=best,value=str(scores[best]))
            require(exact(node,expected),'invalid policy')
            return vectors[best]

        check(prior,m['horizon'],m['budget'])
        return cursor==len(nodes)
    except ERRORS:
        return False


def reason(m,inference_budget=LIMIT,verification_budget=LIMIT):
    flags=dict(experimental=True,productionReady=False,actionsExecuted=False,sourceTruthVerified=False)
    try:
        integer(inference_budget,0,LIMIT)
        integer(verification_budget,0,LIMIT)
        cert=infer(m,Work(inference_budget))
        if not verify(m,cert,verification_budget):
            return dict(flags,decision='abstain',reason='verification-failed-or-budget')
        first=cert['nodes'][0]
        return dict(flags,decision='verified-conditional-policy',expectedNetUtility=first['value'],
                    selected=first['selected'],optimalChoices=first['optimalChoices'],certificate=cert)
    except WorkLimit:
        return dict(flags,decision='abstain',reason='inference-limit')
    except ERRORS:
        return dict(flags,decision='abstain',reason='invalid-model-or-budget')


def follow(m,cert,signals):
    """Read the certified policy along a sequence of observed signals."""
    require(verify(m,cert),'invalid certificate')
    require(type(signals) is list and len(signals)<=m['horizon'],'signal history')
    node=cert['nodes'][0]
    for z in signals:
        options=node['branches'].get(node['selected'],{})
        require(ident(z) in options,'impossible signal or finished decision')
        node=cert['nodes'][options[z]['child']]
    return {k:node[k] for k in ('belief','selected','value','remainingBudget','remainingSteps')}
