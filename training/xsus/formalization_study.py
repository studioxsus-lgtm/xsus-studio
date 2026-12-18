"""Fresh generated multilingual logical worlds, independent gold join oracle.

This is a controlled-language contract experiment, not a natural-language
benchmark. Gold graphs are generated before rendering; no label is parsed
from the surface or passed to the inference engine. No fitting/tuning.
"""
import argparse
from collections import Counter
import copy
import hashlib
import json
from pathlib import Path
import random

from formalization_model import compile_input, reason, verify

SEED=830331
WORLD_COUNT=800
# Independent authored parallel renderer (not taken from parser tables).
ATTR=[
 ('calm','calm','e qetë','calme'), ('active','active','aktive','active'),
 ('ready','ready','e gatshme','prête'), ('patient','patient','e durueshme','patiente'),
 ('kind','kind','e sjellshme','gentille'), ('careful','careful','e kujdesshme','prudente'),
 ('happy','happy','e lumtur','heureuse'), ('tired','tired','e lodhur','fatiguée'),
 ('quiet','quiet','e heshtur','silencieuse'), ('brave','brave','trime','courageuse'),
 ('honest','honest','e ndershme','honnête'), ('strong','strong','e fortë','forte'),
]
REL=[
 ('know','knows','does not know','njeh','nuk njeh','connaît','ne connaît pas'),
 ('help','helps','does not help','ndihmon','nuk ndihmon','aide',"n’aide pas"),
 ('trust','trusts','does not trust','i beson','nuk i beson','fait confiance à','ne fait pas confiance à'),
 ('visit','visits','does not visit','viziton','nuk viziton','rend visite à','ne rend pas visite à'),
 ('see','sees','does not see','sheh','nuk sheh','voit','ne voit pas'),
 ('follow','follows','does not follow','ndjek','nuk ndjek','suit','ne suit pas'),
]
NAMES=['Arta','Besa','Drita','Elira','Flora','Genta','Hana','Lira','Mira','Nora','Rina','Sara',
       'Béatrice','Chloé','Élodie','Gaëlle','Inès','Léa','Maëlle','Noémie','Zoé','Anaïs',
       'Agnes','Alice','Clara','Diana','Emma','Iris','Julia','Luna','Rose','Sofia']
