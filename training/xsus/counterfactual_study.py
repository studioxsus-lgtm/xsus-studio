"""Fresh synthetic SCM experiment; independent exhaustive equation satisfaction.

The reference enumerates full state assignments (including endogenous bits),
filters on equation truth and inputs, then pairs factual/alternate states.
No causal claims about observed real-world data and no model training.
"""
import argparse
from collections import Counter
import copy
from itertools import product
import json
from pathlib import Path
import random

from counterfactual_model import compile_input, reason, verify
from formalization_study import NAMES, LANG, checksum

SEED=836021
WORLDS=480
def v(x):return ('var',x)
def cn(x):return ('const',x)
def neg(x):return ('not',x)
def op(kind,*args):return (kind,tuple(args))

def render_expr(e,lang):
    kind=e[0]
    if kind=='var':return e[1]
    if kind=='const':
        return {'en':('false','true'),'sq':('e pavërtetë','e vërtetë'),'fr':('faux','vrai')}[lang][e[1]]
    if kind=='not':
        return '('+{'en':'not ','sq':'jo ','fr':'non '}[lang]+render_expr(e[1],lang)+')'
    join={'en':(' and ',' or ',' xor '),'sq':(' dhe ',' ose ',' xor '),'fr':(' et ',' ou ',' xor ')}[lang][('and','or','xor').index(kind)]
    return '('+join.join(render_expr(x,lang) for x in e[1])+')'

def render_model(st,lang):
    kind,n,e=st
    if kind=='input':return {'en':'Input ','sq':'Hyrje ','fr':'Entrée '}[lang]+n
    return {'en':'Rule ','sq':'Rregull ','fr':'Règle '}[lang]+n+' = '+render_expr(e,lang)
def render_assignment(pair,lang,section):
    n,b=pair;prefix={'en':('Observe ','Set '),'sq':('Vëzhgo ','Vendos '),'fr':('Observer ','Fixer ')}[lang][section=='do']
    return prefix+n+' = '+render_expr(cn(b),lang)
def text_join(items):
    items=list(items)
    return ('. '.join(items)+'.') if items else ''

def ref_eval(expr,state):
    """Integer truth-table evaluation on a complete assignment, not a graph
    evaluator; no recursion through causal parent equations."""
    k=expr[0]
    if k=='var':return int(state[expr[1]])
    if k=='const':return int(expr[1])
    if k=='not':return 1-ref_eval(expr[1],state)
    bits=tuple(ref_eval(c,state) for c in expr[1])
    if k=='and':
        out=1
        for bit in bits:out*=bit
        return out
    if k=='or':
        out=1
        for bit in bits:out*=1-bit
        return 1-out
    return (bits[0]+bits[1])%2

