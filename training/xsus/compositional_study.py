"""Fresh synthetic graph/query benchmark; no model fitting or prior dataset.
The renderer is independent of the runtime parser; gold enumerates finite
substitutions rather than using the runtime's indexed/delta joins.
"""
import argparse
from collections import Counter
import copy
from itertools import product
import json
from pathlib import Path
import random

from compositional_model import compile_input, reason, verify
from formalization_study import ATTR, REL, NAMES, LANG, checksum

SEED=834012
WORLDS=640
V=('?x','?y','?z','?w')
X,Y,Z,W=V
LABELS={(True,False):'true',(False,True):'false',(False,False):'unknown',(True,True):'conflict'}

def a(s,p,o=None,sign=True):return (s,p,o,sign)
def opposite(atom):return (*atom[:3],not atom[3])
def leaf(atom):return ('atom',atom)
def group(op,*children):return (op,tuple(children))
def render_atom(atom,lang):
    s,p,o,pol=atom
    def var(v):return v[1:].upper() if v in V else v
    i=LANG.index(lang)
    if o is None:
        row=next(row for row in ATTR if row[0]==p)
        phrase=(('is','is not'),('është','nuk është'),('est','n’est pas'))[i][not pol]
        return f'{var(s)} {phrase} {row[i+1]}'
    row=next(row for row in REL if row[0]==p)
    return f'{var(s)} {row[1+2*i+int(not pol)]} {var(o)}'

def render_statement(st,lang):
    kind,value=st
    if kind=='fact':return render_atom(value,lang)
    body,head=value
    start,join,end=(('If ',' and ',' then '),('Nëse ',' dhe ',' atëherë '),('Si ',' et ',' alors '))[LANG.index(lang)]
    return start+join.join(render_atom(p,lang) for p in body)+end+render_atom(head,lang)

def render_query(q,lang):
    kind,child=q
    if kind=='atom':return render_atom(child,lang)
    word={'en':{'and':' and ','or':' or '},'sq':{'and':' dhe ','or':' ose '},'fr':{'and':' et ','or':' ou '}}[lang][kind]
    return '('+word.join(render_query(x,lang) for x in child)+')'

def query_atoms(q):
    if q[0]=='atom':return [q[1]]
    return [a for c in q[1] for a in query_atoms(c)]

def gold(statements,query):
    """Reference brute-force Cartesian grounding of the small graphs, then
    repeated set saturation. No runtime grammar, join, grounding or verifier."""
    known={v for k,v in statements if k=='fact'}
    rules=[v for k,v in statements if k=='rule']
    atoms=list(known)+query_atoms(query)
    for body,head in rules:atoms.extend((*body,head))
    names=sorted({x for atom in atoms for x in (atom[0],atom[2]) if x is not None and x not in V})
    grounded=[]
    for body,head in rules:
        variables=sorted({x for atom in (*body,head) for x in (atom[0],atom[2]) if x in V})
        for vals in product(names,repeat=len(variables)):
            m=dict(zip(variables,vals))
            def sub(atom):return (m.get(atom[0],atom[0]),atom[1],m.get(atom[2],atom[2]),atom[3])
            grounded.append((tuple(sub(x) for x in body),sub(head)))
    while True:
        new={head for premises,head in grounded if all(x in known for x in premises)}-known
        if not new:break
        known|=new
    def ev(q):
        if q[0]=='atom':
            return ({'p'} if q[1] in known else set())|({'n'} if opposite(q[1]) in known else set())
        support=[ev(x) for x in q[1]]
        # Positive AND is intersection, negative AND is union; OR is dual.
        inter=set.intersection(*support);union=set.union(*support)
        if q[0]=='and':return (inter&{'p'})|(union&{'n'})
        return (union&{'p'})|(inter&{'n'})
    signs=ev(query)
    return known,LABELS['p' in signs,'n' in signs],len(grounded)

