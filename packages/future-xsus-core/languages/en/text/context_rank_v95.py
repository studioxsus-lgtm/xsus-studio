"""Experimental lexical-first ranker with trained tie-breaking; no live routing."""
from dataclasses import dataclass

from .context_rank_v9 import ContextRanker, features
from .understanding.semantic_v8 import terms


@dataclass(frozen=True, slots=True)
class LexicalFirstRanker:
    learned: ContextRanker

    def rank(self, query, history):
        """Return ordered indices; learned weights cannot reverse strict lexical order."""
        terms(query)
        scores = dict(self.learned.rank(query, history))
        return tuple(sorted(scores, key=lambda i: (features(query, history[i], i, len(history))[1],
                                                    scores[i], i), reverse=True))

    @classmethod
    def train(cls, rows):
        return cls(ContextRanker.train(rows))

    def checkpoint(self):
        return {'format': 'xsus-en-lexical-first-ranker-v9.5', 'learned': self.learned.checkpoint()}

    @classmethod
    def restore(cls, payload):
        if not isinstance(payload, dict) or set(payload) != {'format', 'learned'} or payload['format'] != 'xsus-en-lexical-first-ranker-v9.5':
            raise ValueError('invalid lexical-first checkpoint')
        return cls(ContextRanker.restore(payload['learned']))
