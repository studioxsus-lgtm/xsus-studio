"""Fresh synthetic robust decision contract benchmark.

Independent structural equation satisfaction + exhaustive integer microstates;
compare all utilities, constraint outcomes, common-parameter regrets, ties
and rankings. No learned preferences or real-world decision claims.
"""
import argparse
from collections import Counter
import copy
from fractions import Fraction as F
from itertools import product
import json
from pathlib import Path
import random

from decision_model import compile_input, reason, verify
from counterfactual_study import reference, ref_eval, v, neg, op, cn, render_model, render_assignment, render_expr, text_join
from probabilistic_study import PRIORS, prior_text
from formalization_study import NAMES, LANG, checksum

SEED=838027
WORLDS=400

def reference_state(st,obs,actions,objectives):
    refs={}
    for name,cost,do in sorted(actions):
        result=reference(st,obs,do,objectives[0][0])
        if result is None:return None
        refs[name]=result
    original=[(r['context'],r['factual']) for r in next(iter(refs.values()))['worlds']]
    assert all([(r['context'],r['factual']) for r in x['worlds']]==original for x in refs.values())
    return refs

def microstate_values(refs,actions,objectives,constraints,params):
    """Count uniformly weighted integer microstates, not solver weights."""
    table={}
    for name,cost,do in sorted(actions):
        src=refs[name];rows={}
        for r in src['worlds']:
            state=dict(zip(src['variables'],r['counterfactual']))
            score=sum((yes*ref_eval(q,state)+no*(1-ref_eval(q,state)) for q,yes,no in objectives),F(0))-cost
            rows[tuple(r['context'])]=(score,[ref_eval(q,state) for q,cap in constraints])
        table[name]=rows
    total=0;compatible=0
    utility={n:F(0) for n in table};risk={n:[0]*len(constraints) for n in table}
    for draws in product(*(range(p.denominator) for p in params)):
        total+=1;ctx=tuple(x<p.numerator for x,p in zip(draws,params))
        if ctx not in next(iter(table.values())):continue
        compatible+=1
        for n,rows in table.items():
            score,rv=rows[ctx];utility[n]+=score
            for j,flag in enumerate(rv):risk[n][j]+=flag
    records=[]
    for n in table:
        records.append(dict(name=n,expectedUtility=str(utility[n]/compatible) if compatible else None,
                            riskProbabilities=[str(F(k,compatible)) for k in risk[n]] if compatible else None))
    return dict(parameters=[str(x) for x in params],evidenceMass=str(F(compatible,total)),actions=records)

