"""Offline pairwise learned context ranking for English; not active in production."""
from dataclasses import dataclass
from math import exp, fsum, isfinite
from random import Random
import re

from .understanding.semantic_v8 import terms

_REFERENCE = re.compile(r'\b(?:previous|earlier|original|that|it|again)\b', re.I)
_CONSTRAINT = re.compile(r'^\s*(?:constraint|requirement|restriction)\s*:', re.I)
FEATURES = ('query_coverage', 'jaccard', 'recency', 'explicit_constraint', 'reference_recency')


def features(query, text, index, length):
    q, d = set(terms(query)), set(terms(text))
    overlap = len(q & d)
    recency = (index + 1) / length
    return (overlap / max(1, len(q)), overlap / max(1, len(q | d)), recency,
            float(bool(_CONSTRAINT.match(text))), recency * bool(_REFERENCE.search(query)))


@dataclass(frozen=True, slots=True)
class ContextRanker:
    weights: tuple[float, ...]

    def __post_init__(self):
        if len(self.weights) != len(FEATURES) or any(type(w) not in (float, int) or not isfinite(w) for w in self.weights):
            raise ValueError('invalid ranker weights')

    def rank(self, query, history):
        terms(query)
        if not isinstance(history, (tuple, list)) or len(history) > 100:
            raise ValueError('history must contain up to 100 user messages')
        return tuple(sorted(((i, fsum(w*x for w, x in zip(self.weights, features(query, text, i, len(history)))))
                            for i, text in enumerate(history)), key=lambda row: (-row[1], -row[0])))

    @classmethod
    def train(cls, rows, *, epochs=60, seed=23):
        if type(epochs) is not int or not 1 <= epochs <= 1000:
            raise ValueError('invalid epochs')
        pairs = []
        for query, history, relevant in rows:
            if not history or len(history) > 100 or not relevant or not set(relevant) < set(range(len(history))):
                raise ValueError('training example must have positive and negative indices')
            vector = [features(query, text, i, len(history)) for i, text in enumerate(history)]
            for i in relevant:
                for j in range(len(history)):
                    if j not in relevant:
                        pairs.append(tuple(a-b for a, b in zip(vector[i], vector[j])))
        if not pairs:
            raise ValueError('empty training data')
        weights = [0.0] * len(FEATURES)
        rng = Random(seed)
        for _ in range(epochs):
            rng.shuffle(pairs)
            for delta in pairs:
                # Built-in sum changed its floating-point algorithm in Python
                # 3.12. Explicit accurate summation preserves checkpoint bytes
                # across the supported Python versions.
                margin = fsum(w*x for w, x in zip(weights, delta))
                gradient = 1 / (1 + exp(max(-60, min(60, margin))))
                weights = [w + 0.05*(gradient*x - 0.002*w) for w, x in zip(weights, delta)]
        return cls(tuple(weights))

    def checkpoint(self):
        return {'format': 'xsus-en-context-ranker-v9.1', 'features': list(FEATURES), 'weights': list(self.weights)}

    @classmethod
    def restore(cls, payload):
        if not isinstance(payload, dict) or set(payload) != {'format', 'features', 'weights'} or payload['format'] != 'xsus-en-context-ranker-v9.1' or payload['features'] != list(FEATURES) or not isinstance(payload['weights'], list):
            raise ValueError('invalid ranker checkpoint')
        return cls(tuple(payload['weights']))


def is_explicit_constraint(text):
    return bool(_CONSTRAINT.match(text))
