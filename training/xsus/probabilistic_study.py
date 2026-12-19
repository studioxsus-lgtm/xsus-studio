"""Fresh rational probability contract study using independent microstate oracle.

Source graphs are newly generated; reference structural states are selected by
exhaustive equation satisfaction (VIII.36 independent oracle). For rational
prior corners, enumerate uniform integer microstates and tally event counts,
rather than multiplying Fraction weights or common-denominator products.
"""
import argparse
from collections import Counter
import copy
from fractions import Fraction as F
from itertools import product
import json
from pathlib import Path
import random

from probabilistic_model import compile_input, reason, verify
from counterfactual_study import reference, v, cn, neg, op, surface_case
from formalization_study import NAMES, LANG, checksum

SEED=837031
WORLDS=480
PAIRS=('00','01','10','11')
KEYS=('evidenceProbability','conditioningEvidenceProbability','factualProbability','counterfactualProbability',
      'conditioningProbability','changeProbability','riskDifference')
PRIORS=((F(0),F(0)),(F(1),F(1)),(F(1,4),F(1,4)),(F(1,2),F(1,2)),(F(2,3),F(2,3)),
        (F(0),F(1)),(F(1,4),F(3,4)),(F(0),F(1,2)),(F(1,2),F(1)),(F(1,3),F(2,3)))

def prior_text(priors,lang,index=0):
    names=sorted(priors);langs=[lang]*len(names) if lang!='mixed' else [LANG[(index+j+1)%3] for j in range(len(names))]
    out=[]
    for n,l in zip(names,langs):
        lo,hi=priors[n];value=str(lo) if lo==hi else '['+str(lo)+', '+str(hi)+']'
        prefix={'en':'Probability ','sq':'Probabilitet ','fr':'Probabilité '}[l]
        out.append(prefix+n+' = '+value)
    return '. '.join(out)+'.',langs

def microstate_corner(params,ref):
    """Enumerate a Cartesian product of uniform integer choices 0..d-1.
    Each exogenous bit is true iff the choice is below its numerator.
    For small rational denominators this is a direct combinatorial oracle."""
    lookup={tuple(r['context']):r for r in ref['worlds']}
    counts=Counter();total=0
    for draws in product(*(range(p.denominator) for p in params)):
        total+=1
        context=tuple(x<p.numerator for x,p in zip(draws,params))
        r=lookup.get(context)
        if r is None:continue
        counts['evidence']+=1
        counts[str(int(r['factualOutcome']))+str(int(r['counterfactualOutcome']))]+=1
        if r['conditionCompatible']:
            counts['condition']+=1
            if r['factualOutcome']:counts['conditionTrue']+=1
    em=counts['evidence'];cm=counts['condition']
    token=dict(parameters=[str(x) for x in params],evidenceMass=str(F(em,total)),
               transitionMass={k:str(F(counts[k],total)) for k in PAIRS},conditioningMass=str(F(cm,total)),
               conditioningTrueMass=str(F(counts['conditionTrue'],total)))
    values={'evidenceProbability': F(em,total),'conditioningEvidenceProbability':F(cm,total)}
    if em:
        f=counts['10']+counts['11'];cf=counts['01']+counts['11']
        values.update(factualProbability=F(f,em),counterfactualProbability=F(cf,em),
                      changeProbability=F(counts['01']+counts['10'],em),riskDifference=F(cf-f,em))
        values.update({'transition'+k:F(counts[k],em) for k in PAIRS})
    if cm:values['conditioningProbability']=F(counts['conditionTrue'],cm)
    return token,values

