"""Stateless bounded arithmetic and formal inference, with no executable tools."""
import ast
import re
from fractions import Fraction
from dataclasses import asdict
from core.intelligence.reasoning_v1 import Rule, ReasoningEngine, verify_proof

_ARITHMETIC=re.compile(r'[0-9.()+*/^\-\s×÷−]+')
_NUMBER=re.compile(r'(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)')
_ATOM=re.compile(r'[a-z][a-z0-9_]{0,63}')

def calculate(expression):
    if not isinstance(expression,str) or not expression.strip() or len(expression)>256 or not _ARITHMETIC.fullmatch(expression):
        raise ValueError('Unsupported mathematical expression')
    source=expression.strip().replace('×','*').replace('÷','/').replace('−','-').replace('^','**')
    if source.count('(')>32 or len(source)>512: raise ValueError('Expression too complex')
    try: tree=ast.parse(source,mode='eval')
    except (SyntaxError, ValueError, RecursionError) as exc: raise ValueError('Invalid expression') from exc
    steps=[]
    def bounded(value):
        if value.numerator.bit_length()>4096 or value.denominator.bit_length()>4096: raise ValueError('Result too large')
        return value
    def label(value): return str(value)
    def visit(node):
        if len(steps)>64: raise ValueError('Too many operations')
        if isinstance(node,ast.Constant) and type(node.value) in (int,float):
            literal=ast.get_source_segment(source,node)
            if not literal or not _NUMBER.fullmatch(literal) or len(literal)>80: raise ValueError('Invalid number')
            return bounded(Fraction(literal))
        if isinstance(node,ast.UnaryOp) and isinstance(node.op,(ast.UAdd,ast.USub)):
            value=visit(node.operand); return value if isinstance(node.op,ast.UAdd) else bounded(-value)
        if not isinstance(node,ast.BinOp): raise ValueError('Unsupported operation')
        a,b=visit(node.left),visit(node.right)
        symbol={ast.Add:'+',ast.Sub:'-',ast.Mult:'×',ast.Div:'÷',ast.Pow:'^'}.get(type(node.op))
        if symbol=='+': value=a+b
        elif symbol=='-': value=a-b
        elif symbol=='×': value=a*b
        elif symbol=='÷':
            if b==0: raise ValueError('Division by zero')
            value=a/b
        elif symbol=='^':
            if b.denominator!=1 or abs(b.numerator)>12 or (a==0 and b<0): raise ValueError('Exponent outside supported range')
            value=a**b.numerator
        else: raise ValueError('Unsupported operation')
        value=bounded(value)
        steps.append({'left':label(a),'operator':symbol,'right':label(b),'result':label(value)})
        return value
    value=visit(tree.body)
    return {'status':'resolved','result':label(value),'steps':steps,'exact':True,'method':'rational_arithmetic'}

def infer(text):
    """Accept only explicit Horn-rule statements with symbolic identifiers."""
    if not isinstance(text,str) or len(text)>4096: raise ValueError('Invalid logic text')
    sections={}
    labels={'facts':'facts','faktet':'facts','rules':'rules','rregullat':'rules','goal':'goal','qëllimi':'goal'}
    for line in re.split(r'[;\n]+',text.strip()):
        if not line.strip(): continue
        key,sep,value=line.partition(':'); key=labels.get(key.strip().casefold())
        if not sep or not key or key in sections: raise ValueError('Expected facts, rules, goal')
        sections[key]=value.strip()
    if set(sections)!={'facts','rules','goal'}: raise ValueError('Expected facts, rules, goal')
    def atom(value):
        value=value.strip()
        if not _ATOM.fullmatch(value): raise ValueError('Expected lowercase symbolic identifiers')
        return value
    facts=tuple(atom(x) for x in sections['facts'].split(',') if x.strip())
    rules=[]
    for raw in sections['rules'].split(','):
        if not raw.strip(): continue
        left,sep,right=raw.partition('->')
        if not sep: raise ValueError('Expected implication')
        rules.append(Rule(tuple(atom(x) for x in left.split('&')),atom(right)))
    goal=atom(sections['goal']); rules=tuple(rules)
    if len(facts)>64 or len(rules)>64: raise ValueError('Too many premises')
    result=ReasoningEngine(facts,rules).prove(goal)
    verified=verify_proof(result,facts,rules)
    if result.entailed and not verified: raise ValueError('Proof replay failed')
    return {'status':'resolved' if verified else 'abstained','goal':goal,'verified_derivation':verified,'proof':[asdict(step) for step in result.proof] if verified else [],'method':'formal_horn_inference','external_truth_verified':False}

def operate_reasoning(text,operation):
    if operation=='calculate': return calculate(text)
    if operation=='infer': return infer(text)
    raise ValueError('Unsupported operation')
