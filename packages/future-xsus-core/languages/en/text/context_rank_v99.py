"""Experimental temporally directed lexical tie-breaking, no live routing."""
from dataclasses import dataclass
from math import exp, isfinite
from random import Random
import re

from .context_rank_v9 import features
from .understanding.semantic_v8 import terms

_EARLY = re.compile(r'\b(?:original|initial|first|earliest)\b',re.I)
_LATE = re.compile(r'\b(?:current|latest|most recent)\b',re.I)


def direction(query):
    early, late = bool(_EARLY.search(query)), bool(_LATE.search(query))
    return int(late)-int(early)


@dataclass(frozen=True, slots=True)
class TemporalTieRanker:
    weight: float

    def __post_init__(self):
        if type(self.weight) not in (int,float) or not isfinite(self.weight):
            raise ValueError('invalid temporal tie weight')

    def rank(self,query,history):
        terms(query)
        if not isinstance(history,(tuple,list)) or len(history)>100:
            raise ValueError('invalid history bounds')
        sign=direction(query)
        return tuple(sorted(range(len(history)),key=lambda i:(features(query,history[i],i,len(history))[1],
                     self.weight*sign*(i+1)/len(history),i),reverse=True))

    @classmethod
    def train(cls,rows,*,epochs=60,seed=23):
        if type(epochs) is not int or not 1<=epochs<=1000:
            raise ValueError('invalid epochs')
        pairs=[]
        for query,history,relevant in rows:
            terms(query)
            if not history or len(history)>100 or not relevant or not set(relevant)<set(range(len(history))):
                raise ValueError('invalid training example')
            lexical=[features(query,text,i,len(history))[1] for i,text in enumerate(history)]
            sign=direction(query)
            for i in relevant:
                for j in range(len(history)):
                    if j not in relevant and lexical[i]==lexical[j] and sign:
                        pairs.append(sign*(i-j)/len(history))
        if not pairs:
            raise ValueError('no directional lexical ties in training data')
        rng=Random(seed)
        weight=0.0
        for _ in range(epochs):
            rng.shuffle(pairs)
            for delta in pairs:
                gradient=1/(1+exp(max(-60,min(60,weight*delta))))
                weight+=.05*(gradient*delta-.002*weight)
        return cls(weight)

    def checkpoint(self):
        return {'format':'xsus-en-temporal-tie-ranker-v9.9','weight':self.weight}

    @classmethod
    def restore(cls,payload):
        if not isinstance(payload,dict) or set(payload)!={'format','weight'} or payload['format']!='xsus-en-temporal-tie-ranker-v9.9':
            raise ValueError('invalid temporal tie checkpoint')
        return cls(payload['weight'])