def reference_probability(st,priors,obs,do,q):
    ref=reference(st,obs,do,q)
    if ref is None:return None,None,None,'incompatible-structural-observations'
    ordered=[priors[n] for n in ref['inputs']]
    records=[];values={k:[] for k in (*KEYS,*('transition'+k for k in PAIRS))}
    for params in product(*[tuple(sorted(set(pair))) for pair in ordered]):
        rec,metrics=microstate_corner(params,ref);records.append(rec)
        for k,value in metrics.items():values[k].append(value)
    defined=len(values['counterfactualProbability'])
    if not defined:return ref,records,None,'zero-evidence-probability'
    def extrema(k):
        seq=sorted(values[k])
        return {'lower':str(seq[0]),'upper':str(seq[-1])} if seq else None
    summary=dict(corners=len(records),evidenceDefinedCorners=defined,conditioningDefinedCorners=len(values['conditioningProbability']),
                 evidenceMayBeImpossible=extrema('evidenceProbability')['lower']=='0',
                 conditioningMayBeImpossible=extrema('conditioningEvidenceProbability')['lower']=='0',
                 **{k:extrema(k) for k in KEYS},transitionProbabilities={k:extrema('transition'+k) for k in PAIRS})
    return ref,records,summary,None

def make_world(rng,index):
    # Fresh randomized acyclic graph families, 3 exogenous parameters and four
    # or fewer endogenous nodes. No prior experiment scenarios reused.
    aa,bb,cc,dd,ee,ff,gg=rng.sample(NAMES,7)
    family=index%8
    st=[('input',aa,None),('input',bb,None),('input',cc,None)]
    if family==0: # nonlinear mediation
        st.extend([('rule',dd,op('xor',v(aa),v(bb))),('rule',ee,op('and',v(dd),v(cc))),('rule',ff,op('or',v(ee),neg(v(bb))))])
        q=v(ff);do=[(rng.choice((aa,dd,ee)),rng.choice((True,False)))]
    elif family==1: # independent inputs with common cause
        st.extend([('rule',dd,op('and',v(aa),v(bb))),('rule',ee,op('or',v(aa),v(cc))),('rule',ff,op('xor',v(ee),v(bb)))])
        q=v(ee);do=[(dd,rng.choice((True,False)))]
    elif family==2: # collider evidence
        st.extend([('rule',dd,op('xor',v(aa),v(bb))),('rule',ee,op('or',v(dd),v(cc))),('rule',ff,op('and',v(aa),v(cc)))])
        q=op('or',v(ff),v(bb));do=[(rng.choice((aa,bb,dd)),rng.choice((True,False)))]
    elif family==3: # heterogeneous signed change
        st.extend([('rule',dd,op('xor',v(aa),v(cc))),('rule',ee,op('xor',v(dd),v(bb))),('rule',ff,neg(v(ee)) )])
        q=v(ff);do=[(cc,rng.choice((True,False)))]
    elif family==4: # redundant positive paths
        st.extend([('rule',dd,op('or',v(aa),v(bb),v(cc))),('rule',ee,op('and',v(aa),v(cc))),('rule',ff,op('or',v(dd),v(ee)))])
        q=v(ff);do=[(rng.choice((aa,bb,dd)),False)]
    elif family==5: # joint endogenous/exogenous clamps
        st.extend([('rule',dd,op('or',v(aa),v(bb))),('rule',ee,op('and',v(dd),neg(v(cc)))),('rule',ff,op('xor',v(ee),v(dd)))])
        q=op('and',v(ff),neg(v(cc)));do=[(cc,rng.choice((True,False))),(ee,rng.choice((True,False)))]
    elif family==6: # genuinely randomized DAG and nested query
        nodes=[aa,bb,cc]
        for n in (dd,ee,ff,gg):
            left,right=rng.sample(nodes,2)
            expr=op(rng.choice(('and','or','xor')),v(left),neg(v(right)) if rng.choice((True,False)) else v(right))
            st.append(('rule',n,expr));nodes.append(n)
        q=op('or',op('and',v(gg),v(dd)),neg(v(ee)));do=[(rng.choice(nodes),rng.choice((True,False)))]
    else: # zero/one or uncertain priors and constant equations/no intervention
        st.extend([('rule',dd,cn(rng.choice((True,False)))),('rule',ee,op('xor',v(aa),v(dd))),('rule',ff,op('or',v(ee),v(bb),v(cc)))])
        q=v(ff);do=[] if index%16==7 else [(aa,rng.choice((True,False))),(dd,rng.choice((True,False)))]
    ref=reference(st,[],[],q);row=rng.choice(ref['worlds']);state=dict(zip(ref['variables'],row['factual']))
    selected=rng.sample(list(state),rng.randint(0,3))
    if family==2 and dd not in selected:selected.append(dd)
    obs=[(n,state[n]) for n in selected]
    # Structurally contradictory controls also arise from the independent grid
    # below; graph cases keep observations logically compatible.
    priors={n:rng.choice(PRIORS) for n in (aa,bb,cc)}
    rng.shuffle(st);rng.shuffle(obs);rng.shuffle(do)
    return st,priors,obs,do,q,family

