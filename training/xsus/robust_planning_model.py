"""Finite horizon planning with independently varying transition intervals."""
from fractions import Fraction as F
from itertools import product
from functools import lru_cache
import planning_model as base
from formalization_model import require, digest
from probabilistic_model import exact

LIMIT = base.MAX_WORK


def compile_input(model):
    """Validate the VIII.39 structure and bind all original probability bounds."""
    require(type(model) is dict and type(model['states']) is list and
            1 <= len(model['states']) <= base.MAX_STATES, 'states')
    states, boxes = [], {}
    for state in model['states']:
        base.fields(state, ('id','kind','actions'))
        sid = base.ident(state['id'])
        require(type(state['actions']) is list and len(state['actions']) <= base.MAX_ACTIONS, 'actions')
        actions = []
        for action in state['actions']:
            base.fields(action, ('id','cost','outcomes'))
            aid = base.ident(action['id'])
            outs = action['outcomes']
            require(type(outs) is list and 1 <= len(outs) <= base.MAX_OUTCOMES, 'outcomes')
            bounds = []
            for item in outs:
                base.fields(item, ('state','probability'))
                prob = item['probability']
                if type(prob) is str:
                    prob = [prob, prob]
                require(type(prob) is list and len(prob)==2, 'interval')
                lo, hi = (base.rational(x, True) for x in prob)
                require(lo <= hi, 'reversed interval')
                bounds.append((base.ident(item['state']), lo, hi))
            require(sum(x[1] for x in bounds) <= 1 <= sum(x[2] for x in bounds), 'empty simplex')
            boxes[sid,aid] = tuple(sorted(bounds))
            # Uniform weights validate only the graph schema. The solver always
            # reads the original bounds, including impossible destinations.
            actions.append(dict(action, outcomes=[dict(state=d, probability=str(F(1,len(outs))))
                                                  for d,_,_ in bounds]))
        states.append(dict(state, actions=actions))
    p = base.compile_input(dict(model, states=states))
    formal = digest([p.formal_sha256, [[s,a,[[d,str(l),str(h)] for d,l,h in box]]
                                       for (s,a),box in sorted(boxes.items())]])
    return p, boxes, formal


def fill(box, keys, work):
    """Fill remaining mass in ascending order of successor preference."""
    work.charge(len(box))
    weights = [lo for _,lo,_ in box]
    rest = 1-sum(weights)
    for i in sorted(range(len(box)), key=keys.__getitem__):
        delta = min(rest, box[i][2]-weights[i])
        weights[i] += delta
        rest -= delta
    require(rest==0, 'mass')
    return tuple(weights)


def vertices(box, work):
    """At a vertex at most one coordinate can be strictly between bounds."""
    points = set()
    for free in range(len(box)):
        choices = [(F(0),) if i==free else tuple(sorted({lo,hi}))
                   for i,(_,lo,hi) in enumerate(box)]
        for vals in product(*choices):
            work.charge()
            q = 1-sum(vals)
            if box[free][1] <= q <= box[free][2]:
                points.add(vals[:free]+(q,)+vals[free+1:])
    require(points, 'no vertex')
    return tuple(sorted(points))


def advance(values, weights, cost):
    g,h,u,c,n = (sum(w*v[i] for w,v in zip(weights,values)) for i in range(5))
    return g,h,u-cost,c+cost,n+1


def solve(p, boxes, work):
    table = {}
    for t in range(p.horizon+1):
        for b in range(p.budget+1):
            for state in p.states:
                work.charge()
                key = state.id,t,b
                kind,v = base.terminal(p,state,t,b)
                if kind:
                    table[key] = (kind,v,[],[])
                    continue
                choices, records = {}, []
                for action in state.actions:
                    record = dict(action=action.id,status='over-budget',metrics=None,witness=None)
                    records.append(record)
                    if action.cost>b:
                        continue
                    box = boxes[state.id,action.id]
                    children = [table[d,t-1,b-action.cost][1] for d,_,_ in box]
                    slack = 1-sum(lo for _,lo,_ in box)
                    if any(v is None and min(hi,lo+slack)>0
                           for v,(_,lo,hi) in zip(children,box)):
                        record['status']='unsafe-successor'
                        continue
                    children = [x or (F(0),)*5 for x in children]
                    weights = fill(box,[base.score(x,p.objective) for x in children],work)
                    value = advance(children,weights,action.cost)
                    record.update(status='feasible',metrics=base.encoded(value),
                                  witness={d:str(q) for (d,_,_),q in zip(box,weights)})
                    choices[action.id]=value
                if choices:
                    best = max(choices.values(),key=lambda x:base.score(x,p.objective))
                    ties = [a for a,x in choices.items() if x==best]
                    table[key] = ('decision',best,ties,records)
                else:
                    table[key] = ('no-safe-policy',None,[],records)
    return table


