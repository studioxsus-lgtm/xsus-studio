"""Experimental finite deterministic structural counterfactual reasoning.

Explicit model equations are assumptions, not discovered causal relationships.
Abduce compatible Boolean input assignments, replace intervened equations,
evaluate the paired alternate world with the same remaining inputs, verify.
No probabilities, statistical causal identification, or external truth claim.
"""
from dataclasses import dataclass
from itertools import product
from formalization_model import LANGUAGES, identify, name, require, surface, digest
from compositional_model import Work, WorkLimit

MAX_INPUTS=12
MAX_VARIABLES=32
MAX_EXPR_NODES=63
MAX_EXPR_DEPTH=8
MAX_WORK=4_000_000
MAX_WORLDS=1<<MAX_INPUTS
SYNTAX={
 'en':dict(input='Input ',rule='Rule ',observe='Observe ',intervene='Set ',truth=('false','true'),not_='not ',join=(' and ',' or ',' xor ')),
 'sq':dict(input='Hyrje ',rule='Rregull ',observe='Vëzhgo ',intervene='Vendos ',truth=('e pavërtetë','e vërtetë'),not_='jo ',join=(' dhe ',' ose ',' xor ')),
 'fr':dict(input='Entrée ',rule='Règle ',observe='Observer ',intervene='Fixer ',truth=('faux','vrai'),not_='non ',join=(' et ',' ou ',' xor ')),
}

def identifier(token):
    # Shared restricted Latin identifiers; reserve Boolean words even with
    # capitalization and keywords so identifiers cannot impersonate syntax.
    reserved={x.casefold().strip() for spec in SYNTAX.values()
              for key in ('input','rule','observe','intervene','not_') for x in (spec[key],)}
    reserved|={x.casefold().strip() for spec in SYNTAX.values() for x in (*spec['truth'],*spec['join'])}
    require(token.casefold() not in reserved,'Reserved identifier')
    return name(token,False)

def parse_expr(text,lang):
    spec=SYNTAX[lang];nodes=0
    def parse(s,depth):
        nonlocal nodes
        nodes+=1
        require(nodes<=MAX_EXPR_NODES and depth<=MAX_EXPR_DEPTH and s,'Expression bounds')
        if s in spec['truth']:return ('const',s==spec['truth'][1])
        if not s.startswith('('):
            require('(' not in s and ')' not in s,'Unexpected grouping')
            return ('var',identifier(s))
        require(s.endswith(')'),'Parenthesis')
        inner=s[1:-1].strip()
        if inner.startswith(spec['not_']):
            return ('not',parse(inner[len(spec['not_']):],depth+1))
        level=0;start=0;seen=[];parts=[];i=0
        while i<len(inner):
            if inner[i]=='(':level+=1
            elif inner[i]==')':
                level-=1;require(level>=0,'Parenthesis')
            if level==0:
                matches=[(j,word) for j,word in enumerate(spec['join']) if inner.startswith(word,i)]
                if matches:
                    j,word=matches[0]
                    parts.append(inner[start:i].strip());seen.append(j)
                    i+=len(word);start=i;continue
            i+=1
        require(level==0 and seen and len(set(seen))==1,'Explicit operator grouping')
        parts.append(inner[start:].strip())
        op=('and','or','xor')[seen[0]]
        require(2<=len(parts)<=8 and (op!='xor' or len(parts)==2),'Operator arity')
        return (op,tuple(parse(x,depth+1) for x in parts))
    return parse(text,0)

def dependencies(expr):
    if expr[0]=='var':return {expr[1]}
    if expr[0]=='const':return set()
    if expr[0]=='not':return dependencies(expr[1])
    return set().union(*(dependencies(c) for c in expr[1]))

def parse_model_statement(text,lang):
    spec=SYNTAX[lang]
    if text.startswith(spec['input']):
        return ('input',identifier(text[len(spec['input']):]),None)
    require(text.startswith(spec['rule']),'Model declaration')
    terms=text[len(spec['rule']):].split(' = ')
    require(len(terms)==2,'Rule equation')
    return ('rule',identifier(terms[0]),parse_expr(terms[1],lang))

