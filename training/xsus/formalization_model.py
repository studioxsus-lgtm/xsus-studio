"""Experimental EN/SQ/FR controlled-language compiler and certified Horn inference.

The grammar is deliberately closed. No LLM, machine translation, guessed
predicate, implicit pronoun resolution or closed-world negation is used.
"""
from dataclasses import dataclass
from hashlib import sha256
from itertools import product
import json
import unicodedata

LANGUAGES = ('en', 'sq', 'fr')
VARIABLES = frozenset(('?x', '?y'))
# Capitalization alone cannot tell a pronoun or quantifier from a name.
# Reserved non-entities are rejected, not silently mapped to constants.
RESERVED_NAMES=frozenset('i you he she it we they me him her us them anyone anybody anything everyone everybody everything someone somebody something noone nobody nothing none all every each any some one people person this that these those unë ti ai ajo ne ju ata ato dikush askush kushdo gjithkush gjithçka asgjë çdokush çdo të gjithë njëri tjetri këta këto ky kjo je tu il elle on nous vous ils elles moi toi lui eux ceci cela personne quelquun quiconque chacun chacune tous toutes tout aucun aucune rien chaque autre'.split())
MAX_SENTENCES = 64
MAX_DOMAIN = 20
MAX_GROUND_RULES = 8192
MAX_ATOMS = 8192
MAX_PROOF = 512
MAX_RULE_EXAMINATIONS = 2_000_000
# Canonical meaning -> authored, restricted surface forms.
PROPERTIES = {
    'calm': ('calm', ('i qetë', 'e qetë'), ('calme',)),
    'active': ('active', ('aktiv', 'aktive'), ('actif', 'active')),
    'ready': ('ready', ('i gatshëm', 'e gatshme'), ('prêt', 'prête')),
    'patient': ('patient', ('i durueshëm', 'e durueshme'), ('patient', 'patiente')),
    'kind': ('kind', ('i sjellshëm', 'e sjellshme'), ('gentil', 'gentille')),
    'careful': ('careful', ('i kujdesshëm', 'e kujdesshme'), ('prudent', 'prudente')),
    'happy': ('happy', ('i lumtur', 'e lumtur'), ('heureux', 'heureuse')),
    'tired': ('tired', ('i lodhur', 'e lodhur'), ('fatigué', 'fatiguée')),
    'quiet': ('quiet', ('i heshtur', 'e heshtur'), ('silencieux', 'silencieuse')),
    'brave': ('brave', ('trim', 'trime'), ('courageux', 'courageuse')),
    'honest': ('honest', ('i ndershëm', 'e ndershme'), ('honnête',)),
    'strong': ('strong', ('i fortë', 'e fortë'), ('fort', 'forte')),
}
# (positive phrase, explicitly negated phrase), by language.
RELATIONS = {
    'know': (('knows','does not know'), ('njeh','nuk njeh'), ('connaît','ne connaît pas')),
    'help': (('helps','does not help'), ('ndihmon','nuk ndihmon'), ('aide',"n'aide pas")),
    'trust': (('trusts','does not trust'), ('i beson','nuk i beson'), ('fait confiance à','ne fait pas confiance à')),
    'visit': (('visits','does not visit'), ('viziton','nuk viziton'), ('rend visite à','ne rend pas visite à')),
    'see': (('sees','does not see'), ('sheh','nuk sheh'), ('voit','ne voit pas')),
    'follow': (('follows','does not follow'), ('ndjek','nuk ndjek'), ('suit','ne suit pas')),
}
COPULA = {'en': ('is', 'is not'), 'sq': ('është','nuk është'), 'fr': ('est',"n'est pas")}
CONNECTORS = {'en': ('If ', ' and ', ' then '), 'sq': ('Nëse ', ' dhe ', ' atëherë '), 'fr': ('Si ', ' et ', ' alors ')}
LABELS = {(True,False):'true',(False,True):'false',(False,False):'unknown',(True,True):'conflict'}