def reference(st,obs,interventions,query):
    inputs=sorted(n for k,n,e in st if k=='input')
    equations={n:e for k,n,e in st if k=='rule'}
    names=sorted((*inputs,*equations));do=dict(interventions)
    factual={};alternate={}
    # Exhaustively search all Boolean assignments satisfying the entirety
    # of structural equations. For the intervention, retain original
    # exogenous context as a key; an intervened input's original bit is free.
    for values in product((False,True),repeat=len(names)):
        state=dict(zip(names,values));ctx=tuple(state[x] for x in inputs)
        if all(int(state[n])==ref_eval(e,state) for n,e in equations.items()):
            assert ctx not in factual;factual[ctx]=state
        if all(state[n]==b for n,b in do.items()) and all(int(state[n])==ref_eval(e,state) for n,e in equations.items() if n not in do):
            choices=[(False,True) if x in do else (state[x],) for x in inputs]
            for original in product(*choices):
                assert original not in alternate;alternate[original]=state
    assert len(factual)==len(alternate)==2**len(inputs)
    rows=[]
    for ctx,f in sorted(factual.items()):
        if not all(f[n]==b for n,b in obs):continue
        cf=alternate[ctx]
        rows.append(dict(context=list(ctx),factual=[f[n] for n in names],counterfactual=[cf[n] for n in names],
                         factualOutcome=bool(ref_eval(query,f)),counterfactualOutcome=bool(ref_eval(query,cf)),
                         conditionCompatible=all(f[n]==b for n,b in interventions)))
    if not rows:return None
    def label(values):
        s=set(values)
        return 'incompatible' if not s else {frozenset({False}):'false',frozenset({True}):'true',frozenset({False,True}):'undetermined'}[frozenset(s)]
    transitions={k:0 for k in ('00','01','10','11')}
    for row in rows:transitions[f"{int(row['factualOutcome'])}{int(row['counterfactualOutcome'])}"]+=1
    changes=[r['counterfactualOutcome']!=r['factualOutcome'] for r in rows]
    directions={('increase' if r['counterfactualOutcome'] else 'decrease') for r in rows if r['counterfactualOutcome']!=r['factualOutcome']}
    conditioned=[r['factualOutcome'] for r in rows if r['conditionCompatible']]
    summary=dict(examinedContexts=len(factual),compatibleContexts=len(rows),factualLabel=label([r['factualOutcome'] for r in rows]),
                 counterfactualLabel=label([r['counterfactualOutcome'] for r in rows]),conditioningLabel=label(conditioned),conditioningContexts=len(conditioned),
                 transitions=transitions,effect='mixed-direction' if len(directions)==2 else next(iter(directions))+'-only' if directions else 'invariant',
                 possibleChange=any(changes),necessaryChange=all(changes))
    return dict(inputs=inputs,variables=names,worlds=rows,summary=summary)

def make_world(rng,index):
    family=index%8
    aa,bb,cc,dd,ee,ff,gg=rng.sample(NAMES,7)
    st=[('input',aa,None),('input',bb,None),('input',cc,None)]
    if family==0: # mediated chain
        st.extend([('rule',dd,op('and',v(aa),v(bb))),('rule',ee,op('or',v(dd),v(cc))),('rule',ff,neg(v(ee)))])
        do=[(rng.choice((aa,dd)),rng.choice((True,False)))];query=v(rng.choice((ee,ff)))
    elif family==1: # common cause / confounding
        st.extend([('rule',dd,v(aa)),('rule',ee,op('or',v(aa),v(bb))),('rule',ff,op('and',v(ee),v(cc)))])
        do=[(dd,rng.choice((True,False)))];query=v(rng.choice((ee,ff)))
    elif family==2: # collider
        st.extend([('rule',dd,op('or',v(aa),v(bb))),('rule',ee,op('and',v(aa),v(cc))),('rule',ff,v(dd))])
        do=[(rng.choice((aa,bb,dd)),rng.choice((True,False)))];query=v(rng.choice((bb,ee,ff)))
    elif family==3: # XOR heterogeneous effects
        st.extend([('rule',dd,op('xor',v(aa),v(bb))),('rule',ee,op('xor',v(dd),v(cc))),('rule',ff,v(ee))])
        do=[(aa,rng.choice((True,False)))];query=v(ff)
    elif family==4: # overdetermination / redundant sufficient paths
        st.extend([('rule',dd,op('or',v(aa),v(bb))),('rule',ee,op('or',v(bb),v(cc))),('rule',ff,op('or',v(dd),v(ee)))])
        do=[(rng.choice((aa,bb,dd)),False)];query=v(ff)
    elif family==5: # simultaneous intervention, descendant clamp
        st.extend([('rule',dd,op('and',v(aa),v(bb))),('rule',ee,op('xor',v(dd),v(cc))),('rule',ff,op('or',v(ee),v(dd)))])
        do=[(aa,rng.choice((True,False))),(ee,rng.choice((True,False)))];query=op('and',v(ff),neg(v(aa)))
    elif family==6: # nonmonotone nested gates and compound target
        st.extend([('rule',dd,op('or',v(aa),neg(v(bb)))),('rule',ee,op('and',v(dd),v(cc))),
                   ('rule',ff,op('xor',v(ee),v(bb))),('rule',gg,op('or',v(ff),neg(v(cc))))])
        do=[(rng.choice((bb,dd,ee)),rng.choice((True,False)))];query=op('or',op('and',v(gg),v(dd)),neg(v(ee)))
    else: # no-op or fixed constant, explicit intervention on exogenous
        st.extend([('rule',dd,cn(rng.choice((True,False)))),('rule',ee,op('xor',v(aa),v(dd))),('rule',ff,op('and',v(ee),v(bb),v(cc)))])
        do=[] if index%16==7 else [(aa,rng.choice((True,False))),(dd,rng.choice((True,False)))];query=v(ff)
    baseline=reference(st,[],[],query)
    world=rng.choice(baseline['worlds']);state=dict(zip(baseline['variables'],world['factual']))
    selected=rng.sample(list(state),rng.randint(0,3))
    # Every generated observation is compatible with at least one context.
    obs=[(n,state[n]) for n in selected]
    # Some collider scenarios explicitly condition on their common effect.
    if family==2:obs=[(dd,state[dd])]+[(n,state[n]) for n in selected if n!=dd]
    rng.shuffle(st);rng.shuffle(obs);rng.shuffle(do)
    return st,obs,do,query,family