def generate(rng,index,label):
    """Eight distinct graph motifs; balanced query labels; source order and
    lexical assignments randomized. Four variables in each nontrivial motif."""
    family=index%8
    u,v,w,z,d,e=rng.sample(NAMES,6)
    p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11=rng.sample([r[0] for r in ATTR],12)
    r,s,t,h,j,k=rng.sample([r[0] for r in REL],6)
    stm=[]
    def f(atom):stm.append(('fact',atom))
    def rule(body,head):stm.append(('rule',(tuple(body),head)))
    # Noise with distinct predicates/subjects, plus genuine disconnected facts.
    f(a(d,p10));f(a(e,p11,sign=False));f(a(d,k,e))
    root=a(u,h,z,sign=rng.choice((True,False)))
    # Evidence for signed target specified only in formal graph.
    positive=label in ('true','conflict');negative=label in ('false','conflict')
    requested=[root] if positive else []
    if negative:requested.append(opposite(root))
    if family==0: # 4-entity linear chain, three distinct binary relations
        f(a(u,r,v));f(a(v,s,w));f(a(w,t,z));f(a(w,r,e))
        body=[a(X,r,Y),a(Y,s,Z),a(Z,t,W)];head=lambda sign:a(X,h,W,sign)
    elif family==1: # diamond join requiring common endpoints
        f(a(u,r,v));f(a(u,s,w));f(a(v,t,z));f(a(w,j,z));f(a(w,j,e))
        body=[a(X,r,Y),a(X,s,Z),a(Y,t,W),a(Z,j,W)];head=lambda sign:a(X,h,W,sign)
    elif family==2: # reversed edge and explicit negative premises
        f(a(v,r,u,False));f(a(v,s,w));f(a(z,t,w,False));f(a(v,r,e))
        body=[a(Y,r,X,False),a(Y,s,Z),a(W,t,Z,False)];head=lambda sign:a(X,h,W,sign)
    elif family==3: # multi-round derivation: four-variable join derives a
        # new edge, then uses it in an additional relation/attribute rule.
        f(a(u,r,v));f(a(v,s,w));f(a(w,t,z));f(a(z,p0))
        rule([a(X,r,Y),a(Y,s,Z),a(Z,t,W)],a(X,j,W))
        rule([a(X,j,W),a(W,p0)],a(X,p1))
        body=[a(X,j,W),a(X,p1)];head=lambda sign:a(X,h,W,sign)
    elif family==4: # join repeated variable and explicit constant constraint
        f(a(u,r,v));f(a(v,s,w));f(a(w,t,z));f(a(z,j,z));f(a(w,t,e));f(a(e,j,d))
        body=[a(X,r,Y),a(Y,s,Z),a(Z,t,W),a(W,j,W)];head=lambda sign:a(X,h,W,sign)
    elif family==5: # disconnected body components with 4 variables & constants
        f(a(u,r,v));f(a(w,s,z));f(a(v,p0));f(a(w,p1));f(a(e,p1))
        body=[a(X,r,Y),a(Z,s,W),a(Y,p0),a(Z,p1),a(d,p10)];head=lambda sign:a(X,h,W,sign)
    elif family==6: # cycle-safe transitive relation plus 4-variable join
        f(a(u,r,v));f(a(v,r,w));f(a(w,r,z));f(a(z,r,v));f(a(z,p0))
        rule([a(X,r,Y),a(Y,r,Z)],a(X,r,Z))
        body=[a(X,r,Y),a(Y,r,Z),a(Z,r,W),a(W,p0)];head=lambda sign:a(X,h,W,sign)
    else: # parallel 4-var rule joined on a fixed guard; multiple derivations
        f(a(u,r,v));f(a(v,s,w));f(a(w,t,z));f(a(u,p0));f(a(z,p1,sign=False))
        rule([a(X,r,Y),a(Y,s,Z),a(Z,t,W)],a(X,j,W))
        body=[a(X,r,Y),a(Y,s,Z),a(Z,t,W),a(X,p0),a(W,p1,sign=False)]
        head=lambda sign:a(X,h,W,sign)
    for target in requested:rule(body,head(target[3]))
    # Add unattainable rule with bound variables for every target polarity,
    # and inert cycles unrelated to query, including unknown worlds.
    rule([a(X,r,Y),a(Y,s,Z),a(Z,t,W),a(d,p9)],a(X,h,W))
    rule([a(X,p8)],a(X,p9));rule([a(X,p9)],a(X,p8))
    # Compose with explicitly true/false literals and nested neutral groups.
    truth=a(u,p2);falsehood=a(z,p3)
    f(truth);f(opposite(falsehood));missing=a(e,p4)
    if index%5==0:q=group('and',leaf(root),leaf(truth))
    elif index%5==1:q=group('or',leaf(root),leaf(falsehood))
    elif index%5==2:q=group('and',group('or',leaf(root),leaf(falsehood)),leaf(truth))
    elif index%5==3:q=group('or',group('and',leaf(root),leaf(truth)),leaf(falsehood))
    else:q=group('and',group('or',leaf(truth),leaf(missing)),group('or',leaf(root),leaf(falsehood)))
    rng.shuffle(stm)
    return stm,q,family

