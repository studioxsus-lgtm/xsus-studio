"""Exact probabilistic inference and sensitivity bounds over a declared SCM.

Independent Bernoulli exogenous parameters are supplied as rational points
or closed intervals. For a parameter box, nonnegative likelihood and event
masses are multi-affine; conditional ratios attain extrema at corners with
positive evidence mass. No learned/empirical probability or causal discovery.
"""
from dataclasses import dataclass
from fractions import Fraction
from itertools import product
from math import prod
import re
from formalization_model import identify, require, digest
from counterfactual_model import (
    compile_input as compile_source, infer as infer_source, verify as verify_source,
    identifier, sentences, MAX_INPUTS, MAX_WORK as MAX_SOURCE_WORK,
    Work, WorkLimit,
)

MAX_DENOMINATOR=10_000
MAX_INTERVAL_INPUTS=8
MAX_WEIGHT_WORK=4_000_000
PREFIX={'en':'Probability ','sq':'Probabilitet ','fr':'Probabilité '}
PAIRS=('00','01','10','11')
METRICS=('evidenceProbability','conditioningEvidenceProbability','factualProbability',
         'counterfactualProbability','conditioningProbability','changeProbability','riskDifference')

def rational(text):
    require(type(text) is str and bool(re.fullmatch(r'(?:0|[1-9][0-9]{0,4})(?:/(?:[1-9][0-9]{0,4}))?',text)), 'Probability rational syntax')
    n,d=map(int,text.split('/')) if '/' in text else (int(text),1)
    require(0<=n<=d<=MAX_DENOMINATOR,'Probability bounds')
    return Fraction(n,d)

def parse_prior(text,lang):
    require(text.startswith(PREFIX[lang]),'Prior declaration')
    terms=text[len(PREFIX[lang]):].split(' = ')
    require(len(terms)==2,'Prior assignment')
    name=identifier(terms[0]);value=terms[1]
    if value.startswith('['):
        require(value.endswith(']'),'Interval termination')
        endpoints=value[1:-1].split(', ')
        require(len(endpoints)==2,'Interval syntax')
        lo,hi=map(rational,endpoints)
    else:lo=hi=rational(value)
    require(lo<=hi,'Reversed probability interval')
    return name,(lo,hi)

@dataclass(frozen=True)
class Problem:
    source:object
    priors:tuple
    prior_languages:tuple
    formal_sha256:str
    input_sha256:str

def encoded_priors(priors):
    return [[v,str(lo),str(hi)] for v,lo,hi in priors]

def compile_input(model,priors,observations,interventions,query,language='auto'):
    source=compile_source(model,observations,interventions,query,language)
    values={};langs=[]
    for statement in sentences(priors,MAX_INPUTS):
        lang,(name,pair)=identify(statement,language,parse_prior)
        require(name in source.inputs and name not in values,'Prior must uniquely name an exogenous input')
        values[name]=pair;langs.append(lang)
    require(set(values)==set(source.inputs),'Every exogenous input needs an explicit prior')
    ordered=tuple((name,*values[name]) for name in source.inputs)
    require(sum(lo!=hi for _,lo,hi in ordered)<=MAX_INTERVAL_INPUTS,'Too many uncertain parameters')
    return Problem(source,ordered,tuple(langs),digest((source.formal_sha256,encoded_priors(ordered))),
                   digest((model,priors,observations,interventions,query,language)))

def parameter_corners(priors):
    yield from product(*[(lo,) if lo==hi else (lo,hi) for _,lo,hi in priors])

def compute_corner(params,rows,work):
    trans={k:Fraction(0) for k in PAIRS};cond=Fraction(0);cond_true=Fraction(0)
    for row in rows:
        work.charge(len(params)+1)
        w=Fraction(1)
        for p,bit in zip(params,row['context']):w*=p if bit else 1-p
        key=f"{int(row['factualOutcome'])}{int(row['counterfactualOutcome'])}"
        trans[key]+=w
        if row['conditionCompatible']:
            cond+=w
            if row['factualOutcome']:cond_true+=w
    return dict(parameters=[str(p) for p in params],evidenceMass=str(sum(trans.values())),
                transitionMass={k:str(v) for k,v in trans.items()},conditioningMass=str(cond),conditioningTrueMass=str(cond_true))

def bound(values):
    return None if not values else dict(lower=str(min(values)),upper=str(max(values)))

