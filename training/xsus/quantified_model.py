"""Finite-domain quantified and cardinality reasoning (experimental EN/SQ/FR).

The explicit domain is part of the assumption set, never inferred to encompass
the real world. Rule closure is certified by VIII.34; this layer independently
verifies the entire bounded quantified evidence tree.
"""
from dataclasses import dataclass
import re
import unicodedata
from formalization_model import LANGUAGES, LABELS, identify, name, parse_atom, surface, require, digest, negate
from compositional_model import (
    SYMBOLS, VARIABLES, QUERY_JOIN, MAX_SENTENCES, MAX_DOMAIN, MAX_WORK,
    compile_input as compile_source, parse_statement, infer as infer_source,
    verify as verify_source, Work, WorkLimit,
)

MAX_QUERY_NODES=63
MAX_QUERY_DEPTH=8
MAX_EVAL_NODES=8192
QUANTIFIERS={
    'en':('Every','Exists','At least','At most','Exactly'),
    'sq':('Për çdo','Ekziston','Të paktën','Jo më shumë se','Pikërisht'),
    'fr':('Pour tout','Il existe','Au moins','Au plus','Exactement'),
}
OPERATORS=('forall','exists','atleast','atmost','exactly')
EQUALITY={
    'en':(' equals ',' differs from '),
    'sq':(' është i njëjtë me ',' është i ndryshëm nga '),
    'fr':(' est identique à ',' est différent de '),
}

def declared_domain(domain):
    require(type(domain) is list and 1<=len(domain)<=MAX_DOMAIN,'Explicit domain bounds')
    out=[]
    for value in domain:
        require(type(value) is str and 0<len(value)<=64,'Domain entity')
        normalized=unicodedata.normalize('NFC',value)
        out.append(name(normalized,False,SYMBOLS))
    require(len(set(out))==len(out),'Duplicate domain entity')
    return tuple(sorted(out))

def parse_query(text,lang):
    require(lang in LANGUAGES,'Language')
    count=0
    phrases=QUANTIFIERS[lang]
    def parse(s,depth,scope):
        nonlocal count
        count+=1
        require(count<=MAX_QUERY_NODES and depth<=MAX_QUERY_DEPTH and s,'Query bounds')
        if not s.startswith('('):
            require('(' not in s and ')' not in s and ':' not in s,'Unexpected punctuation')
            for i,phrase in enumerate(EQUALITY[lang]):
                if phrase in s:
                    pair=s.split(phrase)
                    require(len(pair)==2,'Equality syntax')
                    terms=tuple(name(x,True,SYMBOLS) for x in pair)
                    free={x for x in terms if x in VARIABLES}
                    require(free<=scope,'Free equality variable')
                    return ('eq',*terms,i==0),free
            a=parse_atom(s,lang,True,SYMBOLS)
            free={x for x in (a[0],a[2]) if x in VARIABLES}
            require(free<=scope,'Free query variable')
            return ('atom',a),free
        require(s.endswith(')'),'Parenthesis')
        inner=s[1:-1].strip()
        for i,phrase in enumerate(phrases):
            pattern=re.escape(phrase)+(' ([XYZW]): (.+)' if i<2 else ' (0|[1-9][0-9]?) ([XYZW]): (.+)')
            m=re.fullmatch(pattern,inner)
            if not m:continue
            groups=m.groups()
            threshold=None if i<2 else int(groups[0])
            variable='?'+groups[-2].lower()
            require(variable not in scope and (threshold is None or 0<=threshold<=MAX_DOMAIN),'Quantifier scope or threshold')
            child,used=parse(groups[-1],depth+1,scope|{variable})
            require(variable in used,'Vacuous quantifier is outside contract')
            return ((OPERATORS[i],variable,threshold,child),used-{variable})
        # Same-language, fully parenthesized homogeneous Boolean group.
        level=0;start=0;seen=[];parts=[];i=0
        while i<len(inner):
            ch=inner[i]
            if ch=='(':level+=1
            elif ch==')':
                level-=1;require(level>=0,'Parenthesis')
            if level==0:
                matches=[(j,word) for j,word in enumerate(QUERY_JOIN[lang]) if inner.startswith(word,i)]
                if matches:
                    j,word=matches[0]
                    parts.append(inner[start:i].strip());seen.append(j)
                    i+=len(word);start=i;continue
            i+=1
        require(level==0 and seen and len(set(seen))==1,'Explicit quantifier/operator grouping')
        parts.append(inner[start:].strip())
        require(2<=len(parts)<=8,'Group arity')
        parsed=[parse(part,depth+1,scope) for part in parts]
        return (('and','or')[seen[0]],tuple(x[0] for x in parsed)),set().union(*(x[1] for x in parsed))
    ast,free=parse(text,0,set())
    require(not free,'Free variable')
    return ast

def query_terms(ast):
    kind=ast[0]
    if kind=='atom':
        yield ast[1][0]
        if ast[1][2] is not None:yield ast[1][2]
    elif kind=='eq':
        yield ast[1];yield ast[2]
    elif kind in ('and','or'):
        for c in ast[1]:yield from query_terms(c)
    else:yield from query_terms(ast[3])

