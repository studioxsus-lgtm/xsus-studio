"""Experimental four-variable compositional reasoning over controlled EN/SQ/FR.

A delta-driven relational join engine emits a complete provenance DAG.
A separate verifier checks the DAG and closure by exhaustive relational joins
over the certified facts, rather than trusting solver order or reported labels.
Queries use four-valued support semantics for fully parenthesized AND/OR.
"""
from collections import defaultdict
from dataclasses import dataclass
from formalization_model import (
    LANGUAGES, PROPERTIES, RELATIONS, CONNECTORS, LABELS, identify,
    parse_atom, surface, require, digest, negate,
)

SYMBOLS=('X','Y','Z','W')
VARIABLES=frozenset('?'+s.lower() for s in SYMBOLS)
QUERY_JOIN={'en':(' and ',' or '),'sq':(' dhe ',' ose '),'fr':(' et ',' ou ')}
MAX_SENTENCES=128
MAX_DOMAIN=48
MAX_BODY=8
MAX_ATOMS=4096
MAX_ROUNDS=128
MAX_WORK=2_000_000
MAX_QUERY_NODES=63
MAX_QUERY_DEPTH=8
MAX_CERT_NODES=4096
MAX_JOIN_BINDINGS=65_536

def terms(atom):
    return (atom[0],atom[2])

def vars_of(atom):
    return {v for v in terms(atom) if v in VARIABLES}

def parse_statement(text,lang):
    start,join,then=CONNECTORS[lang]
    if not text.startswith(start):
        return 'fact',parse_atom(text,lang)
    sections=text[len(start):].split(then)
    require(len(sections)==2,'Rule separator')
    body=tuple(parse_atom(x,lang,True,SYMBOLS) for x in sections[0].split(join))
    head=parse_atom(sections[1],lang,True,SYMBOLS)
    require(1<=len(body)<=MAX_BODY and len(body)==len(set(body)),'Body bounds')
    require(vars_of(head)<=set().union(*(vars_of(x) for x in body)),'Unbound consequent')
    return 'rule',(body,head)

def parse_query(text,lang):
    operators=QUERY_JOIN[lang];count=0
    def parse(s,depth):
        nonlocal count
        count+=1
        require(count<=MAX_QUERY_NODES and depth<=MAX_QUERY_DEPTH and s,'Query bounds')
        if not s.startswith('('):
            require('(' not in s and ')' not in s,'Parenthesis')
            return ('atom',parse_atom(s,lang))
        require(s.endswith(')'),'Parenthesis')
        inner=s[1:-1].strip()
        pieces=[];seen=[];start=0;level=0;i=0
        while i<len(inner):
            ch=inner[i]
            if ch=='(':level+=1
            elif ch==')':
                level-=1;require(level>=0,'Parenthesis')
            if level==0:
                matches=[(j,word) for j,word in enumerate(operators) if inner.startswith(word,i)]
                if matches:
                    j,word=matches[0]
                    pieces.append(inner[start:i].strip());seen.append(j)
                    i+=len(word);start=i;continue
            i+=1
        require(level==0 and seen and len(set(seen))==1,'Explicit operator grouping required')
        pieces.append(inner[start:].strip())
        require(2<=len(pieces)<=8,'Group arity')
        return (('and','or')[seen[0]],tuple(parse(x,depth+1) for x in pieces))
    return parse(text,0)

def leaves(ast):
    if ast[0]=='atom':
        yield ast[1]
    else:
        for child in ast[1]:yield from leaves(child)

@dataclass(frozen=True)
class Theory:
    facts:tuple
    rules:tuple
    query:tuple
    entities:tuple
    source_languages:tuple
    query_language:str
    formal_sha256:str
    input_sha256:str

