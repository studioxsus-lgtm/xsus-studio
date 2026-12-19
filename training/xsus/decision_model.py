"""Experimental robust decision analysis over declared finite probabilistic SCMs.

Additive exact rational utilities, explicit action costs, robust chance/cost
constraints, maximin and minimax regret. No action execution, preference
learning, real-world calibration or safety claim. All choices remain conditional
on supplied model, priors, observations, utility and constraint assumptions.
"""
from dataclasses import dataclass
from fractions import Fraction
from math import prod
import re
from formalization_model import require, digest
from counterfactual_model import (
    compile_input as compile_source, infer as infer_source, verify as verify_source,
    evaluate_expr, identifier, Work, WorkLimit,
)
from probabilistic_model import (
    compile_input as compile_probability, encoded_priors, parameter_corners, rational, exact,
)

MAX_ACTIONS=8
MAX_OBJECTIVES=4
MAX_CONSTRAINTS=3
MAX_PAYOFF=1_000_000
MAX_DENOMINATOR=10_000
MAX_ACTION_SOURCE_WORK=1_000_000
MAX_DECISION_WORK=4_000_000

def payoff(value,nonnegative=False):
    require(type(value) is str and bool(re.fullmatch(r'-?(?:0|[1-9][0-9]{0,6})(?:/[1-9][0-9]{0,4})?',value)),'Rational utility syntax')
    a,b=map(int,value.split('/')) if '/' in value else (int(value),1)
    require(abs(a)<=MAX_PAYOFF and 1<=b<=MAX_DENOMINATOR,'Utility bounds')
    q=Fraction(a,b)
    require(not nonnegative or q>=0,'Negative cost or budget')
    return q

@dataclass(frozen=True)
class Problem:
    base:object
    objectives:tuple
    constraints:tuple
    actions:tuple
    cost_budget:object
    formal_sha256:str
    input_sha256:str

def compile_input(model,priors,observations,actions,objectives,constraints,cost_budget=None,language='auto'):
    require(type(actions) is list and 1<=len(actions)<=MAX_ACTIONS,'Action bounds')
    require(type(objectives) is list and 1<=len(objectives)<=MAX_OBJECTIVES,'Objective bounds')
    require(type(constraints) is list and 0<=len(constraints)<=MAX_CONSTRAINTS,'Constraint bounds')
    objective_items=[]
    for item in objectives:
        require(type(item) is dict and set(item)=={'query','whenTrue','whenFalse'},'Objective fields')
        yes=payoff(item['whenTrue']);no=payoff(item['whenFalse'])
        problem=compile_source(model,observations,'',item['query'],language)
        objective_items.append((problem.query,yes,no))
    anchor=objectives[0]['query']
    base=compile_probability(model,priors,observations,'',anchor,language)
    constraint_items=[]
    for item in constraints:
        require(type(item) is dict and set(item)=={'query','maxProbability'},'Constraint fields')
        cap=rational(item['maxProbability'])
        problem=compile_source(model,observations,'',item['query'],language)
        constraint_items.append((problem.query,cap))
    action_items=[];seen=set()
    for item in actions:
        require(type(item) is dict and set(item)=={'name','interventions','cost'},'Action fields')
        require(type(item['name']) is str,'Action name')
        n=identifier(item['name']);cost=payoff(item['cost'],True)
        require(n not in seen,'Duplicate action name');seen.add(n)
        problem=compile_source(model,observations,item['interventions'],anchor,language)
        action_items.append((n,cost,problem,item['interventions']))
    ordered=tuple(sorted(action_items,key=lambda x:x[0]))
    budget=None if cost_budget is None else payoff(cost_budget,True)
    ir=(base.source.inputs,base.source.equations,base.source.observations,encoded_priors(base.priors),
        [(q,str(y),str(n)) for q,y,n in objective_items],[(q,str(b)) for q,b in constraint_items],
        [(name,str(cost),p.interventions) for name,cost,p,_ in ordered],None if budget is None else str(budget))
    return Problem(base,tuple(objective_items),tuple(constraint_items),ordered,budget,digest(ir),
                   digest((model,priors,observations,actions,objectives,constraints,cost_budget,language)))

def action_settings(p):
    return [dict(name=name,cost=str(cost),interventions=[list(x) for x in source.interventions]) for name,cost,source,_ in p.actions]

def range_of(values):
    return dict(lower=str(min(values)),upper=str(max(values)))

