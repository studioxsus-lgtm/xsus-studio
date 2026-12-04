"""Bounded bilingual math word problems with exact rational calculations."""
import re
from fractions import Fraction

N=r'\d{1,9}(?:\.\d{1,4})?'
I=r'\d{1,9}'
U=r'[^\W\d_]{1,32}'

def pattern(source): return re.compile(source,re.I)

# Full-sentence templates deliberately abstain on any unsupported relationship.
RULES={
 'sq':[
  ('addition',pattern(rf'kam (?P<a>{I}) (?P<unit>{U}) dhe blej (?P<b>{I}) (?P=unit)\.\s*sa (?P=unit) kam gjithsej\??')),
  ('subtraction',pattern(rf'kam (?P<a>{I}) (?P<unit>{U}) dhe jap (?P<b>{I}) (?P=unit)\.\s*sa (?P=unit) (?:më mbeten|kam ende)\??')),
  ('price',pattern(rf'një produkt kushton (?P<a>{N}) (?P<unit>euro|lekë)\.\s*blej (?P<b>{I}) produkte\.\s*sa paguaj gjithsej\??')),
  ('discount',pattern(rf'një produkt kushton (?P<a>{N}) (?P<unit>euro|lekë)\.\s*ka (?P<b>{N})% ulje\.\s*sa kushton pas uljes\??')),
  ('division',pattern(rf'ndaj (?P<a>{I}) (?P<unit>{U}) në mënyrë të barabartë mes (?P<b>{I}) personave\.\s*sa (?P=unit) merr secili\??')),
  ('multiplication',pattern(rf'çdo kuti ka (?P<a>{I}) (?P<unit>{U})\.\s*kam (?P<b>{I}) kuti\.\s*sa (?P=unit) kam gjithsej\??')),
 ],
 'en':[
  ('addition',pattern(rf'i have (?P<a>{I}) (?P<unit>{U}) and buy (?P<b>{I}) (?P=unit)\.\s*how many (?P=unit) do i have in total\??')),
  ('subtraction',pattern(rf'i have (?P<a>{I}) (?P<unit>{U}) and give away (?P<b>{I}) (?P=unit)\.\s*how many (?P=unit) (?:do i have left|are left)\??')),
  ('price',pattern(rf'one item costs (?P<a>{N}) (?P<unit>euros?|dollars?)\.\s*i buy (?P<b>{I}) items\.\s*how much do i pay in total\??')),
  ('discount',pattern(rf'one item costs (?P<a>{N}) (?P<unit>euros?|dollars?)\.\s*it has a (?P<b>{N})% discount\.\s*what is the price after the discount\??')),
  ('division',pattern(rf'divide (?P<a>{I}) (?P<unit>{U}) equally among (?P<b>{I}) people\.\s*how many (?P=unit) does each person get\??')),
  ('multiplication',pattern(rf'each box contains (?P<a>{I}) (?P<unit>{U})\.\s*i have (?P<b>{I}) boxes\.\s*how many (?P=unit) do i have in total\??')),
 ]
}
EQUATION=pattern(rf'(?P<a>[+-]?{N})x\s*(?P<sign>[+-])\s*(?P<b>{N})\s*=\s*(?P<c>[+-]?{N})')

def solve_word_problem(text, language):
    if language not in RULES or not isinstance(text,str) or not text.strip() or len(text)>4096: raise ValueError('Invalid input')
    text=' '.join(text.split())
    eq=EQUATION.fullmatch(text)
    if eq:
        a,b,c=(Fraction(eq[k]) for k in ('a','b','c'))
        if eq['sign']=='-': b=-b
        if a==0: return {'status':'abstained','reason':'zero_coefficient'}
        value=(c-b)/a
        if a*value+b!=c: raise ValueError('Equation verification failed')
        return {'status':'resolved','kind':'linear_equation','result':str(value),'unit':'x','steps':[f'{c} - ({b}) = {c-b}',f'{c-b} / ({a}) = {value}',f'{a} × ({value}) + ({b}) = {c}'],'verified':True}
    for kind,rule in RULES[language]:
        match=rule.fullmatch(text)
        if not match: continue
        a,b=Fraction(match['a']),Fraction(match['b']);unit=match['unit']
        if kind=='addition':
            value=a+b;steps=[f'{a} + {b} = {value}']; verified=value-b==a
        elif kind=='subtraction':
            if b>a: return {'status':'abstained','reason':'inconsistent_quantity'}
            value=a-b;steps=[f'{a} - {b} = {value}'];verified=value+b==a
        elif kind in ('price','multiplication'):
            value=a*b;steps=[f'{a} × {b} = {value}'];verified=(value==0 if b==0 else value/b==a)
        elif kind=='division':
            if b==0: return {'status':'abstained','reason':'zero_divisor'}
            value=a/b
            if value.denominator!=1: return {'status':'abstained','reason':'indivisible_quantity'}
            steps=[f'{a} ÷ {b} = {value}'];verified=value*b==a
        else:
            if not 0<=b<=100: return {'status':'abstained','reason':'invalid_discount'}
            discount=a*b/100;value=a-discount
            steps=[f'{a} × {b} / 100 = {discount}',f'{a} - {discount} = {value}'];verified=value+discount==a and discount*100==a*b
        if not verified: raise ValueError('Verification failed')
        return {'status':'resolved','kind':kind,'result':str(value),'unit':unit,'steps':steps,'verified':True}
    return {'status':'abstained','reason':'unsupported_problem'}