def compile_input(theory,query,language='auto'):
    # Separate bounds from VIII.33; surface provides Unicode normalization
    # and rejection of invisible controls without guessing entity identity.
    t=surface(theory);q=surface(query)
    require(t.endswith('.') and q.endswith(('.', '?')),'Explicit termination')
    ss=[x.strip() for x in t[:-1].split('.')]
    require(1<=len(ss)<=MAX_SENTENCES and all(0<len(x)<=800 for x in ss),'Sentence bounds')
    facts=[];rules=[];langs=[]
    for i,s in enumerate(ss,1):
        lang,(kind,value)=identify(s,language,parse_statement)
        sid='s'+str(i)
        (facts if kind=='fact' else rules).append((sid,value))
        langs.append((sid,lang))
    qlang,ast=identify(q[:-1].strip(),language,parse_query)
    require(bool(facts),'No source facts')
    atoms=[a for _,a in facts]+list(leaves(ast))
    for _,(body,head) in rules:atoms.extend((*body,head))
    domain=tuple(sorted({t for a in atoms for t in terms(a) if t is not None and t not in VARIABLES}))
    require(1<=len(domain)<=MAX_DOMAIN,'Entity bounds')
    return Theory(tuple(facts),tuple(rules),ast,domain,tuple(langs),qlang,
                  digest((facts,rules,ast)),digest((theory,query,language)))

class WorkLimit(ValueError):pass

class Work:
    def __init__(self,limit):
        self.limit=limit;self.checks=0
    def charge(self,n=1):
        self.checks+=n
        if self.checks>self.limit:raise WorkLimit('Work bounds')

class Index:
    """Predicate+sign, subject, object, and pair indexes, immutable per round."""
    def __init__(self,atoms):
        self.buckets=defaultdict(list)
        for a in sorted(atoms):
            s,p,o,pol=a
            self.buckets[(p,pol)].append(a)
            self.buckets[p,pol,0,s].append(a)
            self.buckets[p,pol,2,o].append(a)
            self.buckets[p,pol,0,s,2,o].append(a)
    def candidates(self,pattern,binding):
        s,p,o,pol=pattern
        s=binding.get(s,s);o=binding.get(o,o)
        if s not in VARIABLES and o not in VARIABLES:
            return self.buckets.get((p,pol,0,s,2,o),())
        if s not in VARIABLES:return self.buckets.get((p,pol,0,s),())
        if o not in VARIABLES:return self.buckets.get((p,pol,2,o),())
        return self.buckets.get((p,pol),())

def instantiate(atom,binding):
    return (binding.get(atom[0],atom[0]),atom[1],binding.get(atom[2],atom[2]),atom[3])

def unify(pattern,ground,binding):
    out=dict(binding)
    for x,y in zip(terms(pattern),terms(ground)):
        if x in VARIABLES:
            if x in out and out[x]!=y:return None
            out[x]=y
        elif x!=y:return None
    return out

def join_rule(body,all_index,delta_index,pivot,work):
    """Semi-naive: one chosen premise must be newly derived in this round.
    Join remaining premises by smallest indexed candidate set."""
    work.charge()
    def visit(remaining,b):
        work.charge()
        if not remaining:
            yield b;return
        options=[]
        for i in remaining:
            idx=delta_index if i==pivot else all_index
            options.append((len(idx.candidates(body[i],b)),i))
        _,i=min(options)
        index=delta_index if i==pivot else all_index
        for match in index.candidates(body[i],b):
            work.charge()
            bound=unify(body[i],match,b)
            if bound is not None:
                yield from visit(tuple(j for j in remaining if j!=i),bound)
    yield from visit(tuple(range(len(body))),{})

def query_result(ast,known):
    if ast[0]=='atom':
        a=ast[1]
        return dict(kind='atom',atom=list(a),positive=a in known,negative=negate(a) in known)
    op,children=ast
    ev=[query_result(x,known) for x in children]
    if op=='and':p=all(x['positive'] for x in ev);n=any(x['negative'] for x in ev)
    else:p=any(x['positive'] for x in ev);n=all(x['negative'] for x in ev)
    return dict(kind=op,children=ev,positive=p,negative=n)