def reference_decision(st,priors,obs,actions,objectives,constraints,budget):
    refs=reference_state(st,obs,actions,objectives)
    if refs is None:return None,None,None,'incompatible-structural-observations'
    inputs=next(iter(refs.values()))['inputs']
    corners=[microstate_values(refs,actions,objectives,constraints,params) for params in product(*[tuple(sorted(set(priors[n]))) for n in inputs])]
    valid=[c for c in corners if F(c['evidenceMass'])!=0]
    if not valid:return refs,corners,None,'zero-evidence-probability'
    names=sorted(n for n,_,_ in actions);matrix={n:[] for n in names};risk={n:[[] for _ in constraints] for n in names}
    for corner in valid:
        for a in corner['actions']:
            matrix[a['name']].append(F(a['expectedUtility']))
            for i,r in enumerate(a['riskProbabilities']):risk[a['name']][i].append(F(r))
    def limits(seq):
        xs=sorted(seq);return dict(lower=str(xs[0]),upper=str(xs[-1]))
    info={};feasible=[]
    for name,cost,do in sorted(actions):
        violations=[]
        if budget is not None and cost>budget:violations.append('cost-budget')
        for j,(_,cap) in enumerate(constraints):
            if sorted(risk[name][j])[-1]>cap:violations.append('risk-'+str(j+1))
        if not violations:feasible.append(name)
        info[name]=dict(expectedUtility=limits(matrix[name]),riskProbabilities=[limits(x) for x in risk[name]],
                        feasible=not violations,violations=violations,dominatedBy=[],worstRegret=None)
    minimax=[];maximin=[];pointwise=[]
    if feasible:
        regret={n:F(0) for n in feasible}
        optimal_sets=[]
        for i in range(len(valid)):
            ordered=sorted(((matrix[n][i],n) for n in feasible),reverse=True)
            optimum=ordered[0][0]
            optimal_sets.append({n for value,n in ordered if value==optimum})
            for value,n in ordered:regret[n]=max(regret[n],optimum-value)
        pointwise=sorted(set.intersection(*optimal_sets))
        ordered_max=sorted((min(matrix[n]),n) for n in feasible)
        ordered_regret=sorted((regret[n],n) for n in feasible)
        maximin=sorted(n for val,n in ordered_max if val==ordered_max[-1][0])
        minimax=sorted(n for val,n in ordered_regret if val==ordered_regret[0][0])
        for name in feasible:
            info[name]['worstRegret']=str(regret[name])
            for peer in feasible:
                comparisons={int(x>y)-int(x<y) for x,y in zip(matrix[peer],matrix[name])}
                if name!=peer and -1 not in comparisons and 1 in comparisons:info[name]['dominatedBy'].append(peer)
    summary=dict(corners=len(corners),definedCorners=len(valid),evidenceProbability=limits([F(c['evidenceMass']) for c in corners]),
                 evidenceMayBeImpossible=any(c['evidenceMass']=='0' for c in corners),
                 feasibleActions=feasible,actions=info,maximin=maximin,minimaxRegret=minimax,
                 pointwiseOptimal=pointwise,consensus=sorted(set(maximin)&set(minimax)))
    return refs,corners,summary,None

def make_world(rng,index):
    family=index%8
    aa,bb,cc,dd,ee,ff,gg=rng.sample(NAMES,7)
    st=[('input',aa,None),('input',bb,None),('input',cc,None)]
    if family==0:
        st.extend([('rule',dd,op('and',v(aa),v(bb))),('rule',ee,op('or',v(dd),v(cc))),('rule',ff,neg(v(ee)))])
    elif family==1:
        st.extend([('rule',dd,op('xor',v(aa),v(bb))),('rule',ee,op('or',v(dd),v(cc))),('rule',ff,op('and',v(aa),v(cc)))])
    elif family==2:
        st.extend([('rule',dd,v(aa)),('rule',ee,op('and',v(aa),v(bb))),('rule',ff,op('xor',v(ee),v(cc)))])
    elif family==3:
        st.extend([('rule',dd,op('or',v(aa),v(bb),v(cc))),('rule',ee,op('xor',v(dd),v(cc))),('rule',ff,op('and',v(ee),neg(v(bb))))])
    elif family==4:
        st.extend([('rule',dd,op('or',v(aa),neg(v(bb)))),('rule',ee,op('or',v(dd),v(cc))),('rule',ff,op('xor',v(ee),v(aa)))])
    elif family==5:
        st.extend([('rule',dd,cn(rng.choice((True,False)))),('rule',ee,op('xor',v(aa),v(dd))),('rule',ff,op('and',v(ee),v(bb),v(cc)))])
    elif family==6:
        names=[aa,bb,cc]
        for n in (dd,ee,ff,gg):
            left,right=rng.sample(names,2);st.append(('rule',n,op(rng.choice(('and','or','xor')),v(left),v(right))));names.append(n)
    else:
        st.extend([('rule',dd,op('xor',v(aa),v(cc))),('rule',ee,op('xor',v(dd),v(bb))),('rule',ff,neg(v(ee)))])
    q=v(ff);baseline=reference(st,[],[],q)
    row=rng.choice(baseline['worlds']);state=dict(zip(baseline['variables'],row['factual']))
    selected=rng.sample(list(state),rng.randint(0,2));obs=[(n,state[n]) for n in selected]
    # Zero-evidence cases and interval uncertainty deliberately retained.
    priors={n:rng.choice(PRIORS) for n in (aa,bb,cc)}
    actions=[('Baseline',F(0),[]),
             ('Optiona',rng.choice((F(1),F(2),F(3,2),F(4))),[(rng.choice((aa,dd,ee)),rng.choice((True,False)))]),
             ('Optionb',rng.choice((F(0),F(1,2),F(2),F(3))),[(rng.choice((bb,ee,ff)),rng.choice((True,False)))])]
    if family in (5,6,7):actions.append(('Optionc',F(2),[(aa,True),(ff,True)]))
    objectives=[(q,F(rng.randint(3,12)),F(rng.randint(-3,1)))]
    if family in (1,3,4,6,7):objectives.append((op('or',v(dd),neg(v(ee))),F(rng.randint(-3,5)),F(rng.randint(-2,3))))
    if family==6:objectives.append((v(gg),F(5,2),F(-1,2)))
    constraints=[]
    if family in (0,2,4,5,6,7):constraints.append((neg(v(ff)),rng.choice((F(0),F(1,4),F(1,2),F(1)))))
    if family in (4,6):constraints.append((v(ee),rng.choice((F(1,3),F(2,3),F(1)))))
    budget=rng.choice((None,None,F(1),F(2),F(4)))
    rng.shuffle(st);rng.shuffle(obs);rng.shuffle(actions)
    return st,priors,obs,actions,objectives,constraints,budget,family