@dataclass(frozen=True)
class Problem:
    source:object
    anchor:str
    domain:tuple
    query:tuple
    query_language:str
    formal_sha256:str
    input_sha256:str

def compile_input(theory,query,domain,language='auto'):
    population=declared_domain(domain)
    t=surface(theory);q=surface(query)
    require(t.endswith('.') and q.endswith(('.', '?')),'Explicit termination')
    ss=[s.strip() for s in t[:-1].split('.')]
    require(1<=len(ss)<=MAX_SENTENCES and all(0<len(x)<=800 for x in ss),'Sentence bounds')
    # VIII.34's ground-query anchor is only the first supplied fact, never a
    # queried assumption or generated fact. Its closure is goal-independent.
    anchor=None
    for s in ss:
        _,(kind,_)=identify(s,language,parse_statement)
        if kind=='fact':
            anchor=s+'?';break
    require(anchor is not None,'No source facts')
    source=compile_source(theory,anchor,language)
    qlang,ast=identify(q[:-1].strip(),language,parse_query)
    constants=set(source.entities)|{x for x in query_terms(ast) if x not in VARIABLES}
    require(constants<=set(population),'Entity outside declared domain')
    return Problem(source,anchor,population,ast,qlang,
                   digest((source.facts,source.rules,population,ast)),
                   digest((theory,query,domain,language)))

def pair_fields(p,n):return dict(positive=p,negative=n)

def bind_atom(a,b):
    return (b.get(a[0],a[0]),a[1],b.get(a[2],a[2]),a[3])

def count_truth(kind,k,n,p,neg):
    if kind=='forall':return p==n,neg>0
    if kind=='exists':return p>0,neg==n
    if kind=='atleast':return p>=k,neg>n-k
    if kind=='atmost':return neg>=n-k,p>k
    # Exactly k is AtLeast(k) AND AtMost(k).
    return p>=k and neg>=n-k,neg>n-k or p>k

def evaluate_ast(ast,known,population,bindings,work):
    work.charge()
    kind=ast[0]
    if kind=='atom':
        a=bind_atom(ast[1],bindings)
        return dict(kind=kind,atom=list(a),**pair_fields(a in known,negate(a) in known))
    if kind=='eq':
        _,l,r,sign=ast
        left=bindings.get(l,l);right=bindings.get(r,r)
        pos=(left==right)==sign
        return dict(kind=kind,left=left,right=right,equal=sign,**pair_fields(pos,not pos))
    if kind in ('and','or'):
        children=[evaluate_ast(c,known,population,bindings,work) for c in ast[1]]
        if kind=='and':p=all(x['positive'] for x in children);n=any(x['negative'] for x in children)
        else:p=any(x['positive'] for x in children);n=all(x['negative'] for x in children)
        return dict(kind=kind,children=children,**pair_fields(p,n))
    _,var,k,child=ast
    branches=[]
    for entity in population:
        b={**bindings,var:entity}
        branches.append(dict(entity=entity,evidence=evaluate_ast(child,known,population,b,work)))
    p=sum(int(x['evidence']['positive']) for x in branches)
    n=sum(int(x['evidence']['negative']) for x in branches)
    both=sum(int(x['evidence']['positive'] and x['evidence']['negative']) for x in branches)
    neither=sum(int(not x['evidence']['positive'] and not x['evidence']['negative']) for x in branches)
    pos,neg=count_truth(kind,k,len(population),p,n)
    return dict(kind=kind,variable=var,threshold=k,branches=branches,
                counts=dict(domain=len(population),positive=p,negative=n,conflict=both,unknown=neither),
                **pair_fields(pos,neg))

