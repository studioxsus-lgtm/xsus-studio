"""Fresh finite-domain contract study with independent exhaustive gold.

No learned parameters, old scenarios, or unrestricted natural-language claims.
Reference rule closure enumerates assignments. Cardinality signs are evaluated
by enumerating subsets of the declared population, not runtime count formulas.
"""
import argparse
from collections import Counter
import copy
from itertools import product,combinations
import json
from pathlib import Path
import random

from quantified_model import compile_input, reason, verify
from compositional_study import render_atom, render_statement
from formalization_study import ATTR, REL, NAMES, LANG, checksum

SEED=835019
WORLDS=480
V=('?x','?y','?z','?w')
X,Y,Z,W=V
LABELS={(True,False):'true',(False,True):'false',(False,False):'unknown',(True,True):'conflict'}
STATES=((True,False),(False,True),(False,False),(True,True))
def a(s,p,o=None,sign=True):return (s,p,o,sign)
def opp(atom):return (*atom[:3],not atom[3])
def leaf(atom):return ('atom',atom)
def eq(x,y,sign=True):return ('eq',x,y,sign)
def group(kind,*children):return (kind,tuple(children))
def quant(kind,var,child,k=None):return (kind,var,k,child)
def var(v):return v[1:].upper() if v in V else v

def render_query(q,l):
    op=q[0]
    if op=='atom':return render_atom(q[1],l)
    if op=='eq':
        phrases={'en':(' equals ',' differs from '),'sq':(' është i njëjtë me ',' është i ndryshëm nga '),'fr':(' est identique à ',' est différent de ')}
        return var(q[1])+phrases[l][not q[3]]+var(q[2])
    if op in ('and','or'):
        join={'en':(' and ',' or '),'sq':(' dhe ',' ose '),'fr':(' et ',' ou ')}[l][op=='or']
        return '('+join.join(render_query(x,l) for x in q[1])+')'
    prefixes={'en':('Every','Exists','At least','At most','Exactly'),
              'sq':('Për çdo','Ekziston','Të paktën','Jo më shumë se','Pikërisht'),
              'fr':('Pour tout','Il existe','Au moins','Au plus','Exactement')}
    prefix=prefixes[l][('forall','exists','atleast','atmost','exactly').index(op)]
    _,v,k,c=q
    return '('+prefix+('' if k is None else ' '+str(k))+' '+var(v)+': '+render_query(c,l)+')'

def reference_closure(stm,domain):
    facts={val for kind,val in stm if kind=='fact'};ground=[]
    for kind,val in stm:
        if kind!='rule':continue
        body,head=val
        vs=sorted({v for atom in (*body,head) for v in (atom[0],atom[2]) if v in V})
        for values in product(domain,repeat=len(vs)):
            env=dict(zip(vs,values))
            def sub(atom):return tuple(env.get(v,v) if i in (0,2) else v for i,v in enumerate(atom))
            ground.append((tuple(sub(x) for x in body),sub(head)))
    while True:
        additions={h for body,h in ground if set(body)<=facts}-facts
        if not additions:return facts
        facts|=additions

