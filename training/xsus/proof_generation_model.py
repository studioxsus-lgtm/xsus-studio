"""Controlled-English Horn-rule compiler, proof search and independent replay.
Explicit negation; open world; no default negation or natural-language truth claim.
"""
import re,itertools,collections
from grounding_data import require
VAR='?x'
WORD=re.compile(r'^[a-z]+$')
ENTITY=r'(?:the [a-z]+(?: [a-z]+)?|[a-z]+)'
ENTITY_VALUE=re.compile(r'^[a-z]+(?: [a-z]+)?$')
PRON={'someone','something','they','it','anyone','anything'}
VERBS={'chases','sees','needs','eats','likes','visits'}
BASE={x[:-1]:x for x in VERBS}
# Controlled grammar, not a general English parser.
def tokens(t):
    if not isinstance(t,str) or not t.strip() or len(t)>450:raise ValueError('Text bounds')
    t=t.strip().lower().rstrip('.').strip()
    if not re.fullmatch(r'[a-z ,]+',t):raise ValueError('Unsupported syntax')
    return t
def entity(s,variable=True):
    s=s.strip()
    if s.startswith('the '):s=s[4:]
    require(bool(ENTITY_VALUE.fullmatch(s)),'Entity token')
    if s in PRON:
        require(variable,'Variable in ground atom')
        return VAR
    return s
def atom(s,inherit=None,variable=True):
    s=tokens(s)
    m=re.fullmatch(r'('+ENTITY+r') (is|are) (not )?([a-z]+)',s)
    if m:
        a,_,neg,b=m.groups();return (entity(a,variable),'is',b,not bool(neg))
    m=re.fullmatch(r'('+ENTITY+r') (does|do) not ([a-z]+) ('+ENTITY+r')',s)
    if m:
        a,_,v,b=m.groups();require(v in BASE,'Unrecognized negative verb')
        return (entity(a,variable),BASE[v],entity(b,variable),False)
    m=re.fullmatch(r'('+ENTITY+r') ('+'|'.join(sorted(VERBS|set(BASE)))+r') ('+ENTITY+r')',s)
    if m:
        a,v,b=m.groups()
        if v in VERBS or v in BASE:return (entity(a,variable),BASE.get(v,v),entity(b,variable),True)
    if inherit:
        # Elided subject/verb in conjunction ("and blue", "and not blue").
        if re.fullmatch(r'(?:not )?[a-z]+',s):
            a=s.split();return (inherit,'is',a[-1],len(a)==1)
        if re.fullmatch(r'(?:is|are) (?:not )?[a-z]+',s):
            a=s.split();return (inherit,'is',a[-1],'not' not in a)
        prefix='someone' if inherit==VAR else 'the '+inherit if ' ' in inherit else inherit
        return atom(prefix+' '+s,None,variable)
    raise ValueError('Unsupported atom')
def parse_rule(s):
    s=tokens(s)
    if s.startswith('if '):
        p=s[3:].split(' then ')
        require(len(p)==2,'Rule separator')
        body=[]
        for clause in p[0].split(' and '):
            body.append(atom(clause,body[-1][0] if body else None,True))
        head=atom(p[1],body[-1][0] if body else None,True)
    else:
        m=re.fullmatch(r'(?:all )?([a-z, ]+) (people|things) are (not )?([a-z]+)',s)
        require(m is not None,'Unsupported universal rule')
        a,_,neg,b=m.groups()
        words=[x.strip() for x in re.split(r',| and ',a)]
        require(all(WORD.fullmatch(x) for x in words),'Universal attributes')
        body=[(VAR,'is',x,True) for x in words];head=(VAR,'is',b,not bool(neg))
    require(1<=len(body)<=6 and len(set(body))==len(body),'Rule arity')
    require(VAR not in head[:3] or any(VAR in a[:3] for a in body),'Unbound consequent')
    return tuple(body),head
def compile_theory(text):
    require(isinstance(text,str) and 0<len(text)<=5000 and text.strip(),'Theory bounds')
    require(text.strip().endswith('.'),'Sentence termination')
    ss=[x.strip() for x in text.split('.')[:-1]]
    require(1<=len(ss)<=64 and all(ss),'Sentence count')
    facts={};rules={}
    for i,s in enumerate(ss):
        k='s'+str(i+1);t=s.lower()
        if t.startswith('if ') or re.search(r'\b(?:people|things) are\b',t):
            rules[k]=parse_rule(s)
        else:facts[k]=atom(s,variable=False)
    require(facts,'No facts')
    return facts,rules