def infer(compiled,budget):
    work=Work(budget);known={};nodes=[]
    for sid,a in compiled.facts:
        if a not in known:
            node=dict(atom=list(a),source=sid,binding={},premises=[])
            known[a]=node;nodes.append(node)
    delta=set(known);rounds=0;max_binding=0
    while delta:
        require(rounds<MAX_ROUNDS,'Round bounds')
        ai=Index(known);di=Index(delta);new={}
        for sid,(body,head) in compiled.rules:
            for pivot in range(len(body)):
                for binding in join_rule(body,ai,di,pivot,work):
                    a=instantiate(head,binding)
                    if a in known:continue
                    tie=(sid,tuple(sorted(binding.items())))
                    old=new.get(a)
                    if old is None or tie<old[0]:
                        pre=[instantiate(p,binding) for p in body]
                        node=dict(atom=list(a),source=sid,binding=dict(sorted(binding.items())),premises=[list(p) for p in pre])
                        new[a]=(tie,node)
                        require(len(known)+len(new)<=MAX_ATOMS,'Closure size bounds')
        if not new:break
        require(len(known)+len(new)<=MAX_ATOMS,'Closure size bounds')
        rounds+=1;delta=set(new)
        for atom in sorted(new):
            node=new[atom][1];known[atom]=node;nodes.append(node)
            max_binding=max(max_binding,len(node['binding']))
    ev=query_result(compiled.query,known)
    cert=dict(schema='xsus-compositional-v1',inputSha256=compiled.input_sha256,
              formalSha256=compiled.formal_sha256,label=LABELS[ev['positive'],ev['negative']],
              proofDag=nodes,queryEvidence=ev)
    return cert,dict(matchChecks=work.checks,rounds=rounds,derivedAtoms=len(nodes)-len(set(a for _,a in compiled.facts)),
                     closureAtoms=len(nodes),maxBindingArity=max_binding)

def ground_atom(value,entities):
    require(type(value) is list and len(value)==4,'Atom shape')
    s,p,o,pol=value
    require(type(s) is str and s in entities and type(p) is str and type(pol) is bool,'Atom fields')
    require((p in PROPERTIES and o is None) or (p in RELATIONS and type(o) is str and o in entities),'Predicate arity')
    return tuple(value)

def check_closed(compiled,known,work):
    """Independent static closure verifier: sequential natural joins over
    the final certified atom set. Does not use solver indexes, pivots or rounds."""
    groups=defaultdict(list)
    for atom in sorted(known):groups[atom[1],atom[3]].append(atom)
    for _,(body,head) in compiled.rules:
        bindings=[{}]
        for pattern in body:
            next_bindings={}
            for b in bindings:
                work.charge()
                for fact in groups[pattern[1],pattern[3]]:
                    work.charge();candidate=b.copy();match=True
                    for i in (0,2):
                        v=pattern[i];c=fact[i]
                        if v in VARIABLES:
                            if v in candidate and candidate[v]!=c:match=False;break
                            candidate[v]=c
                        elif v!=c:match=False;break
                    if match:
                        next_bindings[tuple(sorted(candidate.items()))]=candidate
                        require(len(next_bindings)<=MAX_JOIN_BINDINGS,'Verifier join bounds')
            bindings=list(next_bindings.values())
            if not bindings:break
        for b in bindings:
            work.charge()
            # Independent consequent substitution.
            h=tuple(b.get(v,v) if i in (0,2) else v for i,v in enumerate(head))
            require(h in known,'Incomplete closure')