def reference_evidence(ast,known,domain,env=None):
    """Gold witness enumeration, including all k-subsets for at-least.
    Whole evidence tree is generated independently for exact comparison."""
    env={} if env is None else env
    op=ast[0]
    if op=='atom':
        atom=tuple(env.get(x,x) if i in (0,2) else x for i,x in enumerate(ast[1]))
        return dict(kind=op,atom=list(atom),positive=atom in known,negative=opp(atom) in known)
    if op=='eq':
        l=env.get(ast[1],ast[1]);r=env.get(ast[2],ast[2]);equal=ast[3]
        p=((l==r and equal) or (l!=r and not equal))
        return dict(kind=op,left=l,right=r,equal=equal,positive=p,negative=not p)
    if op in ('and','or'):
        children=[reference_evidence(c,known,domain,env) for c in ast[1]]
        signs=[({'p'} if c['positive'] else set())|({'n'} if c['negative'] else set()) for c in children]
        inter=set.intersection(*signs);union=set.union(*signs)
        result=((inter&{'p'})|(union&{'n'})) if op=='and' else ((union&{'p'})|(inter&{'n'}))
        return dict(kind=op,children=children,positive='p' in result,negative='n' in result)
    _,v,k,c=ast;branches=[]
    for member in sorted(domain):
        branches.append(dict(entity=member,evidence=reference_evidence(c,known,domain,{**env,v:member})))
    yes={b['entity'] for b in branches if b['evidence']['positive']}
    no={b['entity'] for b in branches if b['evidence']['negative']}
    def at_least(n):
        subsets=list(combinations(domain,n))
        return any(set(s)<=yes for s in subsets),all(bool(set(s)&no) for s in subsets)
    if op=='forall':p,n=at_least(len(domain))
    elif op=='exists':p,n=at_least(1)
    else:
        low=at_least(k);exceed=at_least(k+1);high=(exceed[1],exceed[0])
        if op=='atleast':p,n=low
        elif op=='atmost':p,n=high
        else:p,n=low[0] and high[0],low[1] or high[1]
    return dict(kind=op,variable=v,threshold=k,branches=branches,
                counts=dict(domain=len(domain),positive=len(yes),negative=len(no),
                            conflict=len(yes&no),unknown=len(set(domain)-(yes|no))),positive=p,negative=n)

def make_world(rng,index):
    family=index%8
    domain=rng.sample(NAMES,rng.randint(3,4) if family==7 else rng.randint(3,5))
    p,rp,s,rs,noise=rng.sample([row[0] for row in ATTR],5)
    rel,edge,rel2=rng.sample([row[0] for row in REL],3)
    stm=[]
    def f(atom):stm.append(('fact',atom))
    def rule(body,head):stm.append(('rule',(tuple(body),head)))
    def assign(atom):
        yes,no=rng.choice(STATES)
        if yes:f(atom)
        if no:f(opp(atom))
    f(a(domain[0],noise)) # ensures nonempty; other members may have no source evidence
    for member in domain:
        assign(a(member,rp));assign(a(member,rs))
    for sign in (True,False):
        rule([a(X,rp,sign=sign)],a(X,p,sign=sign))
        rule([a(X,rs,sign=sign)],a(X,s,sign=sign))
    if family in (2,3,4,5,7):
        for first in domain:
            for second in domain:assign(a(first,edge,second))
        for sign in (True,False):rule([a(X,edge,Y,sign)],a(X,rel,Y,sign))
    target=leaf(a(X,p,sign=rng.choice((True,False))))
    size=len(domain);k=rng.randint(0,size+1)
    if family==0:
        q=quant(rng.choice(('forall','exists')),X,target)
    elif family==1:
        q=quant(rng.choice(('atleast','atmost','exactly')),X,target,k)
    elif family==2:
        q=quant('forall',X,quant('exists',Y,group('and',leaf(a(X,rel,Y)),eq(X,Y,False))))
    elif family==3:
        q=quant('exists',Y,quant('forall',X,group('or',eq(X,Y),leaf(a(X,rel,Y,False)))))
    elif family==4:
        child=quant('atleast',Y,group('and',leaf(a(X,rel,Y)),eq(X,Y,False)),rng.randint(0,size))
        q=quant(rng.choice(('atleast','atmost','exactly')),X,child,k)
    elif family==5:
        q=quant('exactly',X,group('and',target,group('or',leaf(a(X,rel,domain[0])),leaf(a(X,s)))),k)
    elif family==6:
        q=group(rng.choice(('and','or')),quant('forall',X,quant('exists',Y,group('and',eq(X,Y),leaf(a(Y,p))))),
                quant('atmost',X,leaf(a(X,s)),k))
    else:
        # Rule with four bound variables deriving a new relation, then a
        # nested 4-binder query involving distinctness and that relation.
        rule([a(X,rel,Y),a(Y,rel,Z),a(Z,rel,W)],a(X,rel2,W))
        body=group('and',leaf(a(X,rel,Y)),leaf(a(Y,rel,Z)),leaf(a(Z,rel,W)),leaf(a(X,rel2,W)),eq(X,W,False))
        q=quant('exists',X,quant('exists',Y,quant('exists',Z,quant('exists',W,body))))
    rng.shuffle(stm);return stm,q,domain,family