def opposite(a):return (*a[:3],not a[3])
def ground(a,c):
    return tuple(c if v==VAR else v for v in a)
def domain(facts,rules,query):
    aa=list(facts.values())+[query]
    for b,h in rules.values():aa.extend(b);aa.append(h)
    vals={a[0] for a in aa if a[0]!=VAR}
    vals.update(a[2] for a in aa if a[1]!='is' and a[2]!=VAR)
    require(1<=len(vals)<=32,'Domain bounds')
    return sorted(vals)
def grounded(facts,rules,q):
    cs=domain(facts,rules,q);out=[]
    for k,(b,h) in sorted(rules.items()):
        binds=cs if any(VAR in x[:3] for x in [*b,h]) else [None]
        for c in binds:out.append((k,c,tuple(ground(a,c) for a in b),ground(h,c)))
    require(len(out)<=2048,'Ground rule bounds')
    return out
def goal_dist(gr,q):
    d={q:0,opposite(q):0}
    # Complete reverse dependency cone; cycles terminate by monotone depth.
    for _ in range(len(gr)+1):
        changed=False
        for _,_,b,h in gr:
            if h in d:
                for a in b:
                    if a not in d or d[a]>d[h]+1:d[a]=d[h]+1;changed=True
        if not changed:break
    return d
def proof_for(a,known):
    used=set();out=[]
    def visit(x):
        if x in used:return
        n=known[x]
        for p in n['premises']:visit(p)
        out.append(dict(atom=list(x),fact=n['fact'],rule=n['rule'],binding=n['binding'],premises=[list(v) for v in n['premises']]))
        used.add(x)
    visit(a);return out
def feats(g,q,known,d):
    k,c,b,h=g
    # Goal or explicit opposite both count; learned policy orders rules only.
    match=sum(h[i]==q[i] for i in range(3))
    return [float(h[:3]==q[:3]),float(h[1]==q[1]),float(h[0]==q[0]),float(h[2]==q[2]),float(h[3]==q[3]),
            match/3,len(b)/6,sum(a in known for a in b)/len(b),sum(a[1]==q[1] for a in b)/len(b),
            sum(a[0]==q[0] for a in b)/len(b),1/(1+d[h]) if h in d else 0.,float(h in d),float(c is not None)]
DIM=13
def solve(text,question,budget=None,policy='exact',head=None):
    """No answer labels, proof annotations, or hidden formal input."""
    facts,rules=compile_theory(text);q=atom(question,variable=False);gr=grounded(facts,rules,q);d=goal_dist(gr,q)
    require(policy in ('exact','fifo','goal','learned'),'Search policy')
    if policy=='learned':require(head is not None,'Missing learned policy')
    active=[g for g in gr if policy in ('exact','fifo') or g[3] in d]
    known={}
    for k,a in facts.items():known.setdefault(a,dict(fact=k,rule=None,binding=None,premises=(),depth=0))
    n=0;saturated=False
    while True:
        candidates=[g for g in active if g[3] not in known and all(a in known for a in g[2])]
        if not candidates:saturated=True;break
        if budget is not None and n>=budget:break
        if policy=='learned':
            import numpy as np
            from alignment_model import score
            values=score(head,np.asarray([feats(g,q,known,d) for g in candidates],np.float32))
            g=candidates[int(np.argmax(values))]
        elif policy=='goal':g=min(candidates,key=lambda x:(d[x[3]],1+max(known[a]['depth'] for a in x[2]),x[0],x[1] or ''))
        elif policy=='exact':g=min(candidates,key=lambda x:(1+max(known[a]['depth'] for a in x[2]),x[0],x[1] or ''))
        else:g=candidates[0]
        k,c,b,h=g;known[h]=dict(fact=None,rule=k,binding=c,premises=b,depth=1+max(known[a]['depth'] for a in b));n+=1
    # Never conclude UNKNOWN from search exhaustion. Incomplete searches
    # cannot exclude a conflicting proof either; positive proof is evidence.
    a,b=q in known,opposite(q) in known
    if a and b:label='conflict'
    elif not saturated:label='incomplete'
    elif a:label='true'
    elif b:label='false'
    else:label='unknown'
    proofs={}
    if a:proofs['true']=proof_for(q,known)
    if b:proofs['false']=proof_for(opposite(q),known)
    return dict(label=label,proofs=proofs,saturated=saturated,applications=n,known=[list(a) for a in sorted(known)],
                scope='all' if policy in ('exact','fifo') else 'goal',depth=known[q if a else opposite(q)]['depth'] if a or b else None)
