"""Bounded temporal evidence over explicit dated V9.2 assertions."""
from dataclasses import dataclass
from datetime import date
import re

from .context_state_v92 import extract_state

_ISO = re.compile(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', re.ASCII)


def parse_date(value):
    if not isinstance(value, str) or not _ISO.fullmatch(value):
        raise ValueError('expected ISO calendar date YYYY-MM-DD')
    return date.fromisoformat(value)


@dataclass(frozen=True, slots=True)
class TemporalEvidence:
    kind: str
    identifier: str
    asserted_date: str
    revisions: tuple[int, ...]
    superseded_revisions: tuple[int, ...]
    relative_to_reference: str
    conflicting_assertions: bool


def temporal_state(history, *, as_of, first_revision=1, truncated=False):
    """Classify dates relative to an explicit reference date, not wall-clock time."""
    reference = parse_date(as_of)
    if type(truncated) is not bool:
        raise ValueError('invalid truncation flag')
    entries, unmatched = extract_state(history, first_revision=first_revision)
    evidence = []
    invalid = []
    conflicts = []
    for entry in entries:
        if entry.kind != 'fact':
            continue
        kind, separator, identifier = entry.identifier.partition('.')
        if not separator or not identifier or kind not in ('deadline', 'event'):
            continue
        conflicting = entry.status == 'conflicting_assertions'
        if conflicting:
            conflicts.append(entry.identifier)
        for assertion in entry.assertions:
            try:
                value = parse_date(assertion.value)
            except ValueError:
                invalid.extend(assertion.revisions)
                continue
            relative = 'before' if value < reference else 'after' if value > reference else 'on'
            evidence.append(TemporalEvidence(kind, identifier, value.isoformat(), assertion.revisions,
                                             entry.superseded_revisions, relative, conflicting))
    evidence.sort(key=lambda item: (item.asserted_date, item.kind, item.identifier, item.revisions))
    return {'as_of': reference.isoformat(), 'chronology': tuple(evidence),
            'conflicting_identifiers': tuple(sorted(conflicts)), 'invalid_date_revisions': tuple(sorted(invalid)),
            'unmatched_update_revisions': unmatched, 'history_truncated': truncated,
            'requires_clarification': truncated or bool(conflicts or invalid or unmatched),
            'event_occurrence_verified': False, 'deadline_completion_verified': False,
            'relative_language_resolved': False, 'confidence_calibrated': False}
