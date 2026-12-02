"""Experimental learned English concept representations and evidence graph.

No live routing, external model, world-truth assertion or persistence of inputs.
The learned representation is a smoothed multinomial concept posterior.
"""
from collections import Counter
from dataclasses import asdict, dataclass
from math import exp, log, sqrt
import re

from ..intent_v6 import classify_intent
from ..discourse_v6 import analyze_discourse_v6
from ..argument_signals_v6 import analyze_argument_signals_v6
from ..ambiguity_signals_v6 import analyze_ambiguity_signals_v6
from ..structure_v6 import analyze_structure
from .sentence_meaning_v1 import analyze_sentence_meaning
from .sentence_relations_v1 import compare_sentence_frames
from .professional_senses_v7 import analyze_professional_sense

_WORDS = re.compile(r"[a-z]+(?:'[a-z]+)?", re.I)
_STOP = frozenset('a an the to of in on for by is are was were be and or it this that with as'.split())
_MAX_TEXT = 10000


def terms(text):
    if not isinstance(text, str) or not text.strip() or len(text) > _MAX_TEXT:
        raise ValueError('expected nonempty text of at most 10000 characters')
    return tuple(word for word in _WORDS.findall(text.casefold()) if word not in _STOP)


@dataclass(frozen=True)
class ConceptModel:
    labels: tuple[str, ...]
    vocabulary: tuple[str, ...]
    counts: tuple[tuple[int, ...], ...]
    documents: tuple[int, ...]

    @classmethod
    def train(cls, rows):
        groups = {}
        documents = Counter()
        seen = set()
        for label, text in rows:
            if not isinstance(label, str) or not label or len(label) > 80:
                raise ValueError('invalid label')
            tokens = terms(text)
            if not tokens or tokens in seen:
                raise ValueError('empty or repeated training text')
            seen.add(tokens)
            groups.setdefault(label, Counter()).update(tokens)
            documents[label] += 1
        if len(groups) < 2:
            raise ValueError('at least two concepts required')
        labels = tuple(sorted(groups))
        vocabulary = tuple(sorted(set().union(*(set(c) for c in groups.values()))))
        return cls(labels, vocabulary, tuple(tuple(groups[label][word] for word in vocabulary)
                                              for label in labels), tuple(documents[label] for label in labels))

    def represent(self, text):
        tokens = terms(text)
        positions = {word: i for i, word in enumerate(self.vocabulary)}
        observed = Counter(positions[word] for word in tokens if word in positions)
        if not observed:
            return None
        scores = []
        for row, n in zip(self.counts, self.documents):
            denominator = sum(row) + len(self.vocabulary)
            scores.append(log(n / sum(self.documents)) + sum(
                frequency * log((row[index] + 1) / denominator) for index, frequency in observed.items()))
        peak = max(scores)
        weights = [exp(score - peak) for score in scores]
        return tuple(weight / sum(weights) for weight in weights)

    def classify(self, text, *, minimum=0.55):
        if not 0 < minimum <= 1:
            raise ValueError('invalid confidence threshold')
        vector = self.represent(text)
        if vector is None:
            return {'concept': None, 'confidence': None, 'status': 'unknown_vocabulary'}
        index = max(range(len(vector)), key=vector.__getitem__)
        score = vector[index]
        return {'concept': self.labels[index] if score >= minimum else None,
                'confidence': score, 'status': 'classified' if score >= minimum else 'uncertain'}

    def similarity(self, first, second):
        left, right = self.represent(first), self.represent(second)
        if left is None or right is None:
            return None
        return sum(a*b for a, b in zip(left, right)) / sqrt(sum(a*a for a in left)*sum(b*b for b in right))

    def retrieve(self, query, documents, *, limit=5):
        if type(limit) is not int or not 1 <= limit <= 100 or len(documents) > 1000:
            raise ValueError('invalid retrieval bounds')
        ranked = [(index, self.similarity(query, doc)) for index, doc in enumerate(documents)]
        return sorted((entry for entry in ranked if entry[1] is not None), key=lambda entry: (-entry[1], entry[0]))[:limit]

    def checkpoint(self):
        return {'format': 'xsus-en-semantic-concepts-v8.1', **asdict(self)}

    @classmethod
    def restore(cls, payload):
        if not isinstance(payload, dict) or set(payload) != {'format', 'labels', 'vocabulary', 'counts', 'documents'} or payload['format'] != 'xsus-en-semantic-concepts-v8.1':
            raise ValueError('invalid semantic checkpoint format')
        labels, vocab, counts, docs = (payload[key] for key in ('labels', 'vocabulary', 'counts', 'documents'))
        if not all(isinstance(value, (tuple, list)) for value in (labels, vocab, counts, docs)):
            raise ValueError('invalid checkpoint containers')
        if not 2 <= len(labels) <= 100 or not 1 <= len(vocab) <= 100000 or len(counts) != len(labels) or len(docs) != len(labels):
            raise ValueError('invalid checkpoint dimensions')
        for values in (labels, vocab):
            if any(not isinstance(value, str) or not value for value in values) or len(set(values)) != len(values):
                raise ValueError('invalid checkpoint identifiers')
        if any(type(n) is not int or n < 1 for n in docs) or any(not isinstance(row, (tuple, list)) or len(row) != len(vocab) or any(type(n) is not int or n < 0 for n in row) for row in counts):
            raise ValueError('invalid checkpoint counts')
        return cls(tuple(labels), tuple(vocab), tuple(tuple(row) for row in counts), tuple(docs))


def analyze(text, model, *, sense_targets=()):
    """Compose existing bounded linguistic engines without changing their contracts."""
    terms(text)
    if len(sense_targets) > 20:
        raise ValueError('too many sense targets')
    discourse = analyze_discourse_v6(text)
    intent = classify_intent(text)
    frame = analyze_sentence_meaning(text)
    classification = model.classify(text)
    edges = []
    structure = analyze_structure(text)
    for index, sentence in enumerate(structure.sentences):
        local = analyze_sentence_meaning(sentence)
        if local.status == 'resolved':
            edges.append({'subject': local.subject, 'relation': local.action,
                          'object': local.object, 'polarity': local.polarity,
                          'sentence_index': index, 'evidence': 'explicit_controlled_frame'})
    ambiguity = analyze_ambiguity_signals_v6(text)
    return {'contract': 'future-xsus-core.semantic.v8.1', 'language': 'en',
            'concept': classification, 'explicit_intent': asdict(intent),
            'roles': asdict(frame), 'relationships': edges,
            'discourse': asdict(discourse),
            'argument_signals': asdict(analyze_argument_signals_v6(text)),
            'ambiguity_signals': asdict(ambiguity),
            'word_senses': [asdict(analyze_professional_sense(text, target)) for target in sense_targets],
            'requires_clarification': intent.requires_clarification or classification['concept'] is None or bool(ambiguity.cues),
            'implicit_meaning_verified': False, 'world_truth_verified': False,
            'confidence_calibrated': False, 'production_authorized': False}


def compare(first, second, model):
    """Keep learned category similarity separate from explicit frame comparison."""
    relation = compare_sentence_frames(first, second)
    return {'contract': 'future-xsus-core.semantic-comparison.v8.1',
            'concept_similarity': model.similarity(first, second),
            'explicit_frame_relation': asdict(relation),
            'logical_contradiction_proven': False, 'semantic_equivalence_proven': False,
            'world_truth_verified': False, 'production_authorized': False}