# Authored adversarial controls target scope, malformed cardinality, population
# identity, and unsupported natural-language claims. These are development tests.
REJECT=[
 ('en','Arta is calm.','(Every X: Y is calm)?',['Arta','Besa']),
 ('en','Arta is calm.','(Every X: (Exists X: X is calm))?',['Arta']),
 ('en','Arta is calm.','(Every X: Arta is calm)?',['Arta']),
 ('en','Arta is calm.','(Exactly -1 X: X is calm)?',['Arta']),
 ('en','Arta is calm.','(Exactly 01 X: X is calm)?',['Arta']),
 ('en','Arta is calm.','(At least 49 X: X is calm)?',['Arta']),
 ('en','Arta is calm.','(Every X X is calm)?',['Arta']),
 ('en','Arta is calm.','All people are calm?',['Arta']),
 ('en','Arta is calm.','(Every X: X is calm and X is active)?',['Arta']),
 ('en','Arta is calm.','X is calm?',['Arta']),
 ('en','Arta is calm.','(Every X: X equals Y)?',['Arta']),
 ('en','Arta is calm.','(Every X: X equals Besa)?',['Arta']),
 ('en','Arta is calm. Besa is active.','(Exists X: X is calm)?',['Arta']),
 ('en','Arta is calm.','(Exists X: X is calm)?',[]),
 ('en','Arta is calm.','(Exists X: X is calm)?',['Arta','Arta']),
 ('en','Léa is calm.','(Exists X: X is calm)?',['Léa','Le\u0301a']),
 ('en','Arta is calm.','(Exists X: X is calm)?',['Arta','X']),
 ('en','Arta is calm.','(Exists X: X is calm)?',['Arta','Everyone']),
 ('sq','Arta është e qetë.','(Për çdo X: Y është e qetë)?',['Arta']),
 ('sq','Arta është e qetë.','(Për çdo X: (Ekziston X: X është e qetë))?',['Arta']),
 ('sq','Arta është e qetë.','(Pikërisht 1.5 X: X është e qetë)?',['Arta']),
 ('sq','Arta është e qetë.','Të gjithë janë të qetë?',['Arta']),
 ('fr','Arta est calme.','(Pour tout X: Y est calme)?',['Arta']),
 ('fr','Arta est calme.','(Pour tout X: (Il existe X: X est calme))?',['Arta']),
 ('fr','Arta est calme.','(Au moins 99 X: X est calme)?',['Arta']),
 ('fr','Arta est calme.','Tout le monde est calme?',['Arta']),
 ('auto','Arta est calme.','(Every X: X est calme)?',['Arta']),
 ('auto','Arta est calme.','(Pour tout X: X est calme)?',['Arta','Be\u200bsa']),
 ('en','Arta is calm.','(Exists X: X is calm)?',None),
 ('en','Arta is calm.','(Exists X: X is calm)?','Arta'),
 ('en','Arta is calm.','(There are at least 1 X: X is calm)?',['Arta']),
 ('en','Arta is calm.','(Every X: (X is calm and X is ready or X is active))?',['Arta']),
]