# Authored adversarial contract controls (not an untouched external holdout).
REJECT=[
 ('en','Input Rain. Rule Wet = Rain. Rule Wet = Rain.','','Set Rain = false.','Wet?'),
 ('en','Input Rain. Rule Wet = Missing.','','Set Rain = false.','Wet?'),
 ('en','Input Rain. Rule Wet = Wet.','','Set Rain = false.','Wet?'),
 ('en','Input Rain. Rule Wet = Lamp. Rule Lamp = Wet.','','Set Rain = false.','Wet?'),
 ('en','Rule Wet = true.','','Set Wet = false.','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Observe Missing = true.','Set Rain = false.','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','Observe Wet = true. Observe Wet = false.','Set Rain = false.','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','','Set Rain = false. Set Rain = true.','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','','Set Missing = false.','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','','Set Rain = 1.','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','','Set Rain = false.','Missing?'),
 ('en','Input Rain. Rule Wet = (Rain and Rain or Rain).','','','Wet?'),
 ('en','Input Rain. Rule Wet = (Rain xor Rain xor Rain).','','','Wet?'),
 ('en','Input Rain. Rule Wet = (not Rain and Rain).','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','','','Rain or Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','','','(Wet)?'),
 ('en','Input True.','','','True?'),
 ('sq','Hyrje Rain. Rregull Wet = Wet.','','Vendos Rain = e pavërtetë.','Wet?'),
 ('sq','Hyrje Rain. Rregull Wet = Rain.','Vëzhgo Wet = e vërtetë.','Vendos Rain = e pavërtetë.','(Wet dhe Rain ose Wet)?'),
 ('sq','Hyrje Rain. Rregull Wet = Rain.','','Vendos Rain = false.','Wet?'),
 ('sq','Hyrje Rain. Rregull Wet = Missing.','','','Wet?'),
 ('fr','Entrée Rain. Règle Wet = Wet.','','Fixer Rain = faux.','Wet?'),
 ('fr','Entrée Rain. Règle Wet = Rain.','','Fixer Rain = 0.','Wet?'),
 ('fr','Entrée Rain. Règle Wet = Rain.','','','(Wet et Rain ou Wet)?'),
 ('auto','Input Rain. Règle Wet = (Rain and Rain).','','','Wet?'),
 ('auto','Input Rain. Rule Wet = Rain.','','Set Rain = faux.','Wet?'),
 ('auto','Input Rain. Rule Wet = Rain.\u200b','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain','','','Wet?'),
 ('en','Input Rain. Rule Wet = Rain.','','','Wet'),
 ('en','Input Rain. Rule Wet = Rain.','','','Wet??'),
 ('en','Input Rain. Rule Wet = Rain.',None,'','Wet?'),
 ('en','Input Rain. Rule Rain = false.','','','Rain?'),
]