def corner_metrics(corner):
    mass=Fraction(corner['evidenceMass']);condition=Fraction(corner['conditioningMass'])
    row={'evidenceProbability':mass,'conditioningEvidenceProbability':condition}
    if mass:
        T={k:Fraction(corner['transitionMass'][k])/mass for k in PAIRS}
        row.update(factualProbability=T['10']+T['11'],counterfactualProbability=T['01']+T['11'],
                   changeProbability=T['01']+T['10'],riskDifference=T['01']-T['10'])
        row.update({'transition'+k:T[k] for k in PAIRS})
    if condition:row['conditioningProbability']=Fraction(corner['conditioningTrueMass'])/condition
    return row

def summarize(corners):
    vals={k:[] for k in (*METRICS,*('transition'+k for k in PAIRS))}
    for c in corners:
        for k,v in corner_metrics(c).items():vals[k].append(v)
    n=len(vals['counterfactualProbability'])
    c=len(vals['conditioningProbability'])
    return dict(corners=len(corners),evidenceDefinedCorners=n,conditioningDefinedCorners=c,
                evidenceMayBeImpossible=min(vals['evidenceProbability'])==0,
                conditioningMayBeImpossible=min(vals['conditioningEvidenceProbability'])==0,
                **{k:bound(vals[k]) for k in METRICS},
                transitionProbabilities={k:bound(vals['transition'+k]) for k in PAIRS})

def infer(problem,source_budget,weight_budget):
    structural,source_cost=infer_source(problem.source,source_budget)
    if structural is None:return None,None,'incompatible-structural-observations'
    rows=structural['worlds'];work=Work(weight_budget);corners=[]
    for params in parameter_corners(problem.priors):
        work.charge();corners.append(compute_corner(params,rows,work))
    summary=summarize(corners)
    if summary['evidenceDefinedCorners']==0:return None,None,'zero-evidence-probability'
    certificate=dict(schema='xsus-probabilistic-v1',inputSha256=problem.input_sha256,formalSha256=problem.formal_sha256,
                     priors=encoded_priors(problem.priors),structuralCertificate=structural,corners=corners,summary=summary)
    return certificate,dict(sourceWorkUnits=source_cost,weightWorkUnits=work.checks,
                            structuralContexts=len(rows),parameterCorners=len(corners)),None

def exact(a,b):
    if type(a) is not type(b):return False
    if type(a) is dict:return set(a)==set(b) and all(exact(a[k],b[k]) for k in a)
    if type(a) is list:return len(a)==len(b) and all(exact(x,y) for x,y in zip(a,b))
    return a==b