def parse_assignment(text,lang,section):
    spec=SYNTAX[lang];prefix=spec[section]
    require(text.startswith(prefix),'Assignment declaration')
    fields=text[len(prefix):].split(' = ')
    require(len(fields)==2 and fields[1] in spec['truth'],'Boolean assignment')
    return identifier(fields[0]),fields[1]==spec['truth'][1]

def sentences(value,max_count,empty=False):
    if empty and value=='':return []
    t=surface(value)
    require(t.endswith('.'),'Explicit statement termination')
    ss=[x.strip() for x in t[:-1].split('.')]
    require(1<=len(ss)<=max_count and all(0<len(x)<=800 for x in ss),'Statement bounds')
    return ss

@dataclass(frozen=True)
class Problem:
    inputs:tuple
    equations:tuple
    variables:tuple
    order:tuple
    observations:tuple
    interventions:tuple
    query:tuple
    model_languages:tuple
    observation_languages:tuple
    intervention_languages:tuple
    query_language:str
    formal_sha256:str
    input_sha256:str

def compile_input(model,observations,interventions,query,language='auto'):
    require(language in (*LANGUAGES,'auto'),'Language')
    inputs=set();equations={};model_lang=[]
    for statement in sentences(model,MAX_VARIABLES):
        lang,(kind,var,expr)=identify(statement,language,parse_model_statement)
        require(var not in inputs and var not in equations,'Duplicate variable declaration')
        if kind=='input':inputs.add(var)
        else:equations[var]=expr
        model_lang.append(lang)
    require(1<=len(inputs)<=MAX_INPUTS,'Exogenous input bounds')
    variables=inputs|set(equations)
    require(len(variables)<=MAX_VARIABLES,'Model size')
    for expr in equations.values():
        require(dependencies(expr)<=variables,'Undefined equation dependency')
    # Deterministic cycle rejection and topological order.
    order=[];done=set(inputs);pending=set(equations)
    while pending:
        ready=sorted(v for v in pending if dependencies(equations[v])<=done)
        require(bool(ready),'Cyclic structural model')
        for v in ready:order.append(v);done.add(v);pending.remove(v)
    def parse_section(text,section):
        out={};langs=[]
        for statement in sentences(text,MAX_VARIABLES,empty=True):
            lang,(v,b)=identify(statement,language,lambda t,l:parse_assignment(t,l,section))
            require(v in variables and v not in out,'Unknown or duplicate assignment')
            out[v]=b;langs.append(lang)
        return tuple(sorted(out.items())),tuple(langs)
    obs,obs_lang=parse_section(observations,'observe')
    do,do_lang=parse_section(interventions,'intervene')
    q=surface(query)
    require(q.endswith(('.', '?')),'Explicit query termination')
    text=q[:-1].strip()
    if language=='auto':
        matches=[]
        for lang in LANGUAGES:
            try:matches.append((lang,parse_expr(text,lang)))
            except ValueError:pass
        require(bool(matches) and all(ast==matches[0][1] for _,ast in matches),'Unsupported or ambiguous query')
        qlang,ast=(matches[0] if len(matches)==1 else ('neutral',matches[0][1]))
    else:qlang,ast=identify(text,language,parse_expr)
    require(dependencies(ast)<=variables,'Undefined query variable')
    inp=tuple(sorted(inputs));eq=tuple(sorted(equations.items()));vs=tuple(sorted(variables))
    return Problem(inp,eq,vs,tuple(order),obs,do,ast,tuple(model_lang),obs_lang,do_lang,qlang,
                   digest((inp,eq,obs,do,ast)),digest((model,observations,interventions,query,language)))

def evaluate_expr(expr,values,work):
    work.charge();op=expr[0]
    if op=='var':return values[expr[1]]
    if op=='const':return expr[1]
    if op=='not':return not evaluate_expr(expr[1],values,work)
    rs=[evaluate_expr(c,values,work) for c in expr[1]]
    if op=='and':return all(rs)
    if op=='or':return any(rs)
    return rs[0]!=rs[1]

def execute(problem,context,intervention,work):
    values=dict(zip(problem.inputs,context))
    clamp=dict(intervention)
    for v in problem.inputs:
        if v in clamp:values[v]=clamp[v]
    equations=dict(problem.equations)
    for v in problem.order:
        work.charge()
        values[v]=clamp[v] if v in clamp else evaluate_expr(equations[v],values,work)
    return values