def validate_ast(ast,node,known,population,bindings,work):
    """Independent structural replay. Each declared-domain member is
    required exactly once in order; no claimed count or support is trusted."""
    work.charge()
    require(type(node) is dict and type(node.get('positive')) is bool and type(node.get('negative')) is bool,'Evidence fields')
    kind=ast[0];require(node.get('kind')==kind,'Evidence kind')
    if kind=='atom':
        require(set(node)=={'kind','atom','positive','negative'},'Atom evidence')
        a=tuple(bindings.get(v,v) if i in (0,2) else v for i,v in enumerate(ast[1]))
        supplied=node['atom']
        require(type(supplied) is list and len(supplied)==4 and type(supplied[3]) is bool and supplied==list(a),'Atom identity')
        other=(a[0],a[1],a[2],not a[3])
        pair=(a in known,other in known)
    elif kind=='eq':
        require(set(node)=={'kind','left','right','equal','positive','negative'},'Equality fields')
        left=bindings.get(ast[1],ast[1]);right=bindings.get(ast[2],ast[2]);sign=ast[3]
        require(node['left']==left and node['right']==right and type(node['equal']) is bool and node['equal']==sign,'Equality binding')
        identity=left==right
        pair=(identity,not identity) if sign else (not identity,identity)
    elif kind in ('and','or'):
        require(set(node)=={'kind','children','positive','negative'} and type(node['children']) is list and len(node['children'])==len(ast[1]),'Boolean fields')
        vals=[validate_ast(c,e,known,population,bindings,work) for c,e in zip(ast[1],node['children'])]
        p=sum(int(x[0]) for x in vals);n=sum(int(x[1]) for x in vals)
        pair=(p==len(vals),n!=0) if kind=='and' else (p!=0,n==len(vals))
    else:
        _,var,k,child=ast
        require(set(node)=={'kind','variable','threshold','branches','counts','positive','negative'},'Quantifier fields')
        require(node['variable']==var and (node['threshold'] is None if k is None else type(node['threshold']) is int and node['threshold']==k),'Quantifier identity')
        require(type(node['branches']) is list and len(node['branches'])==len(population),'Missing domain members')
        positive=set();negative=set()
        for entity,item in zip(population,node['branches']):
            require(type(item) is dict and set(item)=={'entity','evidence'} and item['entity']==entity,'Domain branch identity')
            env=bindings.copy();env[var]=entity
            p,n=validate_ast(child,item['evidence'],known,population,env,work)
            if p:positive.add(entity)
            if n:negative.add(entity)
        size=len(population);all_members=set(population)
        counts={'domain':size,'positive':len(positive),'negative':len(negative),
                'conflict':len(positive&negative),'unknown':len(all_members-(positive|negative))}
        require(type(node['counts']) is dict and set(node['counts'])==set(counts) and all(type(node['counts'][key]) is int and node['counts'][key]==val for key,val in counts.items()),'Count mismatch')
        # Equivalent set thresholds, expressed independently of count_truth.
        if kind=='forall':pair=(positive==all_members,bool(negative))
        elif kind=='exists':pair=(bool(positive),negative==all_members)
        else:
            remaining=all_members-negative
            low=(len(positive)>=k,len(remaining)<k)
            high=(len(remaining)<=k,len(positive)>k)
            if kind=='atleast':pair=low
            elif kind=='atmost':pair=high
            else:pair=(low[0] and high[0],low[1] or high[1])
    require((node['positive'],node['negative'])==pair,'Support mismatch')
    return pair

def verify(theory,query,domain,language,certificate,source_budget=MAX_WORK,query_budget=MAX_EVAL_NODES):
    try:
        require(type(source_budget) is int and 0<=source_budget<=MAX_WORK,'Source verifier budget')
        require(type(query_budget) is int and 0<=query_budget<=MAX_EVAL_NODES,'Query verifier budget')
        compiled=compile_input(theory,query,domain,language)
        cert=certificate
        require(type(cert) is dict and set(cert)=={'schema','inputSha256','formalSha256','domain','label','sourceCertificate','queryEvidence'},'Certificate fields')
        require(cert['schema']=='xsus-quantified-v1' and cert['inputSha256']==compiled.input_sha256 and cert['formalSha256']==compiled.formal_sha256,'Certificate identity')
        require(cert['domain']==list(compiled.domain),'Domain identity')
        require(verify_source(theory,compiled.anchor,language,cert['sourceCertificate'],source_budget),'Source closure proof')
        known={tuple(x['atom']) for x in cert['sourceCertificate']['proofDag']}
        p,n=validate_ast(compiled.query,cert['queryEvidence'],known,compiled.domain,{},Work(query_budget))
        require(cert['label']==LABELS[p,n],'Result label')
        return True
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError):return False

def reason(theory,query,domain,language='auto',source_budget=MAX_WORK,query_budget=MAX_EVAL_NODES,
           source_verification_budget=MAX_WORK,query_verification_budget=MAX_EVAL_NODES):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False,finiteDomainOnly=True)
    try:
        require(type(source_budget) is int and 0<=source_budget<=MAX_WORK,'Source budget')
        require(type(query_budget) is int and 0<=query_budget<=MAX_EVAL_NODES,'Query budget')
        c=compile_input(theory,query,domain,language)
        source_cert,source_stats=infer_source(c.source,source_budget)
        known={tuple(x['atom']) for x in source_cert['proofDag']}
        work=Work(query_budget)
        ev=evaluate_ast(c.query,known,c.domain,{},work)
        cert=dict(schema='xsus-quantified-v1',inputSha256=c.input_sha256,formalSha256=c.formal_sha256,
                  domain=list(c.domain),label=LABELS[ev['positive'],ev['negative']],sourceCertificate=source_cert,queryEvidence=ev)
        if not verify(theory,query,domain,language,cert,source_verification_budget,query_verification_budget):
            return dict(**base,decision='abstain',label=None,reason='unverified-certificate-or-verifier-budget')
        return dict(**base,decision='verified-conditional-conflict' if cert['label']=='conflict' else 'verified-conditional',
                    label=cert['label'],certificate=cert,stats=dict(source=source_stats,queryEvidenceNodes=work.checks,domainSize=len(c.domain)),
                    queryLanguage=c.query_language,sourceLanguages=[list(x) for x in c.source.source_languages],
                    reason='relative-to-supplied-controlled-statements-and-explicit-finite-domain')
    except WorkLimit:
        return dict(**base,decision='abstain',label=None,reason='inference-or-query-budget')
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError):
        return dict(**base,decision='abstain',label=None,reason='unsupported-input-or-bounds')