# Authored adversarial controls target scope, undefined names, syntax,
# free variables and malformed Boolean expressions; they are development tests.
REJECT=[
 ('en','Arta is calm.','Arta is calm and Besa is active?'),
 ('en','Arta is calm.','(Arta is calm and Besa is active or Drita is ready)?'),
 ('en','Arta is calm.','((Arta is calm and Besa is active)?'),
 ('en','Arta is calm.','(Arta is calm or )?'),
 ('en','Arta is calm.','(Arta is calm)?'),
 ('en','Arta is calm.','(X is calm or Arta is calm)?'),
 ('en','Arta is calm. If X is calm then W is ready.','Arta is ready?'),
 ('en','Arta is calm. If X is calm or X is active then X is ready.','Arta is ready?'),
 ('en','Arta is calm. If X is calm then X is ready and X is active.','Arta is ready?'),
 ('en','Arta is calm.','(Arta is calm xor Besa is active)?'),
 ('en','Arta is calm.','(Arta is calm and not (Besa is active or Arta is ready))?'),
 ('sq','Arta është e qetë.','Arta është e qetë dhe Besa është aktive?'),
 ('sq','Arta është e qetë.','(Arta është e qetë dhe Besa është aktive ose Drita është e gatshme)?'),
 ('sq','Arta është e qetë.','(Arta është e qetë ose)?'),
 ('sq','Arta është e qetë. Nëse X është e qetë atëherë Z është aktive.','Arta është aktive?'),
 ('sq','Arta është e qetë.','(Arta është e qetë dhe W është aktive)?'),
 ('fr','Arta est calme.','Arta est calme et Besa est active?'),
 ('fr','Arta est calme.','(Arta est calme et Besa est active ou Drita est prête)?'),
 ('fr','Arta est calme.','(Arta est calme ou )?'),
 ('fr','Arta est calme. Si X est calme alors Z est active.','Arta est active?'),
 ('fr','Arta est calme.','(Arta est calme et Y est active)?'),
 ('auto','Arta est calme.','(Arta is calm et Besa est active)?'),
 ('auto','Arta est calme. Si X est calme then X is ready.','Arta est prête?'),
 ('auto','Arta est calme.\u200b','Arta est calme?'),
 ('auto','Arta is calm.','(Arta is calm and Arta is calm)??'),
 ('en','Arta is calm. If X is calm then U is ready.','Arta is ready?'),
]