def case(st,priors,obs,actions,objs,constraints,budget,l,index=0):
    per=[l]*len(st) if l!='mixed' else [LANG[(index+j)%3] for j in range(len(st))]
    ol=[l]*len(obs) if l!='mixed' else [LANG[(index+j+1)%3] for j in range(len(obs))]
    model=text_join(render_model(s,lang) for s,lang in zip(st,per))
    obs_text=text_join(render_assignment(s,lang,'obs') for s,lang in zip(obs,ol))
    prior,_=prior_text(priors,l,index)
    aa=[]
    for i,(name,cost,do) in enumerate(actions):
        dl=[l]*len(do) if l!='mixed' else [LANG[(index+i+j+2)%3] for j in range(len(do))]
        aa.append(dict(name=name,cost=str(cost),interventions=text_join(render_assignment(s,lang,'do') for s,lang in zip(do,dl))))
    oo=[dict(query=render_expr(q,l if l!='mixed' else LANG[(index+j)%3])+'?',whenTrue=str(y),whenFalse=str(n)) for j,(q,y,n) in enumerate(objs)]
    rr=[dict(query=render_expr(q,l if l!='mixed' else LANG[(index+j+1)%3])+'?',maxProbability=str(cap)) for j,(q,cap) in enumerate(constraints)]
    return (model,prior,obs_text,aa,oo,rr,None if budget is None else str(budget),l if l!='mixed' else 'auto')

