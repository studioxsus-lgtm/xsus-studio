"""Bounded audit for original authored English instruction corpus fixtures."""
from collections import Counter
import json
import re

from .corpus import parse_example
from ...training.experiment_v7 import normalized

CATEGORIES=frozenset({'grammar','writing','concept','summary','structured','reasoning'})
_EMAIL=re.compile(r'\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b',re.I)
_PHONE=re.compile(r'(?<!\w)\+\d[\d ()-]{7,}\d(?!\w)')


def load_authored(path):
    rows=[json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]
    if not rows: raise ValueError('empty corpus')
    ids=set(); prompts=set(); targets=set(); examples=[]
    for row in rows:
        identifier,category=row.get('id'),row.get('category')
        if not isinstance(identifier,str) or not re.fullmatch(r'[a-z0-9-]{1,64}',identifier) or identifier in ids or category not in CATEGORIES:
            raise ValueError('invalid corpus metadata')
        example=parse_example(row); prompt,response=example.conversation.text,example.response
        if example.conversation.history or len(prompt)>1000 or len(response)>1000 or any(_EMAIL.search(t) or _PHONE.search(t) for t in (prompt,response)):
            raise ValueError('corpus bounds or restricted identifier pattern')
        p,r=normalized(prompt),normalized(response)
        if p in prompts or r in targets: raise ValueError('duplicate prompt or response')
        ids.add(identifier); prompts.add(p); targets.add(r); examples.append(example)
    return tuple(examples),rows


def audit_splits(*splits):
    ids=set(); prompts=set(); targets=set(); result=[]
    for examples,rows in splits:
        current_ids={row['id'] for row in rows}
        current_prompts={normalized(row.conversation.text) for row in examples}
        current_targets={normalized(row.response) for row in examples}
        if ids&current_ids or prompts&current_prompts or targets&current_targets:
            raise ValueError('cross-split duplicate')
        ids|=current_ids; prompts|=current_prompts; targets|=current_targets
        result.append({'rows':len(examples),'categories':dict(sorted(Counter(row['category'] for row in rows).items()))})
    return result


def near_duplicate_pairs(examples,threshold=.9):
    """Diagnostic for high token-set overlap, not semantic duplicate proof."""
    if not 0<threshold<=1: raise ValueError('invalid threshold')
    def words(text): return set(re.findall(r'\w+',normalized(text)))
    sets=[words(row.conversation.text) for row in examples]
    pairs=[]
    for i,left in enumerate(sets):
        for j,right in enumerate(sets[i+1:],i+1):
            score=len(left&right)/max(1,len(left|right))
            if score>=threshold: pairs.append((i,j,score))
    return pairs