def truth_table():
    """All 16 two-leaf evidence-pairs for each connective, independently
    enumerated over ground facts, including conflict and unknown."""
    results=Counter()
    states=((True,False),(False,True),(False,False),(True,True))
    for lang in LANG:
        for i,j in product(range(4),repeat=2):
            left=a('Arta','calm');right=a('Besa','active')
            facts=[a('Drita','ready')]
            for atom,state in ((left,states[i]),(right,states[j])):
                if state[0]:facts.append(atom)
                if state[1]:facts.append(opposite(atom))
            t='. '.join(render_atom(x,lang) for x in facts)+'.'
            # Explicit four-valued table, in T,F,U,C order.
            tables={'and':(('true','false','unknown','conflict'),('false','false','false','false'),
                          ('unknown','false','unknown','false'),('conflict','false','false','conflict')),
                    'or':(('true','true','true','true'),('true','false','unknown','conflict'),
                          ('true','unknown','unknown','true'),('true','conflict','true','conflict'))}
            for op in ('and','or'):
                q=render_query(group(op,leaf(left),leaf(right)),lang)+'?'
                out=reason(t,q,lang)
                results['total']+=1
                results['passed']+=out.get('label')==tables[op][i][j] and verify(t,q,lang,out.get('certificate'))
    return results

def deep_query_study():
    """Random nested Boolean trees with arbitrary four-valued leaf evidence.
    De Morgan dual is constructed by flipping signed leaves and operators.
    Independent gold evaluates each base and dual, not neutral wrappers."""
    rng=random.Random(SEED+91)
    counts={l:Counter() for l in (*LANG,'mixed')}
    labels=Counter();inventory=[];max_depth=0
    def dual(q):
        if q[0]=='atom':return leaf(opposite(q[1]))
        return group('or' if q[0]=='and' else 'and',*(dual(c) for c in q[1]))
    def depth(q):return 0 if q[0]=='atom' else 1+max(depth(c) for c in q[1])
    def tree(atoms):
        if len(atoms)==1:return leaf(atoms[0])
        split=rng.randint(1,len(atoms)-1)
        return group(rng.choice(('and','or')),tree(atoms[:split]),tree(atoms[split:]))
    for i in range(240):
        names=rng.sample(NAMES,6)
        props=rng.sample([r[0] for r in ATTR],6)
        atoms=[a(n,p,sign=rng.choice((True,False))) for n,p in zip(names,props)]
        stm=[('fact',a(names[0],'know',names[1]))]
        for atom in atoms:
            pos,neg=rng.choice(((True,False),(False,True),(True,True),(False,False)))
            if pos:stm.append(('fact',atom))
            if neg:stm.append(('fact',opposite(atom)))
        rng.shuffle(stm)
        # Repeated leaves and negative literals allowed. Restrict explicit
        # grouping to depth 2..6 and the engine's declared node bounds.
        while True:
            operands=rng.sample(atoms,6)+rng.choices(atoms,k=rng.randint(2,7))
            rng.shuffle(operands);q=tree(operands)
            if 3<=depth(q)<=6:break
        other=dual(q);max_depth=max(max_depth,depth(q))
        known,label,_=gold(stm,q);known2,label2,_=gold(stm,other)
        assert known==known2 and label2=={'true':'false','false':'true','unknown':'unknown','conflict':'conflict'}[label]
        labels[label]+=1;inventory.append(checksum((stm,q)))
        for mode in (*LANG,'mixed'):
            per=[mode]*len(stm) if mode!='mixed' else [LANG[(i+j)%3] for j in range(len(stm))]
            qlang=mode if mode!='mixed' else LANG[(i+1)%3]
            language=mode if mode!='mixed' else 'auto'
            theory='. '.join(render_statement(st,l) for st,l in zip(stm,per))+'.'
            outcomes=[]
            for ast,expected in ((q,label),(other,label2)):
                text=render_query(ast,qlang)+'?';out=reason(theory,text,language)
                compiled=compile_input(theory,text,language)
                ok=(compiled.query==ast and out.get('label')==expected and verify(theory,text,language,out.get('certificate')) and
                    {tuple(n['atom']) for n in out.get('certificate',{}).get('proofDag',[])}==known)
                counts[mode]['total']+=1;counts[mode]['passed']+=ok
                outcomes.append(out.get('label'))
            counts[mode]['dual_pairs']+=outcomes==[label,label2]
    assert len(set(inventory))==240 and all(c['total']==c['passed']==480 and c['dual_pairs']==240 for c in counts.values())
    return dict(worlds=240,base_labels=dict(labels),max_query_depth=max_depth,
                world_inventory_sha256=checksum(inventory),languages={l:dict(c) for l,c in counts.items()})

