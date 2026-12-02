"""Experimental supervised token association fallback for zero-overlap queries."""
from collections import Counter
from dataclasses import dataclass

from .understanding.semantic_v8 import terms
from .context_evidence_v911 import select_context


@dataclass(frozen=True, slots=True)
class AssociationModel:
    links: tuple[tuple[str,str], ...]

    def __post_init__(self):
        if not isinstance(self.links,tuple) or len(self.links)>256 or any(not isinstance(pair,tuple) or len(pair)!=2 or
            any(not isinstance(word,str) or terms(word)!=(word,) for word in pair) or pair[0]>=pair[1] for pair in self.links):
            raise ValueError('invalid association links')
        if len(set(self.links))!=len(self.links):
            raise ValueError('duplicate association links')

    @classmethod
    def train(cls,rows):
        positive,negative=Counter(),Counter()
        seen=set()
        for left,right,label in rows:
            if type(label) is not bool:
                raise ValueError('invalid association label')
            a,b=set(terms(left)),set(terms(right))
            key=tuple(sorted((tuple(sorted(a)),tuple(sorted(b)))))
            if key in seen or not a&b or len(a-b)!=1 or len(b-a)!=1:
                raise ValueError('expected distinct anchored substitution examples')
            seen.add(key)
            pair=tuple(sorted((next(iter(a-b)),next(iter(b-a)))))
            (positive if label else negative)[pair]+=1
        return cls(tuple(sorted(pair for pair,count in positive.items() if count>=2 and not negative[pair])))

    def support(self,query,text):
        q,d=set(terms(query)),set(terms(text))
        # Count distinct learned query terms matched to distinct document terms.
        # The small learned inventory bounds the bipartite matching problem.
        neighbors={}
        for a,b in self.links:
            if a in q and b in d:
                neighbors.setdefault(a,set()).add(b)
            if b in q and a in d:
                neighbors.setdefault(b,set()).add(a)
        matched={}
        def augment(word,visited):
            for other in sorted(neighbors[word]):
                if other in visited:
                    continue
                visited.add(other)
                if other not in matched or augment(matched[other],visited):
                    matched[other]=word
                    return True
            return False
        for word in sorted(neighbors):
            augment(word,set())
        return len(matched)

    def checkpoint(self):
        return {'format':'xsus-en-context-association-v9.12','links':[list(pair) for pair in self.links]}

    @classmethod
    def restore(cls,payload):
        if not isinstance(payload,dict) or set(payload)!={'format','links'} or payload['format']!='xsus-en-context-association-v9.12' or not isinstance(payload['links'],list) or any(not isinstance(pair,list) for pair in payload['links']):
            raise ValueError('invalid association checkpoint')
        return cls(tuple(tuple(pair) for pair in payload['links']))


def select_associated_context(query,history,ranker,model):
    if not isinstance(model,AssociationModel):
        raise ValueError('typed association model required')
    baseline=select_context(query,history,ranker)
    if baseline['status']!='no_lexical_evidence':
        return baseline
    scores=[model.support(query,text) for text in history]
    peak=max(scores,default=0)
    winners=[i for i,score in enumerate(scores) if score==peak]
    if peak<2 or len(winners)!=1:
        return baseline
    return {**baseline,'candidate_index':winners[0],'status':'unverified_association_candidate',
            'requires_clarification':True,'association_support':peak}