def malformed_controls():
    base=['Input Rain. Rule Wet = Rain.','Probability Rain = 1/2.','',
          [{'name':'Baseline','interventions':'','cost':'0'},{'name':'Optiona','interventions':'Set Wet = true.','cost':'2'}],
          [{'query':'Wet?','whenTrue':'5','whenFalse':'-1'}],[],None,'en']
    changes=[]
    def change(fn):
        x=copy.deepcopy(base);fn(x);changes.append(x)
    change(lambda x:x.__setitem__(3,[]))
    change(lambda x:x[3].append(copy.deepcopy(x[3][0])))
    change(lambda x:x[3][0].__setitem__('cost','-1'))
    change(lambda x:x[3][0].__setitem__('cost',1))
    change(lambda x:x[3][0].__setitem__('cost','1/0'))
    change(lambda x:x[3][0].__setitem__('cost','1000001'))
    change(lambda x:x[3][0].__setitem__('name','True'))
    change(lambda x:x[3][0].__setitem__('interventions','Set Missing = true.'))
    change(lambda x:x[3][0].__setitem__('extra',True))
    change(lambda x:x.__setitem__(4,[]))
    change(lambda x:x[4][0].__setitem__('whenTrue','NaN'))
    change(lambda x:x[4][0].__setitem__('whenFalse',-1))
    change(lambda x:x[4][0].__setitem__('query','Missing?'))
    change(lambda x:x[4][0].__setitem__('query','Wet and Rain?'))
    change(lambda x:x[5].append({'query':'Wet?','maxProbability':'2'}))
    change(lambda x:x[5].append({'query':'Wet?','maxProbability':'-1/2'}))
    change(lambda x:x[5].append({'query':'Missing?','maxProbability':'1/2'}))
    change(lambda x:x[5].append({'query':'Wet?','maxProbability':0.5}))
    change(lambda x:x.__setitem__(6,'-1'))
    change(lambda x:x.__setitem__(6,1))
    change(lambda x:x.__setitem__(1,'Probability Wet = 1/2.'))
    change(lambda x:x.__setitem__(0,'Input Rain. Rule Wet = Wet.'))
    change(lambda x:x.__setitem__(7,'de'))
    change(lambda x:x.__setitem__(4,[copy.deepcopy(x[4][0]) for _ in range(5)]))
    change(lambda x:x.__setitem__(5,[{'query':'Wet?','maxProbability':'1'} for _ in range(4)]))
    change(lambda x:x.__setitem__(3,[{'name':'N'+chr(97+i),'interventions':'','cost':'0'} for i in range(9)]))
    return changes

def grid():
    counts={l:Counter() for l in LANG}
    st=[('input','Coin',None),('rule','Success',v('Coin'))]
    objs=[(v('Success'),F(12),F(0))]
    for prior,cost,cap in product((PRIORS[0],PRIORS[1],PRIORS[2],PRIORS[3],PRIORS[5],PRIORS[6]),
                                  (F(0),F(2),F(4),F(6),F(8),F(10)),(None,F(0),F(1,2),F(1))):
        priors={'Coin':prior};actions=[('Risky',F(0),[]),('Safe',cost,[('Success',True)])]
        cons=[] if cap is None else [(neg(v('Success')),cap)]
        refs,corners,summary,error=reference_decision(st,priors,[],actions,objs,cons,None)
        assert not error
        for l in LANG:
            args=case(st,priors,[],actions,objs,cons,None,l);out=reason(*args);c=counts[l];c['total']+=1
            cert=out.get('certificate',{})
            c['passed']+=verify(*args,cert) and cert.get('corners')==corners and cert.get('summary')==summary
    assert all(c['total']==c['passed']==144 for c in counts.values())
    return {l:dict(x) for l,x in counts.items()}