def validate_query_evidence(ast,node,known):
    """Recompute the four-valued truth pair without calling query_result."""
    require(type(node) is dict and type(node.get('positive')) is bool and type(node.get('negative')) is bool,'Evidence fields')
    op=ast[0];require(node.get('kind')==op,'Evidence operator')
    if op=='atom':
        require(set(node)=={'kind','atom','positive','negative'},'Leaf fields')
        require(type(node['atom']) is list and len(node['atom'])==4 and type(node['atom'][3]) is bool and node['atom']==list(ast[1]),'Leaf identity')
        a=ast[1];opposite=(a[0],a[1],a[2],not a[3])
        pair=(a in known,opposite in known)
    else:
        require(set(node)=={'kind','children','positive','negative'} and type(node['children']) is list and len(node['children'])==len(ast[1]),'Group fields')
        pairs=[validate_query_evidence(c,n,known) for c,n in zip(ast[1],node['children'])]
        # Set-intersection/union of support signs, independently expressed.
        pos=sum(int(p) for p,n in pairs);neg=sum(int(n) for p,n in pairs)
        pair=(pos==len(pairs),neg>0) if op=='and' else (pos>0,neg==len(pairs))
    require((node['positive'],node['negative'])==pair,'Evidence polarity')
    return pair

def verify(theory,query,language,certificate,work_limit=MAX_WORK):
    try:
        require(type(work_limit) is int and 0<=work_limit<=MAX_WORK,'Verifier budget')
        c=compile_input(theory,query,language)
        cert=certificate
        require(type(cert) is dict and set(cert)=={'schema','inputSha256','formalSha256','label','proofDag','queryEvidence'},'Certificate fields')
        require(cert['schema']=='xsus-compositional-v1' and cert['inputSha256']==c.input_sha256 and cert['formalSha256']==c.formal_sha256,'Certificate identity')
        nodes=cert['proofDag']
        require(type(nodes) is list and 1<=len(nodes)<=MAX_CERT_NODES,'DAG bounds')
        known=set();facts=dict(c.facts);rules=dict(c.rules)
        for n in nodes:
            require(type(n) is dict and set(n)=={'atom','source','binding','premises'},'Node fields')
            a=ground_atom(n['atom'],c.entities);sid=n['source'];b=n['binding'];prem=n['premises']
            require(type(sid) is str and type(b) is dict and set(b)<=VARIABLES and all(type(v) is str and v in c.entities for v in b.values()),'Binding shape')
            require(type(prem) is list and len(prem)<=MAX_BODY,'Premise bounds')
            ps=tuple(ground_atom(x,c.entities) for x in prem)
            require(a not in known and all(p in known for p in ps),'Topological order')
            if sid in facts:
                require(facts[sid]==a and not b and not ps,'Source fact identity')
            else:
                require(sid in rules,'Rule identity')
                body,head=rules[sid]
                expected={v for x in (*body,head) for v in (x[0],x[2]) if v in VARIABLES}
                require(set(b)==expected,'Exact variable binding')
                def subst(x):
                    return tuple(b.get(v,v) if i in (0,2) else v for i,v in enumerate(x))
                require(tuple(subst(x) for x in body)==ps and subst(head)==a,'Rule replay')
            known.add(a)
        require(set(facts.values())<=known,'Missing source facts')
        check_closed(c,known,Work(work_limit))
        p,n=validate_query_evidence(c.query,cert['queryEvidence'],known)
        require(cert['label']==LABELS[p,n],'Label mismatch')
        return True
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError):return False

def reason(theory,query,language='auto',budget=MAX_WORK,verification_budget=MAX_WORK):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False)
    try:
        require(type(budget) is int and 0<=budget<=MAX_WORK,'Budget')
        c=compile_input(theory,query,language)
        cert,stats=infer(c,budget)
        if not verify(theory,query,language,cert,verification_budget):
            return dict(**base,decision='abstain',label=None,reason='unverified-certificate-or-verifier-budget')
        return dict(**base,decision='verified-conditional-conflict' if cert['label']=='conflict' else 'verified-conditional',
                    label=cert['label'],certificate=cert,stats=stats,
                    sourceLanguages=[list(x) for x in c.source_languages],queryLanguage=c.query_language,
                    reason='relative-to-supplied-controlled-statements')
    except WorkLimit:
        return dict(**base,decision='abstain',label=None,reason='inference-work-budget')
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError):
        return dict(**base,decision='abstain',label=None,reason='unsupported-input-or-bounds')