def verify(model,priors,observations,interventions,query,language,certificate,
           source_budget=MAX_SOURCE_WORK,weight_budget=MAX_WEIGHT_WORK):
    """Independent structural replay plus common-denominator integer masses.

    Enumerates corners by masks, derives weights from integer products,
    verifies every corner and recomputes all extrema independently.
    """
    try:
        require(type(source_budget) is int and 0<=source_budget<=MAX_SOURCE_WORK,'Source verifier budget')
        require(type(weight_budget) is int and 0<=weight_budget<=MAX_WEIGHT_WORK,'Weight verifier budget')
        p=compile_input(model,priors,observations,interventions,query,language);c=certificate
        require(type(c) is dict and set(c)=={'schema','inputSha256','formalSha256','priors','structuralCertificate','corners','summary'},'Certificate fields')
        require(c['schema']=='xsus-probabilistic-v1' and c['inputSha256']==p.input_sha256 and c['formalSha256']==p.formal_sha256,'Certificate identity')
        require(exact(c['priors'],encoded_priors(p.priors)),'Prior identity')
        structural=c['structuralCertificate']
        require(verify_source(model,observations,interventions,query,language,structural,source_budget),'Structural certificate')
        rows=structural['worlds'];uncertain=[i for i,(_,lo,hi) in enumerate(p.priors) if lo!=hi]
        corners=c['corners'];n=1<<len(uncertain)
        require(type(corners) is list and len(corners)==n,'Missing or extra corners')
        work=Work(weight_budget)
        # Each metric accumulates extrema only over corners where its
        # corresponding denominator is positive.
        values={k:[] for k in (*METRICS,*('transition'+k for k in PAIRS))}
        defined=0;condition_defined=0
        for mask,got in enumerate(corners):
            work.charge()
            params=[lo for _,lo,hi in p.priors]
            for j,i in enumerate(uncertain):
                if (mask>>(len(uncertain)-1-j))&1:params[i]=p.priors[i][2]
            den=prod(x.denominator for x in params)
            parts=[(x.denominator-x.numerator,x.numerator) for x in params]
            integer_mass={k:0 for k in PAIRS};cm=0;ct=0
            for row in rows:
                work.charge(len(params)+1)
                numerator=prod(pair[int(bit)] for pair,bit in zip(parts,row['context']))
                a=int(row['factualOutcome']);b=int(row['counterfactualOutcome'])
                key=('00','01','10','11')[2*a+b];integer_mass[key]+=numerator
                if row['conditionCompatible']:
                    cm+=numerator;ct+=a*numerator
            em=sum(integer_mass.values())
            require(0<=ct<=cm<=em<=den,'Mass invariants')
            expected={'parameters':[str(x) for x in params],'evidenceMass':str(Fraction(em,den)),
                      'transitionMass':{k:str(Fraction(v,den)) for k,v in integer_mass.items()},
                      'conditioningMass':str(Fraction(cm,den)),'conditioningTrueMass':str(Fraction(ct,den))}
            require(exact(got,expected),'Corner mass or identity mismatch')
            values['evidenceProbability'].append(Fraction(em,den))
            values['conditioningEvidenceProbability'].append(Fraction(cm,den))
            if em:
                defined+=1
                aa=integer_mass['10']+integer_mass['11'];bb=integer_mass['01']+integer_mass['11'];changes=integer_mass['01']+integer_mass['10']
                values['factualProbability'].append(Fraction(aa,em));values['counterfactualProbability'].append(Fraction(bb,em))
                values['changeProbability'].append(Fraction(changes,em));values['riskDifference'].append(Fraction(bb-aa,em))
                for k,v in integer_mass.items():values['transition'+k].append(Fraction(v,em))
            if cm:
                condition_defined+=1;values['conditioningProbability'].append(Fraction(ct,cm))
        require(defined>0,'Zero probability evidence')
        def limits(seq):
            if not seq:return None
            first=last=seq[0]
            for x in seq[1:]:
                if x<first:first=x
                if x>last:last=x
            return {'lower':str(first),'upper':str(last)}
        summary={'corners':n,'evidenceDefinedCorners':defined,'conditioningDefinedCorners':condition_defined,
                 'evidenceMayBeImpossible':Fraction(0) in values['evidenceProbability'],
                 'conditioningMayBeImpossible':Fraction(0) in values['conditioningEvidenceProbability']}
        for k in METRICS:summary[k]=limits(values[k])
        summary['transitionProbabilities']={k:limits(values['transition'+k]) for k in PAIRS}
        require(exact(c['summary'],summary),'Probability bounds mismatch')
        return True
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError,ZeroDivisionError):return False

def reason(model,priors,observations,interventions,query,language='auto',
           source_budget=MAX_SOURCE_WORK,weight_budget=MAX_WEIGHT_WORK,
           source_verification_budget=MAX_SOURCE_WORK,weight_verification_budget=MAX_WEIGHT_WORK):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False,causalModelAssumed=True,
              independentPriorsAssumed=True,empiricalCalibration=False,exactRational=True)
    try:
        require(type(source_budget) is int and 0<=source_budget<=MAX_SOURCE_WORK,'Source budget')
        require(type(weight_budget) is int and 0<=weight_budget<=MAX_WEIGHT_WORK,'Weight budget')
        require(type(source_verification_budget) is int and 0<=source_verification_budget<=MAX_SOURCE_WORK,'Source verifier budget')
        require(type(weight_verification_budget) is int and 0<=weight_verification_budget<=MAX_WEIGHT_WORK,'Weight verifier budget')
        p=compile_input(model,priors,observations,interventions,query,language)
        cert,stats,error=infer(p,source_budget,weight_budget)
        if error:return dict(**base,decision='abstain',probability=None,reason=error)
        if not verify(model,priors,observations,interventions,query,language,cert,source_verification_budget,weight_verification_budget):
            return dict(**base,decision='abstain',probability=None,reason='unverified-certificate-or-verifier-budget')
        summary=cert['summary']
        return dict(**base,decision='verified-conditional-probability',probability=summary['counterfactualProbability'],
                    summary=summary,certificate=cert,stats=stats,priorLanguages=list(p.prior_languages),
                    queryLanguage=p.source.query_language,reason='relative-to-supplied-structural-model-independent-rational-priors-and-evidence')
    except WorkLimit:
        return dict(**base,decision='abstain',probability=None,reason='inference-work-budget')
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError,ZeroDivisionError):
        return dict(**base,decision='abstain',probability=None,reason='unsupported-input-or-bounds')