def support_label(values):
    if not values:return 'incompatible'
    if all(values):return 'true'
    if not any(values):return 'false'
    return 'undetermined'

def summarize(rows,examined):
    pairs={'00':0,'01':0,'10':0,'11':0}
    for r in rows:pairs[str(int(r['factualOutcome']))+str(int(r['counterfactualOutcome']))]+=1
    increased=pairs['01'];decreased=pairs['10'];total=len(rows)
    changes=increased+decreased
    effect='mixed-direction' if increased and decreased else 'increase-only' if increased else 'decrease-only' if decreased else 'invariant'
    conditioned=[r['factualOutcome'] for r in rows if r['conditionCompatible']]
    return dict(examinedContexts=examined,compatibleContexts=total,
                factualLabel=support_label([r['factualOutcome'] for r in rows]),
                counterfactualLabel=support_label([r['counterfactualOutcome'] for r in rows]),
                conditioningLabel=support_label(conditioned),conditioningContexts=len(conditioned),
                transitions=pairs,effect=effect,possibleChange=changes>0,necessaryChange=bool(total and changes==total))

def infer(problem,budget):
    work=Work(budget);rows=[];examined=1<<len(problem.inputs)
    for ctx in product((False,True),repeat=len(problem.inputs)):
        work.charge()
        factual=execute(problem,ctx,(),work)
        if any(factual[k]!=v for k,v in problem.observations):continue
        alternative=execute(problem,ctx,problem.interventions,work)
        p=evaluate_expr(problem.query,factual,work);q=evaluate_expr(problem.query,alternative,work)
        condition=all(factual[k]==v for k,v in problem.interventions)
        rows.append(dict(context=list(ctx),factual=[factual[v] for v in problem.variables],
                         counterfactual=[alternative[v] for v in problem.variables],
                         factualOutcome=p,counterfactualOutcome=q,conditionCompatible=condition))
    if not rows:return None,work.checks
    cert=dict(schema='xsus-counterfactual-v1',inputSha256=problem.input_sha256,formalSha256=problem.formal_sha256,
              inputs=list(problem.inputs),variables=list(problem.variables),worlds=rows,summary=summarize(rows,examined))
    return cert,work.checks

def replay_assignment(problem,context,intervention,work):
    """Independent recursive evaluation rather than topological solver order."""
    source=dict(zip(problem.inputs,context));clamp=dict(intervention);equations=dict(problem.equations);memo={}
    def read(v):
        work.charge()
        if v not in memo:
            if v in clamp:memo[v]=clamp[v]
            elif v in source:memo[v]=source[v]
            else:memo[v]=eval_tree(equations[v])
        return memo[v]
    def eval_tree(tree):
        work.charge()
        if tree[0]=='var':return read(tree[1])
        if tree[0]=='const':return tree[1]
        if tree[0]=='not':return eval_tree(tree[1]) is False
        vals=tuple(eval_tree(x) for x in tree[1]);count=sum(int(v) for v in vals)
        if tree[0]=='and':return count==len(vals)
        if tree[0]=='or':return count>0
        return count==1
    for v in problem.variables:read(v)
    return memo,eval_tree(problem.query)

def exact_bits(value,length):
    return type(value) is list and len(value)==length and all(type(x) is bool for x in value)

