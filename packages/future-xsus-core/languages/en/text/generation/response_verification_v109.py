"""Bounded, opt-in literal response contracts; never factual or safety certification."""
from dataclasses import dataclass
import json
import math
import re
import unicodedata

_NUMBER=re.compile(r'(?<!\w)[+-]?\d+(?:[.,]\d+)*(?!\w)')


def unique_object(pairs):
    result={}
    for key,value in pairs:
        if key in result: raise ValueError('duplicate JSON key')
        result[key]=value
    return result


def reject_constant(value):
    raise ValueError(f'non-JSON constant: {value}')


def strict_json(text):
    if not isinstance(text,str) or not text.strip() or len(text)>10000:
        raise ValueError('invalid JSON text bounds')
    try:
        result=json.loads(text,object_pairs_hook=unique_object,parse_constant=reject_constant)
    except RecursionError as exc:
        raise ValueError('excessive JSON nesting') from exc
    def validate(value,depth):
        if depth>20: raise ValueError('excessive JSON nesting')
        if isinstance(value,dict):
            for item in value.values(): validate(item,depth+1)
        elif isinstance(value,list):
            for item in value: validate(item,depth+1)
        elif type(value) is float and not math.isfinite(value):
            raise ValueError('non-finite JSON number')
    validate(result,0)
    return result


def exact_json(left,right):
    if type(left) is not type(right): return False
    if isinstance(left,dict): return left.keys()==right.keys() and all(exact_json(left[k],right[k]) for k in left)
    if isinstance(left,list): return len(left)==len(right) and all(exact_json(a,b) for a,b in zip(left,right))
    return left==right


def normalized(text):
    return ' '.join(unicodedata.normalize('NFKC',text).casefold().split())


def contains(text,phrase):
    phrase=normalized(phrase)
    return re.search(r'(?<!\w)'+re.escape(phrase)+r'(?!\w)',text) is not None


@dataclass(frozen=True,slots=True)
class ResponseContract:
    required_phrases: tuple[str,...]=()
    forbidden_phrases: tuple[str,...]=()
    allowed_numbers: tuple[str,...]|None=None
    expected_json: str|None=None
    max_chars: int=4000

    def __post_init__(self):
        if type(self.max_chars) is not int or not 1<=self.max_chars<=10000:
            raise ValueError('invalid response limit')
        for phrases in (self.required_phrases,self.forbidden_phrases):
            if not isinstance(phrases,tuple) or len(phrases)>50 or any(not isinstance(p,str) or not p.strip() or len(p)>256 for p in phrases):
                raise ValueError('invalid literal phrase constraints')
        if {normalized(x) for x in self.required_phrases}&{normalized(x) for x in self.forbidden_phrases}:
            raise ValueError('conflicting literal requirements')
        if self.allowed_numbers is not None and (not isinstance(self.allowed_numbers,tuple) or len(self.allowed_numbers)>100 or any(not isinstance(v,str) or len(v)>64 or not _NUMBER.fullmatch(v) for v in self.allowed_numbers)):
            raise ValueError('invalid permitted numeric literals')
        if self.expected_json is not None:
            if not isinstance(strict_json(self.expected_json),dict):
                raise ValueError('expected JSON must be an object')


def verify_response(output,contract):
    if not isinstance(contract,ResponseContract): raise ValueError('typed response contract required')
    failures=[]
    if not isinstance(output,str) or not output.strip() or len(output)>contract.max_chars:
        failures.append('invalid_output_bounds')
    else:
        text=normalized(output)
        for i,phrase in enumerate(contract.required_phrases):
            if not contains(text,phrase): failures.append(f'missing_required_phrase:{i}')
        for i,phrase in enumerate(contract.forbidden_phrases):
            if contains(text,phrase): failures.append(f'forbidden_phrase:{i}')
        if contract.allowed_numbers is not None and set(_NUMBER.findall(text))-set(contract.allowed_numbers):
            failures.append('unexpected_numeric_literal')
        if contract.expected_json is not None:
            try:
                if not exact_json(strict_json(output),strict_json(contract.expected_json)):
                    failures.append('json_contract_mismatch')
            except ValueError:
                failures.append('invalid_json')
    if not (contract.required_phrases or contract.forbidden_phrases or contract.allowed_numbers is not None or contract.expected_json is not None):
        failures.append('no_checkable_contract')
    return {'status':'rejected' if failures else 'literal_contract_satisfied','failures':tuple(failures),
            'requires_review':True,'factual_truth_verified':False,'semantic_equivalence_verified':False,
            'safety_certified':False,'production_authorized':False}
