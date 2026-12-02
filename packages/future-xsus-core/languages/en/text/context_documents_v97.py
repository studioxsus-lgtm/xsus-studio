"""Bounded cross-document evidence for explicit English declarations."""
from collections import defaultdict
from dataclasses import dataclass

from core.contracts.common import require_identifier
from .context_state_v92 import extract_state


@dataclass(frozen=True, slots=True)
class DocumentSnapshot:
    owner_id: str
    project_id: str
    document_id: str
    revision: int
    text: str


@dataclass(frozen=True, slots=True)
class SourceLocation:
    document_id: str
    document_revision: int
    paragraph: int
    line: int


def _lines(text):
    if not isinstance(text, str) or not text.strip() or len(text) > 20000:
        raise ValueError('invalid document text')
    items, locations = [], []
    paragraph = 0
    active = False
    for line, content in enumerate(text.splitlines(), 1):
        if not content.strip():
            active = False
            continue
        if not active:
            paragraph += 1
            active = True
        items.append(content)
        locations.append((paragraph, line))
    if len(items) > 100:
        raise ValueError('document exceeds retained line limit')
    return items, locations


def map_documents(snapshots):
    """Map literal assertion equivalence/conflicts; not semantic truth verification."""
    if not isinstance(snapshots, (tuple, list)) or not 1 <= len(snapshots) <= 20:
        raise ValueError('expected 1 to 20 document snapshots')
    if any(not isinstance(doc, DocumentSnapshot) for doc in snapshots):
        raise ValueError('invalid document snapshot')
    for doc in snapshots:
        for value, name in ((doc.owner_id,'owner_id'), (doc.project_id,'project_id'), (doc.document_id,'document_id')):
            require_identifier(value, name)
        if type(doc.revision) is not int or doc.revision < 1:
            raise ValueError('invalid document revision')
    if len({(doc.owner_id, doc.project_id) for doc in snapshots}) != 1:
        raise ValueError('mixed document scopes')
    if len({doc.document_id for doc in snapshots}) != len(snapshots):
        raise ValueError('duplicate document identifier')
    mapped = defaultdict(lambda: defaultdict(list))
    superseded = defaultdict(list)
    unresolved = []
    total = 0
    for doc in snapshots:
        lines, locations = _lines(doc.text)
        total += len(doc.text)
        if total > 100000:
            raise ValueError('aggregate document text exceeds limit')
        entries, unknown = extract_state(lines)
        def source(index):
            paragraph, line = locations[index-1]
            return SourceLocation(doc.document_id, doc.revision, paragraph, line)
        unresolved.extend(source(index) for index in unknown)
        for entry in entries:
            superseded[entry.kind, entry.identifier].extend(source(index) for index in entry.superseded_revisions)
            for assertion in entry.assertions:
                mapped[entry.kind, entry.identifier][assertion.value].extend(source(index) for index in assertion.revisions)
    records = []
    for (kind, identifier), variants in sorted(mapped.items()):
        locations = [location for sources in variants.values() for location in sources]
        docs = {location.document_id for location in locations}
        records.append({'kind':kind, 'identifier':identifier,
                        'status':'conflicting_assertions' if len(variants)>1 else 'shared_assertion' if len(docs)>1 else 'single_document_assertion',
                        'superseded_sources':tuple(sorted(superseded[kind,identifier],key=lambda s:(s.document_id,s.line))),
                        'variants':tuple({'value':value,'sources':tuple(sorted(sources,key=lambda s:(s.document_id,s.line)))}
                                         for value,sources in sorted(variants.items()))})
    return {'records':tuple(records), 'unmatched_update_sources':tuple(unresolved),
            'requires_clarification':bool(unresolved) or any(r['status']=='conflicting_assertions' for r in records),
            'world_truth_verified':False, 'semantic_equivalence_verified':False}