def verify(model,observations,interventions,query,language,certificate,budget=MAX_WORK):
    try:
        require(type(budget) is int and 0<=budget<=MAX_WORK,'Verifier budget')
        p=compile_input(model,observations,interventions,query,language)
        c=certificate
        require(type(c) is dict and set(c)=={'schema','inputSha256','formalSha256','inputs','variables','worlds','summary'},'Certificate fields')
        require(c['schema']=='xsus-counterfactual-v1' and c['inputSha256']==p.input_sha256 and c['formalSha256']==p.formal_sha256,'Certificate identity')
        require(c['inputs']==list(p.inputs) and c['variables']==list(p.variables),'Variable identity')
        rows=c['worlds'];require(type(rows) is list and 1<=len(rows)<=MAX_WORLDS,'World bounds')
        work=Work(budget);i=0;n=len(p.inputs);examined=1<<n
        transitions={'00':0,'01':0,'10':0,'11':0};conditional_true=0;conditional_count=0
        factual_true=0;alternate_true=0
        # Independently enumerate every binary counter, excluding only
        # observations contradicted by independently replayed structural equations.
        for mask in range(examined):
            work.charge()
            ctx=[bool((mask>>(n-1-j))&1) for j in range(n)]
            f,fo=replay_assignment(p,ctx,(),work)
            if not all(f[v] is b for v,b in p.observations):continue
            require(i<len(rows),'Missing compatible context')
            cf,co=replay_assignment(p,ctx,p.interventions,work);row=rows[i];i+=1
            require(type(row) is dict and set(row)=={'context','factual','counterfactual','factualOutcome','counterfactualOutcome','conditionCompatible'},'World fields')
            require(exact_bits(row['context'],n) and row['context']==ctx,'Context identity')
            require(exact_bits(row['factual'],len(p.variables)) and row['factual']==[f[v] for v in p.variables],'Factual equation replay')
            require(exact_bits(row['counterfactual'],len(p.variables)) and row['counterfactual']==[cf[v] for v in p.variables],'Intervention equation replay')
            compatible=all(f[v] is b for v,b in p.interventions)
            require(type(row['factualOutcome']) is bool and row['factualOutcome'] is fo and type(row['counterfactualOutcome']) is bool and row['counterfactualOutcome'] is co
                    and type(row['conditionCompatible']) is bool and row['conditionCompatible'] is compatible,'Outcome or conditioning mismatch')
            transitions[f'{int(fo)}{int(co)}']+=1;factual_true+=int(fo);alternate_true+=int(co)
            if compatible:conditional_count+=1;conditional_true+=int(fo)
        require(i==len(rows)>0,'Extra or missing compatible context')
        def label(count,total):
            return 'incompatible' if total==0 else 'false' if count==0 else 'true' if count==total else 'undetermined'
        up=transitions['01'];down=transitions['10'];changed=up+down
        direction={(False,False):'invariant',(True,False):'increase-only',(False,True):'decrease-only',(True,True):'mixed-direction'}[up>0,down>0]
        expected=dict(examinedContexts=examined,compatibleContexts=i,
                      factualLabel=label(factual_true,i),counterfactualLabel=label(alternate_true,i),conditioningLabel=label(conditional_true,conditional_count),
                      conditioningContexts=conditional_count,transitions=transitions,effect=direction,possibleChange=changed!=0,necessaryChange=changed==i)
        summary=c['summary']
        # Strict recursive type equality (JSON booleans are not integer counts).
        def exact(a,b):
            if type(a) is not type(b):return False
            if type(a) is dict:return set(a)==set(b) and all(exact(a[k],b[k]) for k in a)
            return a==b
        require(exact(summary,expected),'Summary mismatch')
        return True
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError):return False

def reason(model,observations,interventions,query,language='auto',budget=MAX_WORK,verification_budget=MAX_WORK):
    base=dict(experimental=True,productionReady=False,sourceTruthVerified=False,causalModelAssumed=True,
              probabilitiesEstimated=False)
    try:
        require(type(budget) is int and 0<=budget<=MAX_WORK,'Inference budget')
        require(type(verification_budget) is int and 0<=verification_budget<=MAX_WORK,'Verifier budget')
        p=compile_input(model,observations,interventions,query,language)
        cert,cost=infer(p,budget)
        if cert is None:
            # No compatible context: abstain, not a causal conclusion.
            return dict(**base,decision='abstain',label=None,reason='incompatible-observations')
        if not verify(model,observations,interventions,query,language,cert,verification_budget):
            return dict(**base,decision='abstain',label=None,reason='unverified-certificate-or-verifier-budget')
        summary=cert['summary']
        return dict(**base,decision='verified-conditional-counterfactual',label=summary['counterfactualLabel'],
                    summary=summary,certificate=cert,stats=dict(workUnits=cost,exogenousInputs=len(p.inputs),variables=len(p.variables)),
                    queryLanguage=p.query_language,modelLanguages=list(p.model_languages),
                    observationLanguages=list(p.observation_languages),interventionLanguages=list(p.intervention_languages),
                    reason='relative-to-supplied-acyclic-boolean-structural-model')
    except WorkLimit:
        return dict(**base,decision='abstain',label=None,reason='inference-work-budget')
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError):
        return dict(**base,decision='abstain',label=None,reason='unsupported-input-or-bounds')