def replay(p, boxes, work):
    """Independent exhaustive vertex backup with memoized recursive evaluation."""
    states = {s.id:s for s in p.states}

    @lru_cache(None)
    def points(s,a):
        return vertices(boxes[s,a],work)

    def preference(v):
        g,h,u,c,n = v
        return (g,-h,u,-c,-n) if p.objective=='goal-first' else (u,-h,g,-c,-n)

    @lru_cache(None)
    def visit(s,t,b):
        work.charge()
        state = states[s]
        if state.kind=='hazard' and p.avoid_hazards:
            return 'forbidden-hazard',None,[],[]
        if state.kind!='active' or not t or all(a.cost>b for a in state.actions):
            k = state.kind if state.kind!='active' else ('timeout' if not t else 'dead-end')
            return k,(F(k=='goal'),F(k=='hazard'),p.rewards.get(k,p.rewards['failure']),F(0),F(0)),[],[]
        records, candidates = [], {}
        for a in state.actions:
            status, value, witness = 'over-budget',None,None
            if a.cost<=b:
                box = boxes[s,a.id]
                vectors = [visit(d,t-1,b-a.cost)[1] for d,_,_ in box]
                outcomes = []
                for weights in points(s,a.id):
                    work.charge(len(box))
                    if any(q and v is None for q,v in zip(weights,vectors)):
                        status='unsafe-successor'
                        break
                    total = [F(0),F(0),F(-a.cost),F(a.cost),F(1)]
                    for q,v in zip(weights,vectors):
                        if q:
                            for i,x in enumerate(v):
                                total[i] += q*x
                    outcomes.append((tuple(total),weights))
                else:
                    # Prefer larger mass on the first symbolic ID for equal values.
                    value, weights = min(outcomes,key=lambda x:(preference(x[0]),tuple(-q for q in x[1])))
                    witness = {d:str(q) for (d,_,_),q in zip(box,weights)}
                    status='feasible'
                    candidates[a.id]=value
            records.append(dict(action=a.id,status=status,metrics=base.encoded(value),witness=witness))
        if not candidates:
            return 'no-safe-policy',None,[],records
        winners = [a for a,v in candidates.items() if all(preference(v)>=preference(z) for z in candidates.values())]
        return 'decision',candidates[winners[0]],winners,records

    return {(s.id,t,b):visit(s.id,t,b) for t in range(p.horizon+1)
            for b in range(p.budget+1) for s in p.states}


def certificate(model,p,boxes,formal,table):
    rows = [base.row(s,t,b,status,v,records,ties)
            for (s,t,b),(status,v,ties,records) in table.items()]
    root = table[p.initial,p.horizon,p.budget]
    # Include every reachable branch, even branches assigned zero by the
    # least favourable distribution when their allowed mass is positive.
    states = {s.id:s for s in p.states}
    pending = [(p.initial,p.horizon,p.budget)]
    seen,policy = set(),[]
    while pending:
        key = pending.pop()
        if key in seen:
            continue
        seen.add(key)
        s,t,b = key
        status,v,ties,records = table[key]
        if status!='decision':
            continue
        a = next(a for a in states[s].actions if a.id==ties[0])
        box = boxes[s,a.id]
        rest = 1-sum(l for _,l,_ in box)
        possible = [d for d,l,h in box if h>0 and l+rest>0]
        policy.append(dict(state=s,remainingSteps=t,remainingBudget=b,selectedAction=a.id,
                           optimalActions=ties,possibleSuccessors=possible))
        pending.extend((d,t-1,b-a.cost) for d in reversed(possible))
    return dict(schema='xsus-rectangular-policy-v1',inputSha256=digest(model),formalSha256=formal,
                rows=rows,summary=dict(feasible=root[1] is not None,objective=p.objective,
                worstCaseMetrics=base.encoded(root[1]),optimalActions=root[2],policy=policy))


ERRORS = (ValueError,TypeError,KeyError,AttributeError,RecursionError,OverflowError,ZeroDivisionError)


def verify(model,cert,budget=LIMIT):
    try:
        p,boxes,formal = compile_input(model)
        table = replay(p,boxes,base.Work(budget))
        return exact(cert,certificate(model,p,boxes,formal,table))
    except ERRORS:
        return False


def reason(model,inference_budget=LIMIT,verification_budget=LIMIT):
    flags = dict(experimental=True,productionReady=False,actionsExecuted=False,
                 sourceTruthVerified=False,uncertainty='independent-per-visit')
    try:
        work = base.Work(inference_budget)
        base.Work(verification_budget)
        p,boxes,formal = compile_input(model)
        cert = certificate(model,p,boxes,formal,solve(p,boxes,work))
        if not verify(model,cert,verification_budget):
            return dict(flags,decision='abstain',summary=None,reason='unverified-or-verifier-budget')
        summary = cert['summary']
        return dict(flags,decision='verified-robust-policy' if summary['feasible'] else 'verified-no-safe-policy',
                    certificate=cert,summary=summary)
    except base.WorkLimit:
        return dict(flags,decision='abstain',summary=None,reason='inference-work-budget')
    except ERRORS:
        return dict(flags,decision='abstain',summary=None,reason='invalid-model-or-budget')