def surface_case(st,obs,do,q,l,index=0):
    per=[l]*len(st) if l!='mixed' else [LANG[(index+j)%3] for j in range(len(st))]
    ol=[l]*len(obs) if l!='mixed' else [LANG[(index+j+1)%3] for j in range(len(obs))]
    dl=[l]*len(do) if l!='mixed' else [LANG[(index+j+2)%3] for j in range(len(do))]
    ql=l if l!='mixed' else LANG[(index+2)%3]
    m=text_join(render_model(s,lang) for s,lang in zip(st,per))
    obs_text=text_join(render_assignment(s,lang,'obs') for s,lang in zip(obs,ol))
    do_text=text_join(render_assignment(s,lang,'do') for s,lang in zip(do,dl))
    query=render_expr(q,ql)+'?'
    return m,obs_text,do_text,query,l if l!='mixed' else 'auto',per,ol,dl

def gate_table():
    counts={l:Counter() for l in LANG}
    for gate in ('and','or','xor'):
        st=[('input','Arta',None),('input','Besa',None),('rule','Drita',op(gate,v('Arta'),v('Besa')))]
        for states in product((None,False,True),repeat=3):
            obs=[(n,b) for n,b in zip(('Arta','Besa','Drita'),states) if b is not None]
            for do in ([],[('Arta',False)],[('Arta',True)],[('Drita',False)],[('Drita',True)],[('Arta',False),('Besa',True)]):
                q=v('Drita');gold=reference(st,obs,do,q)
                for l in LANG:
                    m,o,d,query,mode,*_=surface_case(st,obs,do,q,l);out=reason(m,o,d,query,mode);c=counts[l];c['total']+=1
                    if gold is None:
                        c['incompatible']+=1
                        c['passed']+=out.get('decision')=='abstain' and out.get('reason')=='incompatible-observations'
                    else:
                        c['compatible']+=1
                        cert=out.get('certificate',{})
                        c['passed']+=verify(m,o,d,query,mode,cert) and all(cert[k]==val for k,val in gold.items())
    assert all(c['total']==c['passed']==486 for c in counts.values())
    return {k:dict(x) for k,x in counts.items()}