def threshold_table():
    counts={l:Counter() for l in LANG}
    population=['Arta','Besa','Drita'];base=a('Arta','ready')
    for states in product(STATES,repeat=3):
        stm=[('fact',base)]
        for entity,(p,n) in zip(population,states):
            literal=a(entity,'calm')
            if p:stm.append(('fact',literal))
            if n:stm.append(('fact',opp(literal)))
        known={x for _,x in stm}
        queries=[quant(kind,X,leaf(a(X,'calm'))) for kind in ('forall','exists')]
        queries.extend(quant(kind,X,leaf(a(X,'calm')),k) for kind in ('atleast','atmost','exactly') for k in range(5))
        for q in queries:
            expected=reference_evidence(q,known,population)
            label=LABELS[expected['positive'],expected['negative']]
            for lang in LANG:
                t='. '.join(render_statement(x,lang) for x in stm)+'.';text=render_query(q,lang)+'?'
                out=reason(t,text,population,lang);c=counts[lang]
                c['total']+=1;c['passed']+=out.get('label')==label and out.get('certificate',{}).get('queryEvidence')==expected and verify(t,text,population,lang,out.get('certificate'))
    assert all(c['total']==c['passed']==1088 for c in counts.values())
    return {l:dict(c) for l,c in counts.items()}