def compute_summary(p,corners):
    valid=[c for c in corners if Fraction(c['evidenceMass'])>0]
    if not valid:return None
    names=[x[0] for x in p.actions]
    values={n:[] for n in names};risk={n:[[] for _ in p.constraints] for n in names}
    for c in valid:
        for record in c['actions']:
            name=record['name'];values[name].append(Fraction(record['expectedUtility']))
            for i,z in enumerate(record['riskProbabilities']):risk[name][i].append(Fraction(z))
    feasible=[];infos={}
    for name,cost,_,_ in p.actions:
        violations=[]
        if p.cost_budget is not None and cost>p.cost_budget:violations.append('cost-budget')
        for i,(_,cap) in enumerate(p.constraints):
            if max(risk[name][i])>cap:violations.append('risk-'+str(i+1))
        if not violations:feasible.append(name)
        infos[name]=dict(expectedUtility=range_of(values[name]),riskProbabilities=[range_of(z) for z in risk[name]],
                         feasible=not violations,violations=violations,dominatedBy=[],worstRegret=None)
    maximin=[];minimax=[];pointwise=[]
    if feasible:
        lower={n:min(values[n]) for n in feasible};best_lower=max(lower.values())
        maximin=[n for n in feasible if lower[n]==best_lower]
        best=[max(values[n][i] for n in feasible) for i in range(len(valid))]
        regret={n:max(best[i]-x for i,x in enumerate(values[n])) for n in feasible}
        optimal=min(regret.values());minimax=[n for n in feasible if regret[n]==optimal]
        pointwise=[n for n in feasible if regret[n]==0]
        for n in feasible:
            infos[n]['worstRegret']=str(regret[n])
            infos[n]['dominatedBy']=[m for m in feasible if m!=n and all(a>=b for a,b in zip(values[m],values[n])) and any(a>b for a,b in zip(values[m],values[n]))]
    return dict(corners=len(corners),definedCorners=len(valid),evidenceProbability=range_of([Fraction(c['evidenceMass']) for c in corners]),
                evidenceMayBeImpossible=any(Fraction(c['evidenceMass'])==0 for c in corners),
                feasibleActions=feasible,actions=infos,maximin=maximin,minimaxRegret=minimax,
                pointwiseOptimal=pointwise,consensus=[n for n in maximin if n in minimax])

def infer(p,source_budget,decision_budget):
    work=Work(decision_budget);certs=[];precomputed=[];source_cost=0;contexts=None;factual=None
    for name,cost,source,_ in p.actions:
        cert,charged=infer_source(source,source_budget);source_cost+=charged
        if cert is None:return None,None,'incompatible-structural-observations'
        rows=cert['worlds']
        ctx=[r['context'] for r in rows];fac=[r['factual'] for r in rows]
        if contexts is None:contexts=ctx;factual=fac
        else:require(ctx==contexts and fac==factual,'Mismatched original contexts')
        certs.append(dict(name=name,certificate=cert))
        utilities=[];risks=[]
        for row in rows:
            work.charge()
            state=dict(zip(source.variables,row['counterfactual']))
            score=-cost
            for ast,yes,no in p.objectives:score+=yes if evaluate_expr(ast,state,work) else no
            utilities.append(score)
            risks.append([evaluate_expr(ast,state,work) for ast,_ in p.constraints])
        precomputed.append((name,utilities,risks))
    corners=[]
    for params in parameter_corners(p.base.priors):
        work.charge();weights=[]
        for ctx in contexts:
            work.charge(len(params)+1);weight=Fraction(1)
            for x,b in zip(params,ctx):weight*=x if b else 1-x
            weights.append(weight)
        mass=sum(weights,Fraction(0));records=[]
        for name,utilities,risks in precomputed:
            if mass:
                work.charge(len(weights)*(1+len(p.constraints)))
                eu=sum((w*u for w,u in zip(weights,utilities)),Fraction(0))/mass
                rp=[str(sum((w for w,row in zip(weights,risks) if row[i]),Fraction(0))/mass) for i in range(len(p.constraints))]
                records.append(dict(name=name,expectedUtility=str(eu),riskProbabilities=rp))
            else:records.append(dict(name=name,expectedUtility=None,riskProbabilities=None))
        corners.append(dict(parameters=[str(x) for x in params],evidenceMass=str(mass),actions=records))
    summary=compute_summary(p,corners)
    if summary is None:return None,None,'zero-evidence-probability'
    cert=dict(schema='xsus-robust-decision-v1',inputSha256=p.input_sha256,formalSha256=p.formal_sha256,
              priors=encoded_priors(p.base.priors),actionSettings=action_settings(p),sourceCertificates=certs,corners=corners,summary=summary)
    return cert,dict(sourceWorkUnits=source_cost,decisionWorkUnits=work.checks,contexts=len(contexts),corners=len(corners)),None