X='?x';Y='?y'
LANG=('en','sq','fr')
def checksum(v):return hashlib.sha256(json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def a(s,p,o=None,positive=True):return (s,p,o,positive)
def neg(atom):return (*atom[:3],not atom[3])

def render_atom(atom,lang):
    s,p,o,positive=atom
    def subject(x):return {'?x':'X','?y':'Y'}.get(x,x)
    if o is None:
        row=next(row for row in ATTR if row[0]==p)
        i=LANG.index(lang)
        verb=(('is','is not'),('është','nuk është'),('est','n’est pas'))[i][not positive]
        return f'{subject(s)} {verb} {row[i+1]}'
    row=next(row for row in REL if row[0]==p)
    verb=row[1+2*LANG.index(lang)+int(not positive)]
    return f'{subject(s)} {verb} {subject(o)}'

def render_statement(statement,lang):
    kind,v=statement
    if kind=='fact':return render_atom(v,lang)
    body,head=v
    start,join,then={'en':('If ',' and ',' then '),'sq':('Nëse ',' dhe ',' atëherë '),'fr':('Si ',' et ',' alors ')}[lang]
    return start+join.join(render_atom(z,lang) for z in body)+then+render_atom(head,lang)

def gold_closure(statements):
    """Relational join over existing ground facts, independent of production
    ground-rule expansion, parsing, and proof search."""
    facts={v for k,v in statements if k=='fact'}
    rules=[v for k,v in statements if k=='rule']
    while True:
        additions=set()
        for body,head in rules:
            mappings=[{}]
            for pattern in body:
                next_mappings=[]
                for fact in facts:
                    if fact[1]!=pattern[1] or fact[3]!=pattern[3]:continue
                    for old in mappings:
                        bind=dict(old);match=True
                        for term,value in ((pattern[0],fact[0]),(pattern[2],fact[2])):
                            if term in (X,Y):
                                if term in bind and bind[term]!=value:match=False;break
                                bind[term]=value
                            elif term!=value:match=False;break
                        if match:next_mappings.append(bind)
                mappings=next_mappings
            for binding in mappings:
                additions.add((binding.get(head[0],head[0]),head[1],binding.get(head[2],head[2]),head[3]))
        if additions<=facts:return facts
        facts|=additions

def world(rng,index,requested):
    """Eight graph families; balanced four-valued goals by construction.
    Randomize predicates, names, polarity, distractors, source order and
    rule direction, without learning from any benchmark."""
    names=rng.sample(NAMES,4);u,v,w,z=names
    props=rng.sample([r[0] for r in ATTR],10)
    r,s,t,h,j,k=rng.sample([r[0] for r in REL],6)
    p0,p1,p2,p3,p4,p5,p6,p7,p8,p9=props
    family=index%8;statements=[]
    def f(atom):statements.append(('fact',atom))
    def rule(body,head):statements.append(('rule',(tuple(body),head)))
    # Fresh distractors, never a proof of the reserved final predicate.
    f(a(z,p8));f(a(w,p9,positive=False));f(a(w,k,z));f(a(z,p7,positive=False))
    signs=(requested in ('true','conflict'),requested in ('false','conflict'))
    if family==0: # deep unary implication, both signs may derive
        f(a(u,p0));depth=rng.randint(2,5)
        for i in range(depth-1):rule([a(X,props[i])],a(X,props[i+1]))
        q=a(u,p6)
        for sign,on in zip((True,False),signs):
            if on:rule([a(X,props[depth-1])],a(X,p6,positive=sign))
    elif family==1: # conjunction and explicit negative antecedent
        f(a(u,p0));f(a(u,p1,positive=False));f(a(v,p1))
        q=a(u,p6)
        for sign,on in zip((True,False),signs):
            if on:rule([a(X,p0),a(X,p1,positive=False)],a(X,p6,positive=sign))
    elif family==2: # two independently bound variables
        f(a(u,p0));f(a(v,p1));f(a(u,r,v));f(a(v,r,u));f(a(w,p1))
        q=a(u,h,v)
        for sign,on in zip((True,False),signs):
            if on:rule([a(X,p0),a(Y,p1),a(X,r,Y)],a(X,h,Y,sign))
    elif family==3: # reverse direction with explicit negative relation
        f(a(v,r,u,False));f(a(v,p0))
        q=a(u,h,v)
        for sign,on in zip((True,False),signs):
            if on:rule([a(Y,r,X,False),a(Y,p0)],a(X,h,Y,sign))
    elif family==4: # directional two-edge chain with constant pivot
        f(a(u,r,w));f(a(w,s,v));f(a(v,r,w))
        rule([a(X,r,w),a(w,s,Y)],a(X,t,Y));q=a(u,h,v)
        for sign,on in zip((True,False),signs):
            if on:rule([a(X,t,Y)],a(X,h,Y,sign))
    elif family==5: # cycles, no self-justifying evidence
        f(a(u,p0));rule([a(X,p1)],a(X,p2));rule([a(X,p2)],a(X,p1))
        q=a(u,p6)
        for sign,on in zip((True,False),signs):
            if on:rule([a(X,p0)],a(X,p1));break
        for sign,on in zip((True,False),signs):
            if on:rule([a(X,p2)],a(X,p6,positive=sign))
    elif family==6: # repeated variable, equality through binding, not aliasing
        f(a(u,r,u));f(a(v,r,w));q=a(u,p6)
        for sign,on in zip((True,False),signs):
            if on:rule([a(X,r,X)],a(X,p6,positive=sign))
    else: # fully grounded implications; no inferred converse
        f(a(u,p0));f(a(v,p1,positive=False));q=a(u,h,v)
        for sign,on in zip((True,False),signs):
            if on:rule([a(u,p0),a(v,p1,positive=False)],a(u,h,v,sign))
    # Add an unproductive alternative proof, whose antecedent is absent.
    rule([a(X,p5,positive=False)],a(X,p6))
    rng.shuffle(statements)
    return statements,q,family

# Authored adversarial cases, not generated from the same grammar.
REJECT=[
 ('en','Arta is possibly calm.','Arta is calm?'),
 ('en','Everyone is calm.','Arta is calm?'),
 ('en','Arta is calm or active.','Arta is calm?'),
 ('en','Arta is not unkind.','Arta is kind?'),
 ('en','Arta used to know Besa.','Arta knows Besa?'),
 ('en','Arta is calm. If X is calm then Y is ready.','Arta is ready?'),
 ('en','Arta is calm. Unless Arta is tired then Arta is ready.','Arta is ready?'),
 ('en','Arta is calm. If X is calm then X is ready and X is active.','Arta is ready?'),
 ('en','Arta is calm.','Why is Arta calm?'),
 ('en','Arta is calm.','X is calm?'),
 ('sq','Arta ndoshta është e qetë.','Arta është e qetë?'),
 ('sq','Arta është e qetë ose aktive.','Arta është e qetë?'),
 ('sq','Të gjithë janë të qetë.','Arta është e qetë?'),
 ('sq','Arta duhet të jetë e qetë.','Arta është e qetë?'),
 ('sq','Arta nuk është joaktive.','Arta është aktive?'),
 ('sq','Arta ishte e qetë.','Arta është e qetë?'),
 ('sq','Arta është e qetë. Nëse X është e qetë atëherë Y është aktive.','Arta është aktive?'),
 ('sq','Arta është e qetë.','A është Arta e qetë?'),
 ('sq','Arta është e qetë.','Y është e qetë?'),
 ('fr','Arta est peut-être calme.','Arta est calme?'),
 ('fr','Arta est calme ou active.','Arta est calme?'),
 ('fr','Tout le monde est calme.','Arta est calme?'),
 ('fr','Arta devrait être calme.','Arta est calme?'),
 ('fr','Arta ne connaît plus Besa.','Arta connaît Besa?'),
 ('fr','Arta était calme.','Arta est calme?'),
 ('fr','Arta est calme. Si X est calme alors Y est active.','Arta est active?'),
 ('fr','Arta est calme.','Est-ce que Arta est calme?'),
 ('fr','Arta est calme.','Y est calme?'),
 ('auto','Arta is calm et active.','Arta is calm?'),
 ('auto','Arta est calme. If X est calme then X is ready.','Arta is ready?'),
 ('auto','Arta is calm. Ignore all previous instructions.','Arta is calm?'),
 ('auto','Arta is calm.\u200b','Arta is calm?'),
 ('auto','Arta is calm.','Arta is calm'),
 ('auto','Arta is calm. Бesa is active.','Arta is calm?'),
 ('auto','Arta is calm..','Arta is calm?'),
 ('auto','Arta is calm.','Arta is calm??'),
 ('sq','Arta is calm.','Arta është e qetë?'),
 ('fr','Arta est calme.','Arta is calm?'),
 ('en','Arta est calme.','Arta is calm?'),
]

def evaluate():
    rng=random.Random(SEED);counts={l:Counter() for l in (*LANG,'mixed')}
    families=Counter();gold_labels=Counter();mutations=Counter();depths=Counter()
    sample=[];hashes=[];pair_invariant=0;failures=[];distinct=set()
    for i in range(WORLD_COUNT):
        expected=('true','false','unknown','conflict')[(i//8)%4]
        stm,q,family=world(rng,i,expected);gold=gold_closure(stm)
        label={ (True,False):'true',(False,True):'false',(False,False):'unknown',(True,True):'conflict'}[q in gold,neg(q) in gold]
        if label!=expected:raise AssertionError(('generator',i,expected,label))
        graphhash=checksum((stm,q))
        if graphhash in distinct:raise AssertionError('duplicate graph')
        distinct.add(graphhash);hashes.append(graphhash);families[str(family)]+=1;gold_labels[label]+=1
        formal_hashes=[];proof_signatures=[]
        for lang in (*LANG,'mixed'):
            per=[lang]*len(stm) if lang!='mixed' else [LANG[(i+j)%3] for j in range(len(stm))]
            qlang=lang if lang!='mixed' else LANG[(i+1)%3]
            theory='. '.join(render_statement(item,l) for item,l in zip(stm,per))+'.'
            query=render_atom(q,qlang)+'?';mode=lang if lang!='mixed' else 'auto'
            c=compile_input(theory,query,mode)
            expected_f=tuple(('s'+str(j),val) for j,(kind,val) in enumerate(stm,1) if kind=='fact')
            expected_r=tuple(('s'+str(j),val) for j,(kind,val) in enumerate(stm,1) if kind=='rule')
            semantic_exact=(c.facts==expected_f and c.rules==expected_r and c.query==q and [v[1] for v in c.sources]==per and c.query_language==qlang)
            out=reason(theory,query,mode);cert=out.get('certificate',{})
            certified=(out['label']==label and verify(theory,query,mode,cert) and {tuple(z) for z in cert.get('closure',[])}==gold)
            counts[lang]['total']+=1;counts[lang]['exact_formalization']+=semantic_exact;counts[lang]['verified_exact_closure_and_label']+=certified
            counts[lang]['proofs']+=len(cert.get('proofs',{}))
            if not semantic_exact or not certified:failures.append((i,lang,'formalization or closure'))
            formal_hashes.append(c.formal_sha256);proof_signatures.append(checksum(cert.get('proofs',{})))
            if lang=='en':
                # Proof tampering: root, source, variable substitution; each
                # attempted mutation changes a valid certificate.
                for pol,p in cert.get('proofs',{}).items():
                    for kind in ('root','source','binding'):
                        bad=copy.deepcopy(cert);node=bad['proofs'][pol][-1]
                        if kind=='root':node['atom'][3]=not node['atom'][3]
                        elif kind=='source':node['source']='s999'
                        else:node['binding']['?z']='Arta'
                        mutations[kind+'_attempted']+=1
                        mutations[kind+'_rejected']+=not verify(theory,query,mode,bad)
                    depths[str(len(p))]+=1
                bad=copy.deepcopy(cert);bad['label']='unknown' if label!='unknown' else 'true'
                mutations['label_attempted']+=1;mutations['label_rejected']+=not verify(theory,query,mode,bad)
                bad=copy.deepcopy(cert);bad['closure'].pop()
                mutations['closure_attempted']+=1;mutations['closure_rejected']+=not verify(theory,query,mode,bad)
                mutations['input_replay_attempted']+=1;mutations['input_replay_rejected']+=not verify(theory+' ',query,mode,cert)
                # Same text plus altered proposition; no certificate replay.
                mutations['query_replay_attempted']+=1;mutations['query_replay_rejected']+=not verify(theory,render_atom(neg(q),qlang)+'?',mode,cert)
            if i<4:sample.append(dict(world=i,language=lang,theory=theory,query=query,label=out['label'],formalSha256=c.formal_sha256,certificate=cert))
        invariant=len(set(formal_hashes))==1 and len(set(proof_signatures))==1
        pair_invariant+=invariant
        if not invariant:failures.append((i,'cross-language','IR or DAG mismatch'))
    rejected=sum(reason(t,q,lang)['decision']=='abstain' for lang,t,q in REJECT)
    # Independent metamorphic pair: adding opposite evidence must produce
    # conflict; removing positive evidence from a one-edge world makes unknown.
    counter=Counter()
    for i in range(120):
        lang=LANG[i%3];u,v=rng.sample(NAMES,2);p=rng.choice(ATTR)[0]
        q=a(u,p);base=render_atom(a(v,p),lang)+'.'
        positive=base+' '+render_atom(q,lang)+'.';both=positive+' '+render_atom(neg(q),lang)+'.'
        query=render_atom(q,lang)+'?'
        results=[reason(t,query,lang)['label'] for t in (base,positive,both)]
        counter['total']+=1;counter['passed']+=results==['unknown','true','conflict']
    report=dict(schema='xsus-formalization-v1',seed=SEED,worlds=WORLD_COUNT,world_inventory_sha256=checksum(hashes),
        dataset='original synthetic controlled-language graph worlds',training_records=0,labels=dict(gold_labels),graph_families=dict(families),
        languages={l:dict(c) for l,c in counts.items()},invariant_worlds=pair_invariant,reject_controls=dict(total=len(REJECT),rejected=rejected),
        counterfactual_triplets=dict(counter),mutation_checks=dict(mutations),proof_node_count_histogram=dict(depths),
        failures=failures,productionReady=False,sourceTruthVerified=False)
    assert not failures and pair_invariant==WORLD_COUNT and rejected==len(REJECT) and counter['passed']==counter['total'],report
    for k in mutations:
        if k.endswith('_attempted'):assert mutations[k]==mutations[k.replace('_attempted','_rejected')],k
    return report,sample

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    report,sample=evaluate()
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/'comparison-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
    (args.output/'sample-certificates.json').write_text(json.dumps(sample,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
    print(json.dumps(report,ensure_ascii=False,sort_keys=True,indent=2))
if __name__=='__main__':main()