def stress():
    domain=['N'+chr(97+i//26)+chr(97+i%26) for i in range(48)]
    t=domain[0]+' is calm.'
    q='(Every X: (Exists Y: X equals Y))?'
    out=reason(t,q,domain,'en')
    assert out.get('label')=='true' and verify(t,q,domain,'en',out['certificate'])
    huge='(Every X: (Exists Y: (Exists Z: (X equals Y and Y equals Z))))?'
    assert reason(t,huge,domain,'en')['decision']=='abstain'
    assert reason(t,q,domain,'en',query_budget=100)['decision']=='abstain'
    assert reason(t,q,domain,'en',query_verification_budget=100)['decision']=='abstain'
    return dict(domain=48,ordered_pairs=48**2,verified_evidence_nodes=out['stats']['queryEvidenceNodes'],
                larger_nested_query_abstained=True,low_query_budget_abstained=True,low_verifier_budget_abstained=True)

def evaluate():
    rng=random.Random(SEED);modecounts={l:Counter() for l in (*LANG,'mixed')}
    labels=Counter();families=Counter();mut=Counter();inventory=[];same=0;samples=[];failures=[];max_nodes=0
    for i in range(WORLDS):
        stm,q,domain,family=make_world(rng,i);known=reference_closure(stm,domain)
        expected=reference_evidence(q,known,domain);label=LABELS[expected['positive'],expected['negative']]
        labels[label]+=1;families[str(family)]+=1;inventory.append(checksum((stm,q,sorted(domain))))
        ir=[];dags=[];evidence=[]
        for lang in (*LANG,'mixed'):
            per=[lang]*len(stm) if lang!='mixed' else [LANG[(i+j)%3] for j in range(len(stm))]
            qlang=lang if lang!='mixed' else LANG[(i+2)%3];mode=lang if lang!='mixed' else 'auto'
            t='. '.join(render_statement(st,l) for st,l in zip(stm,per))+'.'
            text=render_query(q,qlang)+'?';c=compile_input(t,text,domain,mode)
            facts=tuple(('s'+str(j),x) for j,(k,x) in enumerate(stm,1) if k=='fact')
            rules=tuple(('s'+str(j),x) for j,(k,x) in enumerate(stm,1) if k=='rule')
            exact=(c.source.facts==facts and c.source.rules==rules and c.query==q and c.domain==tuple(sorted(domain)) and
                   [x[1] for x in c.source.source_languages]==per and c.query_language==qlang)
            out=reason(t,text,domain,mode);cert=out.get('certificate',{})
            passed=(out.get('label')==label and verify(t,text,domain,mode,cert) and cert.get('queryEvidence')==expected and
                    {tuple(n['atom']) for n in cert.get('sourceCertificate',{}).get('proofDag',[])}==known)
            m=modecounts[lang];m['total']+=1;m['exact_formalization']+=exact;m['verified_exact_closure_evidence_label']+=passed
            m['evidence_nodes']+=out.get('stats',{}).get('queryEvidenceNodes',0)
            max_nodes=max(max_nodes,out.get('stats',{}).get('queryEvidenceNodes',0))
            ir.append(c.formal_sha256);dags.append(checksum(cert.get('sourceCertificate',{}).get('proofDag')));evidence.append(checksum(cert.get('queryEvidence')))
            if not exact or not passed:failures.append((i,lang,'IR or certificate'))
            if lang=='en':
                # One of each attack per graph; descend to first quantifier
                # where a top-level Boolean group is present.
                def first_quant(node):
                    if 'branches' in node:return node
                    for x in node.get('children',[]):
                        result=first_quant(x)
                        if result is not None:return result
                    return None
                attacks=[]
                bad=copy.deepcopy(cert);bad['label']='unknown' if label!='unknown' else 'true';attacks.append(('label',bad))
                bad=copy.deepcopy(cert);bad['queryEvidence']['positive']=not bad['queryEvidence']['positive'];attacks.append(('root_support',bad))
                bad=copy.deepcopy(cert);first_quant(bad['queryEvidence'])['counts']['positive']+=1;attacks.append(('count',bad))
                bad=copy.deepcopy(cert);first_quant(bad['queryEvidence'])['branches'].pop();attacks.append(('missing_member',bad))
                bad=copy.deepcopy(cert);branches=first_quant(bad['queryEvidence'])['branches'];branches[-1]=copy.deepcopy(branches[0]);attacks.append(('duplicate_member',bad))
                bad=copy.deepcopy(cert);node=first_quant(bad['queryEvidence'])['branches'][0]['evidence'];node['negative']=not node['negative'];attacks.append(('branch_support',bad))
                bad=copy.deepcopy(cert);bad['sourceCertificate']['proofDag'][0]['source']='s999';attacks.append(('source_dag',bad))
                bad=copy.deepcopy(cert);bad['domain'].reverse();attacks.append(('domain_order',bad))
                for kind,bad in attacks:
                    mut[kind+'_attempted']+=1;mut[kind+'_rejected']+=not verify(t,text,domain,mode,bad)
                mut['input_replay_attempted']+=1;mut['input_replay_rejected']+=not verify(t,text,list(reversed(domain)),mode,cert)
            if i in (0,1,2,3,4,5,6,7) and lang in ('en','sq','fr','mixed'):
                # Keep only limited representatives of the largest scopes.
                if family!=7 or lang=='en':samples.append(dict(world=i,language=lang,theory=t,query=text,domain=domain,label=label,certificate=cert))
        invariant=len(set(ir))==len(set(dags))==len(set(evidence))==1
        same+=invariant
        if not invariant:failures.append((i,'cross-language','IR/DAG/evidence mismatch'))
    rejected=sum(reason(t,q,d,l)['decision']=='abstain' for l,t,q,d in REJECT)
    table=threshold_table();stress_result=stress()
    report=dict(schema='xsus-quantified-v1',seed=SEED,training_records=0,worlds=WORLDS,
                dataset='original synthetic finite-domain controlled-language quantified graph worlds',
                world_inventory_sha256=checksum(inventory),labels=dict(labels),families=dict(families),
                languages={l:dict(c) for l,c in modecounts.items()},invariant_worlds=same,max_query_evidence_nodes=max_nodes,
                threshold_table=table,reject_controls=dict(total=len(REJECT),rejected=rejected),mutation_checks=dict(mut),
                stress=stress_result,failures=failures,productionReady=False,sourceTruthVerified=False,finiteDomainOnly=True)
    assert len(set(inventory))==WORLDS and not failures and same==WORLDS and rejected==len(REJECT),report
    for k in mut:
        if k.endswith('_attempted'):assert mut[k]==mut[k.replace('_attempted','_rejected')],k
    return report,samples

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    report,sample=evaluate();args.output.mkdir(parents=True,exist_ok=True)
    (args.output/'comparison-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
    (args.output/'sample-certificates.json').write_text(json.dumps(sample,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
    print(json.dumps(report,indent=2,ensure_ascii=False,sort_keys=True))
if __name__=='__main__':main()