def as_atom(v):
    require(isinstance(v,(list,tuple)) and len(v)==4 and all(isinstance(t,str) and ENTITY_VALUE.fullmatch(t) for t in v[:3]) and v[1] in VERBS|{'is'} and type(v[3]) is bool,'Atom shape')
    return tuple(v)
def verify_proof(text,question,proof,polarity):
    """Replay proof without search or labels, strict provenance and binding."""
    try:
        facts,rules=compile_theory(text);q=atom(question,variable=False)
        require(polarity in ('true','false'),'Polarity')
        target=q if polarity=='true' else opposite(q)
        require(isinstance(proof,list) and 1<=len(proof)<=512,'Proof bounds')
        ground_rules={(k,c):(b,h) for k,c,b,h in grounded(facts,rules,q)}
        known={};parents={}
        for node in proof:
            require(isinstance(node,dict) and set(node)=={'atom','fact','rule','binding','premises'},'Node fields')
            a=as_atom(node['atom']);p=tuple(as_atom(v) for v in node['premises'])
            require(a not in known and all(v in known for v in p),'Topological order')
            if node['fact'] is not None:
                require(isinstance(node['fact'],str) and facts.get(node['fact'])==a and node['rule'] is None and node['binding'] is None and not p,'Fact provenance')
            else:
                require(isinstance(node['rule'],str) and (node['binding'] is None or isinstance(node['binding'],str)),'Rule provenance')
                g=ground_rules.get((node['rule'],node['binding']))
                require(g is not None and g==(p,a),'Rule replay')
            known[a]=True;parents[a]=p
        require(target==a,'Root mismatch')
        todo=[target];seen=set()
        while todo:
            x=todo.pop()
            if x not in seen:seen.add(x);todo.extend(parents[x])
        return len(seen)==len(known)
    except (ValueError,TypeError,KeyError):return False
def verify_saturation(text,question,known,scope='all',label='unknown'):
    """A closed superset excluding a target proves its non-derivability.
    Proofs for present atoms are checked separately; no unknown from timeout.
    """
    try:
        facts,rules=compile_theory(text);q=atom(question,variable=False);gr=grounded(facts,rules,q)
        require(scope in ('all','goal') and label in ('true','false','unknown','conflict'),'Certificate scope')
        if scope=='goal':
            d=goal_dist(gr,q);gr=[g for g in gr if g[3] in d]
        require(isinstance(known,list) and len(known)<=4096,'Certificate bounds')
        s={as_atom(a) for a in known}
        require(len(s)==len(known) and set(facts.values()).issubset(s),'Missing source facts')
        require(all(not all(a in s for a in b) or h in s for _,_,b,h in gr),'Not closed')
        a,b=q in s,opposite(q) in s
        return {'true':a and not b,'false':b and not a,'unknown':not a and not b,'conflict':a and b}[label]
    except (ValueError,TypeError,KeyError):return False
def verified_result(text,question,result):
    if not result['saturated'] or result['label'] not in ('true','false','unknown','conflict'):return False
    if not verify_saturation(text,question,result['known'],result['scope'],result['label']):return False
    expected={'true':{'true'},'false':{'false'},'unknown':set(),'conflict':{'true','false'}}[result['label']]
    return set(result['proofs'])==expected and all(verify_proof(text,question,p,k) for k,p in result['proofs'].items())

def reason(theory,question,budget=None,policy='exact',head=None):
    """Research API: conditional logic result, not a factual answer generator."""
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False)
    try:
        require(budget is None or type(budget) is int and 0<=budget<=2048,'Budget bounds')
        r=solve(theory,question,budget,policy,head)
        if not verified_result(theory,question,r):
            return dict(**base,decision='abstain',label=None,proofs={},reason='incomplete-or-unverified-reasoning')
        return dict(**base,decision='verified-conditional-conflict' if r['label']=='conflict' else 'verified-conditional',label=r['label'],
                    proofs=r['proofs'],closureCertificate=r['known'],scope=r['scope'],reason='relative-to-supplied-controlled-rules')
    except (ValueError,TypeError,KeyError):
        return dict(**base,decision='abstain',label=None,proofs={},reason='unsupported-input')
