"""Bounded explicit English state extraction, using historical user assertions.

No inference of identities or truth. A declaration is evidence, not authority.
Only whole-message declarations in the documented format are recognized.
"""
from dataclasses import dataclass
import re

_DECLARATION = re.compile(r'(?:(update)\s+)?(entity|goal|constraint|fact|issue)\s+([a-z0-9][a-z0-9._-]{0,63}):\s*([^\r\n]+)', re.I | re.ASCII)


@dataclass(frozen=True, slots=True)
class Assertion:
    value: str
    revisions: tuple[int, ...]


@dataclass(frozen=True, slots=True)
class StateEntry:
    kind: str
    identifier: str
    assertions: tuple[Assertion, ...]
    superseded_revisions: tuple[int, ...]
    status: str


def extract_state(history, *, first_revision=1):
    if not isinstance(history, (tuple, list)) or len(history) > 100 or type(first_revision) is not int or first_revision < 1:
        raise ValueError('invalid history bounds')
    entries = {}
    unknown_updates = []
    for offset, text in enumerate(history):
        if not isinstance(text, str) or not text.strip() or len(text) > 10000:
            raise ValueError('invalid historical message')
        match = _DECLARATION.fullmatch(text.strip())
        if not match:
            continue
        update, kind, identifier, value = match.groups()
        value = value.strip()
        if not value:
            continue
        key = (kind.lower(), identifier.lower())
        revision = first_revision + offset
        if update and key not in entries:
            unknown_updates.append(revision)
            continue
        variants, superseded = entries.setdefault(key, ({}, []))
        if update:
            superseded.extend(r for revisions in variants.values() for r in revisions)
            variants.clear()
        variants.setdefault(value, []).append(revision)
    result = tuple(StateEntry(kind, identifier,
                              tuple(Assertion(value, tuple(revisions)) for value, revisions in variants.items()),
                              tuple(sorted(superseded)), 'conflicting_assertions' if len(variants) > 1 else 'asserted')
                   for (kind, identifier), (variants, superseded) in sorted(entries.items()))
    return result, tuple(unknown_updates)


def compress_state(entries, *, char_budget=10000, limit=20):
    """Select whole entries; never slice a value or silently discard conflict."""
    if type(char_budget) is not int or not 1 <= char_budget <= 10000 or type(limit) is not int or not 1 <= limit <= 100:
        raise ValueError('invalid compression limits')
    ranked = sorted(entries, key=lambda e: (e.kind != 'constraint', e.status != 'conflicting_assertions',
                                            -max(r for a in e.assertions for r in a.revisions), e.kind, e.identifier))
    selected, omissions = [], []
    for entry in ranked:
        size = len(entry.kind) + len(entry.identifier) + sum(len(a.value) for a in entry.assertions)
        if len(selected) >= limit or size > char_budget:
            omissions.append(entry)
            continue
        selected.append(entry)
        char_budget -= size
    return tuple(selected), tuple(omissions)