def verify(model,priors,observations,actions,objectives,constraints,cost_budget,language,certificate,
           source_budget=MAX_ACTION_SOURCE_WORK,decision_budget=MAX_DECISION_WORK):
    """Replay action worlds and independently derive utility/risk masses and rankings.

    Weight arithmetic uses a common integer denominator per corner. Boolean
    expression evaluation and ranking are separate from solver functions.
    """
    try:
        require(type(source_budget) is int and 0<=source_budget<=MAX_ACTION_SOURCE_WORK,'Source verifier budget')
        require(type(decision_budget) is int and 0<=decision_budget<=MAX_DECISION_WORK,'Decision verifier budget')
        p=compile_input(model,priors,observations,actions,objectives,constraints,cost_budget,language);c=certificate
        require(type(c) is dict and set(c)=={'schema','inputSha256','formalSha256','priors','actionSettings','sourceCertificates','corners','summary'},'Certificate fields')
        require(c['schema']=='xsus-robust-decision-v1' and c['inputSha256']==p.input_sha256 and c['formalSha256']==p.formal_sha256,'Certificate identity')
        require(exact(c['priors'],encoded_priors(p.base.priors)) and exact(c['actionSettings'],action_settings(p)),'Prior/action identity')
        certs=c['sourceCertificates']
        require(type(certs) is list and len(certs)==len(p.actions),'Action certificates')
        work=Work(decision_budget);reference=None;states={}
        # Independent Boolean evaluator over verified complete states.
        def evaluate(tree,state):
            work.charge()
            op=tree[0]
            if op=='var':return int(state[tree[1]])
            if op=='const':return int(tree[1])
            if op=='not':return 1-evaluate(tree[1],state)
            a=[evaluate(x,state) for x in tree[1]]
            if op=='and':return prod(a)
            if op=='or':return 1-prod(1-x for x in a)
            return (a[0]+a[1])%2
        for (name,cost,source,intervention),record in zip(p.actions,certs):
            require(type(record) is dict and set(record)=={'name','certificate'} and record['name']==name,'Action certificate identity')
            cert=record['certificate']
            require(verify_source(model,observations,intervention,objectives[0]['query'],language,cert,source_budget),'Structural action certificate')
            original=[(r['context'],r['factual']) for r in cert['worlds']]
            if reference is None:reference=original
            else:require(original==reference,'Original context mismatch')
            rows=[]
            for row in cert['worlds']:
                work.charge()
                state=dict(zip(source.variables,row['counterfactual']))
                # Utility formula uses indicator interpolation rather than
                # selecting a payoff branch as the inference engine does.
                utility=sum((no+(yes-no)*evaluate(ast,state) for ast,yes,no in p.objectives),Fraction(0))-cost
                rv=tuple(evaluate(ast,state) for ast,cap in p.constraints)
                rows.append((utility,rv))
            states[name]=rows
        uncertain=[i for i,(_,lo,hi) in enumerate(p.base.priors) if lo!=hi]
        corners=c['corners'];n=1<<len(uncertain)
        require(type(corners) is list and len(corners)==n,'Parameter corner count')
        valid_count=0;mass_values=[];utilities={name:[] for name in states};risks={name:[[] for _ in p.constraints] for name in states}
        for mask,got in enumerate(corners):
            work.charge();params=[lo for _,lo,hi in p.base.priors]
            for j,i in enumerate(uncertain):
                if (mask>>(len(uncertain)-1-j))&1:params[i]=p.base.priors[i][2]
            den=prod(x.denominator for x in params)
            bits=[(x.denominator-x.numerator,x.numerator) for x in params]
            weights=[]
            for ctx,_ in reference:
                work.charge(len(params)+1)
                weights.append(prod(k[int(b)] for k,b in zip(bits,ctx)))
            mass=sum(weights);require(0<=mass<=den,'Evidence mass bounds')
            mass_values.append(Fraction(mass,den));records=[]
            if mass:valid_count+=1
            for name in states:
                if not mass:records.append(dict(name=name,expectedUtility=None,riskProbabilities=None));continue
                work.charge(len(weights)*(1+len(p.constraints)))
                score=Fraction(sum(w*row[0] for w,row in zip(weights,states[name])),mass)
                risk=[Fraction(sum(w*row[1][k] for w,row in zip(weights,states[name])),mass) for k in range(len(p.constraints))]
                utilities[name].append(score)
                for k,v in enumerate(risk):risks[name][k].append(v)
                records.append(dict(name=name,expectedUtility=str(score),riskProbabilities=[str(x) for x in risk]))
            expected=dict(parameters=[str(x) for x in params],evidenceMass=str(Fraction(mass,den)),actions=records)
            require(exact(got,expected),'Corner utility/risk mismatch')
        require(valid_count>0,'Impossible evidence')
        def limits(seq):
            s=sorted(seq);return {'lower':str(s[0]),'upper':str(s[-1])}
        info={};feasible=[]
        for name,cost,_,_ in p.actions:
            violations=(['cost-budget'] if p.cost_budget is not None and cost>p.cost_budget else [])
            for j,(_,cap) in enumerate(p.constraints):
                if any(x>cap for x in risks[name][j]):violations.append('risk-'+str(j+1))
            if not violations:feasible.append(name)
            info[name]={'expectedUtility':limits(utilities[name]),'riskProbabilities':[limits(v) for v in risks[name]],
                        'feasible':len(violations)==0,'violations':violations,'dominatedBy':[],'worstRegret':None}
        # Regret = maximum over each competitor's paired utility difference,
        # not over unrelated extrema or the solver's per-corner best.
        maximin=[];minimax=[];pointwise=[]
        if feasible:
            regrets={}
            for name in feasible:
                diffs=[]
                for peer in feasible:
                    diffs+= [u-v for u,v in zip(utilities[peer],utilities[name])]
                    if peer!=name and min(a-b for a,b in zip(utilities[peer],utilities[name]))>=0 and max(a-b for a,b in zip(utilities[peer],utilities[name]))>0:
                        info[name]['dominatedBy'].append(peer)
                regrets[name]=max(diffs);info[name]['worstRegret']=str(regrets[name])
                if regrets[name]==0:pointwise.append(name)
            for name in feasible:
                if not any(min(utilities[peer])>min(utilities[name]) for peer in feasible):maximin.append(name)
                if not any(regrets[peer]<regrets[name] for peer in feasible):minimax.append(name)
        summary=dict(corners=n,definedCorners=valid_count,evidenceProbability=limits(mass_values),
                     evidenceMayBeImpossible=any(x==0 for x in mass_values),feasibleActions=feasible,actions=info,
                     maximin=maximin,minimaxRegret=minimax,pointwiseOptimal=pointwise,consensus=sorted(set(maximin)&set(minimax)))
        require(exact(summary,c['summary']),'Decision summary mismatch')
        return True
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError,ZeroDivisionError):return False