def stress():
    # 40 entities, 39 edges, 4 variables. Compare the exact closed set to an
    # independently constructed 3-edge path inventory instead of 40^4 expansion.
    names=['N'+chr(97+i//26)+chr(97+i%26) for i in range(40)]
    stm=[('fact',a(names[i],'know',names[i+1])) for i in range(39)]
    stm.append(('rule',((a(X,'know',Y),a(Y,'know',Z),a(Z,'know',W)),a(X,'help',W))))
    theory='. '.join(render_statement(x,'en') for x in stm)+'.'
    q=render_query(group('and',leaf(a(names[0],'help',names[3])),leaf(a(names[36],'help',names[39]))),'en')+'?'
    expected={v for k,v in stm if k=='fact'}|{a(names[i],'help',names[i+3]) for i in range(37)}
    result=reason(theory,q,'en');cert=result.get('certificate',{})
    known={tuple(x['atom']) for x in cert.get('proofDag',[])}
    assert result.get('label')=='true' and known==expected and verify(theory,q,'en',cert)
    assert reason(theory,q,'en',budget=20)['decision']=='abstain'
    assert reason(theory,q,'en',verification_budget=20)['decision']=='abstain'
    return dict(entities=40,cartesian_binding_candidates=40**4,derived_paths=37,exact_closure_atoms=len(expected),
                solver_join_work_units=result['stats']['matchChecks'],verification_passed=True,
                inference_budget_abstained=True,verification_budget_abstained=True)

def evaluate():
    rng=random.Random(SEED);mode_counts={l:Counter() for l in (*LANG,'mixed')}
    labels=Counter();families=Counter();mut=Counter();hashes=[];distinct=set();invariant=0;failures=[];samples=[];gold_grounded=0
    for i in range(WORLDS):
        requested=('true','false','unknown','conflict')[(i//8)%4]
        stm,q,family=generate(rng,i,requested);closure,label,grounded=gold(stm,q)
        assert requested==label,(i,requested,label)
        gold_grounded+=grounded
        h=checksum((stm,q));assert h not in distinct
        distinct.add(h);hashes.append(h);labels[label]+=1;families[str(family)]+=1
        ir=[];dags=[];evidence=[]
        for lang in (*LANG,'mixed'):
            per=[lang]*len(stm) if lang!='mixed' else [LANG[(i+j)%3] for j in range(len(stm))]
            qlang=lang if lang!='mixed' else LANG[(i+2)%3];mode=lang if lang!='mixed' else 'auto'
            theory='. '.join(render_statement(x,l) for x,l in zip(stm,per))+'.'
            query=render_query(q,qlang)+'?'
            c=compile_input(theory,query,mode)
            facts=tuple(('s'+str(j),x) for j,(k,x) in enumerate(stm,1) if k=='fact')
            rules=tuple(('s'+str(j),x) for j,(k,x) in enumerate(stm,1) if k=='rule')
            exact=(c.facts==facts and c.rules==rules and c.query==q and [x[1] for x in c.source_languages]==per and c.query_language==qlang)
            out=reason(theory,query,mode);cert=out.get('certificate',{})
            verified=(out.get('label')==label and verify(theory,query,mode,cert) and {tuple(x['atom']) for x in cert.get('proofDag',[])}==closure)
            m=mode_counts[lang];m['total']+=1;m['exact_formalization']+=exact;m['verified_exact_closure_and_label']+=verified
            m['four_variable_certificates']+=out.get('stats',{}).get('maxBindingArity',0)==4
            m['derived_atoms']+=out.get('stats',{}).get('derivedAtoms',0)
            m['multiround_certificates']+=out.get('stats',{}).get('rounds',0)>=2
            ir.append(c.formal_sha256);dags.append(checksum(cert.get('proofDag')));evidence.append(checksum(cert.get('queryEvidence')))
            if not exact or not verified:failures.append((i,lang,'IR or certificate'))
            if lang=='en':
                # Mutate different parts of a complete certificate and require rejection.
                changed=[]
                bad=copy.deepcopy(cert);bad['label']='unknown' if label!='unknown' else 'true';changed.append(('label',bad))
                bad=copy.deepcopy(cert);bad['queryEvidence']['positive']=not bad['queryEvidence']['positive'];changed.append(('query_evidence',bad))
                bad=copy.deepcopy(cert);bad['proofDag'].pop(0);changed.append(('missing_node',bad))
                bad=copy.deepcopy(cert);bad['proofDag'][0]['source']='s999';changed.append(('source',bad))
                bad=copy.deepcopy(cert);bad['proofDag'][0]['atom'][3]=not bad['proofDag'][0]['atom'][3];changed.append(('polarity',bad))
                bad=copy.deepcopy(cert);bad['proofDag'][0]['binding']['?x']='Arta';changed.append(('binding',bad))
                bad=copy.deepcopy(cert);bad['proofDag'].append(copy.deepcopy(bad['proofDag'][0]));changed.append(('duplicate',bad))
                for kind,bad in changed:
                    mut[kind+'_attempted']+=1;mut[kind+'_rejected']+=not verify(theory,query,mode,bad)
                mut['input_replay_attempted']+=1;mut['input_replay_rejected']+=not verify(theory+' ',query,mode,cert)
                # Additional attack on genuinely derived node, when present.
                derived=next((j for j,n in enumerate(cert['proofDag']) if n['premises']),None)
                if derived is not None:
                    bad=copy.deepcopy(cert);bad['proofDag'][derived]['premises'].pop()
                    mut['premise_attempted']+=1;mut['premise_rejected']+=not verify(theory,query,mode,bad)
            if i in (0,8,16,24):samples.append(dict(world=i,language=lang,theory=theory,query=query,label=label,certificate=cert,stats=out.get('stats')))
        same=len(set(ir))==len(set(dags))==len(set(evidence))==1
        invariant+=same
        if not same:failures.append((i,'mixed','cross-language mismatch'))
    rejected=sum(reason(t,q,l)['decision']=='abstain' for l,t,q in REJECT)
    table=truth_table()
    stress_result=stress()
    deep=deep_query_study()
    report=dict(schema='xsus-compositional-v1',seed=SEED,training_records=0,worlds=WORLDS,
                dataset='original synthetic controlled-language graph and composite query worlds',
                world_inventory_sha256=checksum(hashes),labels=dict(labels),families=dict(families),
                languages={l:dict(c) for l,c in mode_counts.items()},invariant_worlds=invariant,
                oracle_grounded_rules=gold_grounded,truth_table_checks=dict(table),
                reject_controls=dict(total=len(REJECT),rejected=rejected),mutation_checks=dict(mut),stress=stress_result,
                deep_query_duality=deep,failures=failures,productionReady=False,sourceTruthVerified=False)
    assert not failures and invariant==WORLDS and table['total']==table['passed'] and rejected==len(REJECT),report
    for k in mut:
        if k.endswith('_attempted'):assert mut[k]==mut[k.replace('_attempted','_rejected')],k
    return report,samples

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    report,samples=evaluate();args.output.mkdir(parents=True,exist_ok=True)
    (args.output/'comparison-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
    (args.output/'sample-certificates.json').write_text(json.dumps(samples,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
    print(json.dumps(report,ensure_ascii=False,sort_keys=True,indent=2))
if __name__=='__main__':main()