def case(st,priors,obs,do,q,l,index=0):
    m,o,d,query,mode,*_=surface_case(st,obs,do,q,l,index)
    text,langs=prior_text(priors,l,index)
    return (m,text,o,d,query,mode),langs

REJECT=[
 ('en','Input Rain. Rule Wet = Rain.','','','','Wet?'),
 ('en','Input Rain. Input Wind. Rule Wet = Rain.','Probability Rain = 1/2.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 1/2. Probability Rain = 1/2.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 1/2. Probability Wet = 1/2.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = -1/2.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 2/1.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 1/0.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 1/10001.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 01/2.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = [3/4, 1/4].','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = [1/2, 2].','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = [0, 1.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 0.5.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = true.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 1/2','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Wind = 1/2.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Wet.','Probability Rain = 1/2.','','','Wet?'),
 ('sq','Hyrje Rain. Rregull Wet = Rain.','Probabilitet Rain = [1, 0].','','','Wet?'),
 ('sq','Hyrje Rain. Rregull Wet = Rain.','Probability Rain = 1/2.','','','Wet?'),
 ('fr','Entrée Rain. Règle Wet = Rain.','Probabilité Rain = 1/0.','','','Wet?'),
 ('fr','Entrée Rain. Règle Wet = Rain.','Probabilité Rain = e vërtetë.','','','Wet?'),
 ('auto','Input Rain. Règle Wet = Rain.','Probabilité Rain = 1/2.\u200b','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.',None,'','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = NaN.','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = [0, 1, 1].','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Probability Rain = 1 / 2.','','','Wet?'),
]

def threshold_grid():
    """Exhaust fixed and interval prior pairs, gate types, observations, do."""
    counts={l:Counter() for l in LANG}
    prior_options=(PRIORS[0],PRIORS[1],PRIORS[2],PRIORS[3],PRIORS[5],PRIORS[6])
    for gate in ('and','or','xor'):
        st=[('input','Arta',None),('input','Besa',None),('rule','Drita',op(gate,v('Arta'),v('Besa')))]
        for p,q in product(prior_options,repeat=2):
            priors={'Arta':p,'Besa':q}
            for obs in ([],[('Drita',True)],[('Drita',False)],[('Arta',False),('Drita',True)]):
                do=[('Arta',False)];query=v('Drita')
                ref,corners,summary,error=reference_probability(st,priors,obs,do,query)
                for l in LANG:
                    args,_=case(st,priors,obs,do,query,l);out=reason(*args);c=counts[l];c['total']+=1
                    if error:
                        c['abstained']+=1;c['passed']+=out.get('decision')=='abstain' and out.get('reason')==error
                    else:
                        cert=out.get('certificate',{});c['certified']+=1
                        c['passed']+=verify(*args,cert) and cert.get('corners')==corners and cert.get('summary')==summary
    assert all(c['total']==c['passed']==432 for c in counts.values())
    return {l:dict(c) for l,c in counts.items()}