def reason(model,priors,observations,actions,objectives,constraints,cost_budget=None,language='auto',
           source_budget=MAX_ACTION_SOURCE_WORK,decision_budget=MAX_DECISION_WORK,
           source_verification_budget=MAX_ACTION_SOURCE_WORK,decision_verification_budget=MAX_DECISION_WORK):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False,modelAssumed=True,
              independentPriorsAssumed=True,utilitiesAssumed=True,actionsExecuted=False)
    try:
        for val,cap in ((source_budget,MAX_ACTION_SOURCE_WORK),(decision_budget,MAX_DECISION_WORK),
                        (source_verification_budget,MAX_ACTION_SOURCE_WORK),(decision_verification_budget,MAX_DECISION_WORK)):
            require(type(val) is int and 0<=val<=cap,'Work budget')
        p=compile_input(model,priors,observations,actions,objectives,constraints,cost_budget,language)
        cert,stats,error=infer(p,source_budget,decision_budget)
        if error:return dict(**base,decision='abstain',summary=None,reason=error)
        if not verify(model,priors,observations,actions,objectives,constraints,cost_budget,language,cert,source_verification_budget,decision_verification_budget):
            return dict(**base,decision='abstain',summary=None,reason='unverified-certificate-or-verifier-budget')
        s=cert['summary']
        return dict(**base,decision='verified-conditional-action-analysis' if s['feasibleActions'] else 'verified-no-feasible-action',
                    summary=s,certificate=cert,stats=stats,reason='relative-to-supplied-model-priors-utilities-and-constraints')
    except WorkLimit:return dict(**base,decision='abstain',summary=None,reason='inference-work-budget')
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError,ZeroDivisionError):
        return dict(**base,decision='abstain',summary=None,reason='unsupported-input-or-bounds')