def stress():
    inputs=['N'+chr(97+i//26)+chr(97+i%26) for i in range(12)]
    st=[('input',x,None) for x in inputs]
    st.append(('rule','Signal',op('or',*map(v,inputs[:6]))))
    st.append(('rule','Alarm',op('or',v('Signal'),*map(v,inputs[6:]))))
    q=v('Alarm');m,o,d,query,mode,*_=surface_case(st,[],[('Alarm',False)],q,'en');r=reason(m,o,d,query,mode)
    assert r.get('label')=='false' and verify(m,o,d,query,mode,r['certificate'])
    assert r['summary']['compatibleContexts']==4096 and r['summary']['transitions']=={'00':1,'01':0,'10':4095,'11':0}
    assert reason(m,o,d,query,mode,budget=50)['decision']=='abstain'
    assert reason(m,o,d,query,mode,verification_budget=50)['decision']=='abstain'
    assert reason(m+' Input Extra.',o,d,query,mode)['decision']=='abstain'
    return dict(exogenousInputs=12,examinedContexts=4096,compatibleContexts=4096,
                transitions=r['summary']['transitions'],inferenceWorkUnits=r['stats']['workUnits'],
                verification_passed=True,inference_budget_abstained=True,verifier_budget_abstained=True,excess_inputs_abstained=True)

def evaluate():
    rng=random.Random(SEED);modes={l:Counter() for l in (*LANG,'mixed')}
    labels=Counter();effects=Counter();families=Counter();mut=Counter();inventory=[];same=0;samples=[];failures=[];total_world_pairs=0;contrast=0
    for i in range(WORLDS):
        st,obs,do,q,family=make_world(rng,i);gold=reference(st,obs,do,q);assert gold is not None
        g=gold['summary'];labels[g['counterfactualLabel']]+=1;effects[g['effect']]+=1;families[str(family)]+=1
        contrast+=g['conditioningLabel']!=g['counterfactualLabel']
        inventory.append(checksum((st,obs,do,q)));ir=[];world_hashes=[];summary_hashes=[]
        for l in (*LANG,'mixed'):
            m,o,d,query,mode,per,ol,dl=surface_case(st,obs,do,q,l,i);c=compile_input(m,o,d,query,mode)
            exact=(c.inputs==tuple(gold['inputs']) and c.variables==tuple(gold['variables']) and
                   c.equations==tuple(sorted((n,e) for k,n,e in st if k=='rule')) and c.observations==tuple(sorted(obs)) and
                   c.interventions==tuple(sorted(do)) and c.query==q and list(c.model_languages)==per and list(c.observation_languages)==ol and list(c.intervention_languages)==dl)
            out=reason(m,o,d,query,mode);cert=out.get('certificate',{})
            ok=verify(m,o,d,query,mode,cert) and out.get('label')==g['counterfactualLabel'] and all(cert[k]==val for k,val in gold.items())
            counts=modes[l];counts['total']+=1;counts['exact_formalization']+=exact;counts['verified_exact_worlds_and_effects']+=ok
            counts['compatible_world_pairs']+=len(gold['worlds']);total_world_pairs+=len(gold['worlds'])
            ir.append(c.formal_sha256);world_hashes.append(checksum(cert.get('worlds')));summary_hashes.append(checksum(cert.get('summary')))
            if not exact or not ok:failures.append((i,l,'IR or certificate'))
            if l=='en':
                attacks=[]
                bad=copy.deepcopy(cert);bad['summary']['compatibleContexts']+=1;attacks.append(('count',bad))
                bad=copy.deepcopy(cert);bad['summary']['effect']='invariant' if g['effect']!='invariant' else 'mixed-direction';attacks.append(('effect',bad))
                bad=copy.deepcopy(cert);bad['worlds'].pop();attacks.append(('omission',bad))
                bad=copy.deepcopy(cert);bad['worlds'].append(copy.deepcopy(bad['worlds'][0]));attacks.append(('duplicate',bad))
                for field in ('context','factual','counterfactual'):
                    bad=copy.deepcopy(cert);bad['worlds'][0][field][0]=not bad['worlds'][0][field][0];attacks.append((field,bad))
                for field in ('factualOutcome','counterfactualOutcome','conditionCompatible'):
                    bad=copy.deepcopy(cert);bad['worlds'][0][field]=not bad['worlds'][0][field];attacks.append((field,bad))
                for label,bad in attacks:
                    mut[label+'_attempted']+=1;mut[label+'_rejected']+=not verify(m,o,d,query,mode,bad)
                mut['input_replay_attempted']+=1;mut['input_replay_rejected']+=not verify(m+' ',o,d,query,mode,cert)
            if i<8:samples.append(dict(world=i,language=l,model=m,observations=o,interventions=d,query=query,certificate=cert))
        invariant=len(set(ir))==len(set(world_hashes))==len(set(summary_hashes))==1
        same+=invariant
        if not invariant:failures.append((i,'cross-language','IR/worlds/summary mismatch'))
    rejected=sum(reason(m,o,d,q,l)['decision']=='abstain' for l,m,o,d,q in REJECT)
    table=gate_table();stress_result=stress()
    report=dict(schema='xsus-counterfactual-v1',seed=SEED,training_records=0,worlds=WORLDS,
                dataset='original synthetic acyclic deterministic Boolean SCM graph cases',
                world_inventory_sha256=checksum(inventory),labels=dict(labels),effects=dict(effects),families=dict(families),
                languages={l:dict(c) for l,c in modes.items()},invariant_worlds=same,total_compatible_world_pairs=total_world_pairs,
                conditioning_vs_intervention_label_differences=contrast,gate_table=table,reject_controls=dict(total=len(REJECT),rejected=rejected),
                mutation_checks=dict(mut),stress=stress_result,failures=failures,productionReady=False,
                sourceTruthVerified=False,causalModelAssumed=True,probabilitiesEstimated=False)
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