def stress():
    inputs=['N'+chr(97+i//26)+chr(97+i%26) for i in range(12)]
    st=[('input',x,None) for x in inputs]+[('rule','Signal',op('or',*map(v,inputs[:6]))),('rule','Alarm',op('or',v('Signal'),*map(v,inputs[6:])))]
    priors={n:(F(1,2),F(1,2)) for n in inputs}
    actions=[('Baseline',F(0),[]),('Safe',F(9),[('Alarm',True)]),('Disabled',F(0),[('Alarm',False)])]
    args=case(st,priors,[],actions,[(v('Alarm'),F(10),F(0))],[(neg(v('Alarm')),F(0))],None,'en')
    r=reason(*args);assert r.get('summary',{}).get('feasibleActions')==['Safe'] and verify(*args,r['certificate'])
    assert r['summary']['actions']['Baseline']['riskProbabilities']==[{'lower':'1/4096','upper':'1/4096'}]
    assert reason(*args,decision_budget=5)['decision']=='abstain'
    assert reason(*args,decision_verification_budget=5)['decision']=='abstain'
    return dict(exogenousInputs=12,contexts=4096,actions=3,robustFeasible=['Safe'],baselineRisk='1/4096',
                verificationPassed=True,inferenceBudgetAbstained=True,verifierBudgetAbstained=True)

def evaluate():
    rng=random.Random(SEED);modes={l:Counter() for l in (*LANG,'mixed')}
    families=Counter();classes=Counter();mut=Counter();inventory=[];same=0;samples=[];fail=[];corner_total=0;interior_checks=0;interior_defined=0;different=0;ties=0;dominance=0
    for i in range(WORLDS):
        st,priors,obs,actions,objs,cons,budget,family=make_world(rng,i)
        refs,corners,summary,error=reference_decision(st,priors,obs,actions,objs,cons,budget)
        families[str(family)]+=1
        identity=(st,[(n,str(lo),str(hi)) for n,(lo,hi) in sorted(priors.items())],obs,
                  [(n,str(c),d) for n,c,d in actions],[(q,str(y),str(n)) for q,y,n in objs],
                  [(q,str(cap)) for q,cap in cons],None if budget is None else str(budget))
        inventory.append(checksum(identity))
        classes[error if error else 'feasible' if summary['feasibleActions'] else 'no-feasible-action']+=1
        if not error:
            different+=summary['maximin']!=summary['minimaxRegret']
            ties+=len(summary['maximin'])>1 or len(summary['minimaxRegret'])>1
            dominance+=any(v['dominatedBy'] for v in summary['actions'].values())
            # Test interior midpoint(s) independently; feasible actions must
            # respect every cap, all utility bounds and worst-regret limits.
            inputs=next(iter(refs.values()))['inputs']
            ordered=[priors[n] for n in inputs]
            params=tuple((a+b)/2 for a,b in ordered)
            if any(a!=b for a,b in ordered):
                c=microstate_values(refs,actions,objs,cons,params);interior_checks+=1
                if F(c['evidenceMass']):
                    interior_defined+=1
                    vals={r['name']:F(r['expectedUtility']) for r in c['actions']}
                    feasible=summary['feasibleActions']
                    for r in c['actions']:
                        name=r['name'];info=summary['actions'][name];u=vals[name]
                        assert F(info['expectedUtility']['lower'])<=u<=F(info['expectedUtility']['upper'])
                        for j,z in enumerate(r['riskProbabilities']):
                            x=F(z);b=info['riskProbabilities'][j]
                            assert F(b['lower'])<=x<=F(b['upper'])
                            if name in feasible:assert x<=cons[j][1]
                        if name in feasible:assert max(vals[n] for n in feasible)-u<=F(info['worstRegret'])
        ir=[];ch=[];sh=[]
        for l in (*LANG,'mixed'):
            args=case(st,priors,obs,actions,objs,cons,budget,l,i);c=compile_input(*args)
            exact=(c.base.source.inputs==tuple(sorted(priors)) and c.base.priors==tuple((n,*priors[n]) for n in sorted(priors)) and
                   c.objectives==tuple(objs) and c.constraints==tuple(cons) and c.cost_budget==budget and
                   [(n,cost,src.interventions) for n,cost,src,_ in c.actions]==[(n,cost,tuple(sorted(do))) for n,cost,do in sorted(actions)])
            out=reason(*args);m=modes[l];m['total']+=1;m['exact_formalization']+=exact;ir.append(c.formal_sha256)
            if error:
                ok=out.get('decision')=='abstain' and out.get('reason')==error and out.get('summary') is None
                m['correct_abstentions']+=ok;ch.append(checksum(None));sh.append(checksum(error))
            else:
                cert=out.get('certificate',{})
                structural={x['name']:x['certificate'] for x in cert.get('sourceCertificates',[]) }
                ok=(verify(*args,cert) and cert.get('corners')==corners and cert.get('summary')==summary and
                    all(all(structural[n][k]==val for k,val in ref.items()) for n,ref in refs.items()) and
                    out.get('decision')==('verified-conditional-action-analysis' if summary['feasibleActions'] else 'verified-no-feasible-action'))
                m['certificates']+=ok;m['no_feasible_certificate']+=ok and not summary['feasibleActions']
                m['parameter_corners']+=len(corners);corner_total+=len(corners)
                ch.append(checksum(cert.get('corners')));sh.append(checksum(cert.get('summary')))
                if l=='en' and ok:
                    first=next(iter(summary['actions']));attacks=[]
                    bad=copy.deepcopy(cert);bad['summary']['maximin']=['Forged'];attacks.append(('maximin',bad))
                    bad=copy.deepcopy(cert);bad['summary']['minimaxRegret']=['Forged'];attacks.append(('minimax',bad))
                    bad=copy.deepcopy(cert);bad['summary']['feasibleActions']=['Forged'];attacks.append(('feasibility',bad))
                    bad=copy.deepcopy(cert);bad['summary']['actions'][first]['expectedUtility']['lower']='99999999';attacks.append(('utility_bound',bad))
                    bad=copy.deepcopy(cert);bad['summary']['actions'][first]['worstRegret']='99999999';attacks.append(('regret',bad))
                    bad=copy.deepcopy(cert);bad['summary']['actions'][first]['dominatedBy']=['Forged'];attacks.append(('dominance',bad))
                    bad=copy.deepcopy(cert);bad['corners'].pop();attacks.append(('omitted_corner',bad))
                    bad=copy.deepcopy(cert);bad['corners'].append(copy.deepcopy(bad['corners'][0]));attacks.append(('duplicate_corner',bad))
                    bad=copy.deepcopy(cert);bad['corners'][0]['actions'][0]['expectedUtility']='99999999';attacks.append(('corner_utility',bad))
                    bad=copy.deepcopy(cert);bad['sourceCertificates'][0]['certificate']['worlds'].pop();attacks.append(('structural_state',bad))
                    bad=copy.deepcopy(cert);bad['actionSettings'][0]['cost']='99999999';attacks.append(('cost',bad))
                    for kind,bad in attacks:
                        mut[kind+'_attempted']+=1;mut[kind+'_rejected']+=not verify(*args,bad)
                    changed=list(args);changed[0]+=' ';mut['input_replay_attempted']+=1;mut['input_replay_rejected']+=not verify(*changed,cert)
                if i<8:samples.append(dict(world=i,language=l,model=args[0],priors=args[1],observations=args[2],actions=args[3],objectives=args[4],constraints=args[5],costBudget=args[6],certificate=cert))
            m['passed']+=ok and exact
            if not ok or not exact:fail.append((i,l,'IR or decision mismatch'))
        inv=len(set(ir))==len(set(ch))==len(set(sh))==1;same+=inv
        if not inv:fail.append((i,'cross-language','IR/corners/summary mismatch'))
    controls=malformed_controls();rejected=sum(reason(*args)['decision']=='abstain' for args in controls)
    g=grid();s=stress()
    report=dict(schema='xsus-robust-decision-v1',seed=SEED,training_records=0,worlds=WORLDS,
                dataset='original synthetic conditional robust decision graph cases',world_inventory_sha256=checksum(inventory),
                families=dict(families),classification=dict(classes),languages={l:dict(x) for l,x in modes.items()},invariant_worlds=same,
                total_certified_parameter_corners=corner_total,interior_parameter_checks=interior_checks,defined_interior_checks=interior_defined,
                different_policy_sets_worlds=different,tied_policy_worlds=ties,dominance_worlds=dominance,
                exhaustive_grid=g,reject_controls=dict(total=len(controls),rejected=rejected),mutation_checks=dict(mut),stress=s,
                failures=fail,productionReady=False,sourceTruthVerified=False,utilitiesAssumed=True,actionsExecuted=False)
    assert not fail and same==WORLDS and len(set(inventory))==WORLDS and rejected==len(controls),report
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