def require(condition, message):
    if not condition: raise ValueError(message)

def digest(value):
    return sha256(json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def surface(value):
    require(isinstance(value,str) and 0<len(value)<=20000,'Text bounds')
    # NFC and typographic apostrophe equivalence; reject invisible controls.
    require(all(unicodedata.category(c)[0]!='C' or c in '\n\r\t' for c in value),'Control character')
    return ' '.join(unicodedata.normalize('NFC',value).replace('’',"'").split())

def name(token, allow_variables, variable_names=('X','Y')):
    if token in variable_names:
        require(allow_variables,'Free variable')
        return '?'+token.lower()
    # Explicit, case-sensitive, single-token Latin proper names. No alias guessing.
    require(token.casefold() not in RESERVED_NAMES and 2<=len(token)<=32 and token[0].isupper() and all(
        c.isalpha() and 'LATIN' in unicodedata.name(c,'') for c in token
    ) and token[1:].islower(),'Unsupported entity')
    return token

def parse_atom(text,lang,allow_variables=False,variable_names=('X','Y')):
    require(lang in LANGUAGES,'Language')
    parts=text.split(' ',1)
    require(len(parts)==2,'Missing predicate')
    subject=name(parts[0],allow_variables,variable_names); tail=parts[1]; idx=LANGUAGES.index(lang)
    for pred,forms in PROPERTIES.items():
        choices=(forms[0],) if idx==0 else forms[idx]
        for positive,verb in ((True,COPULA[lang][0]),(False,COPULA[lang][1])):
            if tail in [verb+' '+form for form in choices]:
                return (subject,pred,None,positive)
    for pred,forms in RELATIONS.items():
        for positive,verb in ((True,forms[idx][0]),(False,forms[idx][1])):
            prefix=verb+' '
            if tail.startswith(prefix):
                return (subject,pred,name(tail[len(prefix):],allow_variables,variable_names),positive)
    raise ValueError('Unsupported predicate or syntax')

def variables(atom):
    return {term for term in (atom[0],atom[2]) if term in VARIABLES}

def parse_statement(text, lang):
    start,join,then=CONNECTORS[lang]
    if not text.startswith(start):
        return ('fact',parse_atom(text,lang))
    clauses=text[len(start):].split(then)
    require(len(clauses)==2,'Unsupported implication')
    body=tuple(parse_atom(t,lang,True) for t in clauses[0].split(join))
    head=parse_atom(clauses[1],lang,True)
    require(1<=len(body)<=6 and len(set(body))==len(body),'Premise bounds')
    require(variables(head)<=set().union(*(variables(a) for a in body)),'Unbound consequent')
    return ('rule',(body,head))

def identify(text,mode,parser):
    require(mode in (*LANGUAGES,'auto'),'Unsupported language')
    if mode!='auto':return mode,parser(text,mode)
    matches=[]
    for lang in LANGUAGES:
        try:matches.append((lang,parser(text,lang)))
        except ValueError:pass
    require(len(matches)==1,'Unsupported or ambiguous language')
    return matches[0]

@dataclass(frozen=True)
class Theory:
    facts: tuple
    rules: tuple
    query: tuple
    entities: tuple
    sources: tuple
    query_language: str
    formal_sha256: str
    input_sha256: str

def compile_input(theory,query,language='auto'):
    t=surface(theory);q=surface(query)
    require(t.endswith('.') and q.endswith(('.', '?')),'Explicit termination required')
    statements=[s.strip() for s in t[:-1].split('.')]
    require(1<=len(statements)<=MAX_SENTENCES and all(0<len(s)<=600 for s in statements),'Sentence bounds')
    facts=[];rules=[];sources=[]
    for i,statement in enumerate(statements,1):
        lang,(kind,value)=identify(statement,language,parse_statement)
        sid='s'+str(i)
        (facts if kind=='fact' else rules).append((sid,value))
        sources.append((sid,lang,statement))
    qlang,atom=identify(q[:-1].strip(),language,parse_atom)
    require(bool(facts),'No source facts')
    atoms=[a for _,a in facts]+[atom]
    for _,(body,head) in rules:atoms.extend((*body,head))
    domain=tuple(sorted({term for a in atoms for term in (a[0],a[2]) if term is not None and term not in VARIABLES}))
    require(1<=len(domain)<=MAX_DOMAIN,'Entity bounds')
    formal=digest((facts,rules,atom))
    return Theory(tuple(facts),tuple(rules),atom,domain,tuple(sources),qlang,formal,digest((theory,query,language)))

def negate(a):return (*a[:3],not a[3])

def substitute(a,binding):
    return (binding.get(a[0],a[0]),a[1],binding.get(a[2],a[2]),a[3])

def expand(c):
    out=[]
    for sid,(body,head) in c.rules:
        vs=sorted(set().union(*(variables(a) for a in (*body,head))))
        require(len(out)+len(c.entities)**len(vs)<=MAX_GROUND_RULES,'Ground rule bounds')
        for values in product(c.entities,repeat=len(vs)):
            b=dict(zip(vs,values))
            out.append((sid,tuple(sorted(b.items())),tuple(substitute(a,b) for a in body),substitute(head,b)))
    return out

def infer(c,budget):
    known={}
    for sid,a in c.facts:
        known.setdefault(a,(sid,(),(),0))
    gr=expand(c);n=0;work=0
    while True:
        work+=len(gr);require(work<=MAX_RULE_EXAMINATIONS,"Inference work bounds")
        candidates=[(1+max(known[p][3] for p in body),sid,b,body,head)
                    for sid,b,body,head in gr if head not in known and all(p in known for p in body)]
        if not candidates:break
        if n>=budget:return None
        depth,sid,b,body,head=min(candidates)
        known[head]=(sid,b,body,depth);n+=1
        require(len(known)<=MAX_ATOMS,'Closure size bounds')
    def proof(a):
        seen=set();nodes=[]
        def visit(x):
            if x in seen:return
            sid,b,body,depth=known[x]
            for p in body:visit(p)
            seen.add(x)
            nodes.append(dict(atom=list(x),source=sid,binding=dict(b),premises=[list(p) for p in body]))
        visit(a);require(len(nodes)<=MAX_PROOF,'Proof bounds')
        return nodes
    pos,neg=c.query,negate(c.query)
    label=LABELS[pos in known,neg in known]
    proofs={k:proof(a) for k,a in [('true',pos),('false',neg)] if a in known}
    return dict(schema='xsus-formal-v1',inputSha256=c.input_sha256,formalSha256=c.formal_sha256,label=label,
                closure=[list(x) for x in sorted(known)],proofs=proofs,applications=n)

def ground_atom(value,entities):
    require(type(value) is list and len(value)==4,'Atom shape')
    subject,pred,obj,pol=value
    require(type(subject) is str and subject in entities and type(pred) is str and type(pol) is bool,'Atom fields')
    require((pred in PROPERTIES and obj is None) or (pred in RELATIONS and type(obj) is str and obj in entities),'Predicate arity')
    return tuple(value)

def verify(theory,query,language,cert):
    """Independent certificate replay: validate grounded rules via substitution,
    source facts, exact proof DAG, and a closed superset excluding absent goals.
    Never trust the compiler caller's IR or an inference result's claimed label."""
    try:
        c=compile_input(theory,query,language)
        require(type(cert) is dict and set(cert)=={'schema','inputSha256','formalSha256','label','closure','proofs','applications'},'Certificate fields')
        require(cert['schema']=='xsus-formal-v1' and cert['inputSha256']==c.input_sha256 and cert['formalSha256']==c.formal_sha256,'Certificate identity')
        require(type(cert['applications']) is int and 0<=cert['applications']<=MAX_ATOMS,'Application count')
        require(type(cert['closure']) is list and len(cert['closure'])<=MAX_ATOMS,'Closure size')
        closed={ground_atom(a,c.entities) for a in cert['closure']}
        fact_atoms={a for _,a in c.facts}
        require(len(closed)==len(cert['closure']) and fact_atoms<=closed,'Closure membership')
        # Separate round-based least-fixed-point verification. No inference trace
        # or shared expansion helper is trusted; no extraneous atoms allowed.
        local={}
        for sid,(body,head) in c.rules:
            keys=sorted({v for a in (*body,head) for v in (a[0],a[2]) if v in VARIABLES})
            for vals in product(c.entities,repeat=len(keys)):
                bind=dict(zip(keys,vals))
                def instantiate(a):
                    return tuple(bind.get(v,v) if i in (0,2) else v for i,v in enumerate(a))
                local[(sid,tuple(sorted(bind.items())))]=(tuple(instantiate(a) for a in body),instantiate(head))
                require(len(local)<=MAX_GROUND_RULES,'Rule bounds')
        reached=set(fact_atoms);work=0
        while True:
            work+=len(local);require(work<=MAX_RULE_EXAMINATIONS,"Verification work bounds")
            new={h for b,h in local.values() if all(a in reached for a in b)}-reached
            if not new:break
            reached.update(new);require(len(reached)<=MAX_ATOMS,'Verification bounds')
        require(closed==reached and cert['applications']==len(reached-fact_atoms),'Invalid fixed point')
        label=LABELS[c.query in reached,negate(c.query) in reached]
        require(cert['label']==label and type(cert['proofs']) is dict,'Label')
        targets={k:a for k,a in [('true',c.query),('false',negate(c.query))] if a in reached}
        require(set(cert['proofs'])==set(targets),'Missing or extraneous polarity')
        facts=dict(c.facts)
        for pol,target in targets.items():
            nodes=cert['proofs'][pol]
            require(type(nodes) is list and 1<=len(nodes)<=MAX_PROOF,'Proof size')
            known={}
            for node in nodes:
                require(type(node) is dict and set(node)=={'atom','source','binding','premises'},'Node fields')
                a=ground_atom(node['atom'],c.entities)
                sid=node['source'];b=node['binding'];prem=node['premises']
                require(type(sid) is str and type(b) is dict and set(b)<=VARIABLES and all(type(v) is str and v in c.entities for v in b.values()),'Node binding')
                require(type(prem) is list and len(prem)<=6,'Premise bounds')
                p=tuple(ground_atom(v,c.entities) for v in prem)
                require(a not in known and all(x in known for x in p),'Topological order')
                if sid in facts:require(facts[sid]==a and not b and not p,'Fact provenance')
                else:require(local.get((sid,tuple(sorted(b.items()))))==(p,a),'Rule provenance')
                known[a]=p
            require(a==target,'Root mismatch')
            todo=[target];seen=set()
            while todo:
                cur=todo.pop()
                if cur not in seen:seen.add(cur);todo.extend(known[cur])
            require(seen==set(known),'Extraneous proof node')
        return True
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError):
        return False

def reason(theory,query,language='auto',budget=MAX_ATOMS):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False)
    try:
        require(type(budget) is int and 0<=budget<=MAX_ATOMS,'Budget bounds')
        c=compile_input(theory,query,language)
        cert=infer(c,budget)
        if cert is None or not verify(theory,query,language,cert):
            return dict(**base,decision='abstain',label=None,reason='incomplete-or-unverified')
        return dict(**base,decision='verified-conditional-conflict' if cert['label']=='conflict' else 'verified-conditional',
                    label=cert['label'],certificate=cert,sourceLanguages=[list(x[:2]) for x in c.sources],
                    queryLanguage=c.query_language,reason='relative-to-supplied-controlled-statements')
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError):
        return dict(**base,decision='abstain',label=None,reason='unsupported-input-or-bounds')