def stress():
    inputs=['N'+chr(97+i//26)+chr(97+i%26) for i in range(12)]
    st=[('input',x,None) for x in inputs]+[('rule','Signal',op('or',*map(v,inputs[:6]))),('rule','Alarm',op('or',v('Signal'),*map(v,inputs[6:])))]
    priors={n:(F(1,2),F(1,2)) for n in inputs}
    args,_=case(st,priors,[],[('Alarm',False)],v('Alarm'),'en');r=reason(*args)
    assert r.get('probability')=={'lower':'0','upper':'0'} and verify(*args,r['certificate'])
    assert r['summary']['changeProbability']=={'lower':'4095/4096','upper':'4095/4096'}
    assert reason(*args,weight_budget=5)['decision']=='abstain'
    assert reason(*args,weight_verification_budget=5)['decision']=='abstain'
    # Six independent varying priors; all 64 parameter corners.
    names=inputs[:6];small=[('input',n,None) for n in names]+[('rule','Alarm',op('or',*map(v,names)))]
    interval={n:(F(1,4),F(3,4)) for n in names}
    args2,_=case(small,interval,[],[],v('Alarm'),'en');r2=reason(*args2)
    lo=str(1-F(3,4)**6);hi=str(1-F(1,4)**6)
    assert r2.get('probability')=={'lower':lo,'upper':hi} and verify(*args2,r2['certificate'])
    return dict(fixedPriorExogenousInputs=12,fixedPriorContexts=4096,
                fixedPriorChangeProbability='4095/4096',fixedPriorVerified=True,
                intervalInputs=6,intervalCorners=64,intervalProbability={'lower':lo,'upper':hi},intervalVerified=True,
                lowWeightBudgetAbstained=True,lowVerifierBudgetAbstained=True)

def evaluate():
    rng=random.Random(SEED);modes={l:Counter() for l in (*LANG,'mixed')}
    families=Counter();classification=Counter();mut=Counter();inventory=[];same=0;samples=[];failures=[];total_corners=0;interior_checks=0;zero_interior=0
    for i in range(WORLDS):
        st,priors,obs,do,q,family=make_world(rng,i);ref,corners,summary,error=reference_probability(st,priors,obs,do,q)
        families[str(family)]+=1;inventory.append(checksum((st,[[n,str(lo),str(hi)] for n,(lo,hi) in sorted(priors.items())],obs,do,q)))
        classification[error if error else 'interval' if summary['counterfactualProbability']['lower']!=summary['counterfactualProbability']['upper'] else 'point']+=1
        hashes=[];cert_hashes=[];summary_hashes=[]
        # Check independently enumerated midpoint/endpoint parameter grid;
        # every defined interior point must lie in all certified bounds.
        if not error:
            ordered=[priors[n] for n in ref['inputs']]
            for params in product(*[tuple(sorted({lo,(lo+hi)/2,hi})) for lo,hi in ordered]):
                if all(p in pair for p,pair in zip(params,ordered)):continue
                _,metrics=microstate_corner(params,ref);interior_checks+=1
                if metrics['evidenceProbability']==0:zero_interior+=1
                for k,value in metrics.items():
                    limit=summary['transitionProbabilities'][k[-2:]] if k.startswith('transition') else summary[k]
                    assert limit is not None and F(limit['lower'])<=value<=F(limit['upper']),(i,k,value,limit)
        for l in (*LANG,'mixed'):
            args,langs=case(st,priors,obs,do,q,l,i);c=compile_input(*args)
            exact=(c.source.inputs==tuple(sorted(priors)) and c.priors==tuple((n,*priors[n]) for n in sorted(priors)) and
                   list(c.prior_languages)==langs and c.source.observations==tuple(sorted(obs)) and c.source.interventions==tuple(sorted(do)) and
                   c.source.equations==tuple(sorted((n,e) for kind,n,e in st if kind=='rule')) and c.source.query==q)
            out=reason(*args);counts=modes[l];counts['total']+=1;counts['exact_formalization']+=exact
            hashes.append(c.formal_sha256)
            if error:
                ok=out.get('decision')=='abstain' and out.get('reason')==error and out.get('probability') is None
                counts['correct_abstentions']+=ok;cert_hashes.append(checksum(None));summary_hashes.append(checksum(error))
            else:
                cert=out.get('certificate',{})
                ok=(verify(*args,cert) and cert.get('corners')==corners and cert.get('summary')==summary and
                    all(cert['structuralCertificate'][k]==val for k,val in ref.items()))
                counts['certificates']+=ok;counts['parameter_corners']+=len(corners);total_corners+=len(corners)
                cert_hashes.append(checksum(cert.get('corners')));summary_hashes.append(checksum(cert.get('summary')))
                if l=='en' and ok:
                    attacks=[]
                    bad=copy.deepcopy(cert);bad['summary']['counterfactualProbability']['upper']='2/1';attacks.append(('bounds',bad))
                    bad=copy.deepcopy(cert);bad['summary']['evidenceDefinedCorners']+=1;attacks.append(('defined_count',bad))
                    bad=copy.deepcopy(cert);bad['corners'].pop();attacks.append(('omitted_corner',bad))
                    bad=copy.deepcopy(cert);bad['corners'].append(copy.deepcopy(bad['corners'][0]));attacks.append(('duplicate_corner',bad))
                    bad=copy.deepcopy(cert);bad['corners'][0]['evidenceMass']='2';attacks.append(('evidence_mass',bad))
                    bad=copy.deepcopy(cert);bad['corners'][0]['transitionMass']['00']='2';attacks.append(('transition_mass',bad))
                    bad=copy.deepcopy(cert);bad['corners'][0]['conditioningTrueMass']='2';attacks.append(('condition_mass',bad))
                    bad=copy.deepcopy(cert);bad['corners'][0]['parameters'][0]='2';attacks.append(('corner_parameter',bad))
                    bad=copy.deepcopy(cert);bad['priors'][0][1]='2';attacks.append(('prior',bad))
                    bad=copy.deepcopy(cert);bad['structuralCertificate']['worlds'].pop();attacks.append(('structural_context',bad))
                    for kind,bad in attacks:
                        mut[kind+'_attempted']+=1;mut[kind+'_rejected']+=not verify(*args,bad)
                    changed=list(args);changed[1]+=' '
                    mut['input_replay_attempted']+=1;mut['input_replay_rejected']+=not verify(*changed,cert)
                if i<12:samples.append(dict(world=i,language=l,model=args[0],priors=args[1],observations=args[2],interventions=args[3],query=args[4],certificate=cert))
            counts['passed']+=ok and exact
            if not ok or not exact:failures.append((i,l,'IR or probability result'))
        invariant=len(set(hashes))==len(set(cert_hashes))==len(set(summary_hashes))==1
        same+=invariant
        if not invariant:failures.append((i,'cross-language','IR/corners/summary mismatch'))
    rejected=sum(reason(m,p,o,d,q,l)['decision']=='abstain' for l,m,p,o,d,q in REJECT)
    grid=threshold_grid();s=stress()
    report=dict(schema='xsus-probabilistic-v1',seed=SEED,training_records=0,worlds=WORLDS,
                dataset='original synthetic rational-prior deterministic Boolean SCM cases',
                world_inventory_sha256=checksum(inventory),families=dict(families),classification=dict(classification),
                languages={l:dict(x) for l,x in modes.items()},invariant_worlds=same,total_certified_parameter_corners=total_corners,
                interior_parameter_checks=interior_checks,zero_evidence_interior_checks=zero_interior,
                exhaustive_grid=grid,reject_controls=dict(total=len(REJECT),rejected=rejected),mutation_checks=dict(mut),stress=s,
                failures=failures,productionReady=False,sourceTruthVerified=False,independentPriorsAssumed=True,empiricalCalibration=False)
    assert not failures and same==WORLDS and len(set(inventory))==WORLDS and rejected==len(REJECT),report
    for k in mut:
        if k.endswith('_attempted'):assert mut[k]==mut[k.replace('_attempted','_rejected')],k
    return report,samples

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    report,sample=evaluate()
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/'comparison-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
    (args.output/'sample-certificates.json').write_text(json.dumps(sample,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
    print(json.dumps(report,indent=2,ensure_ascii=False,sort_keys=True))
if __name__=='__main__':main()
