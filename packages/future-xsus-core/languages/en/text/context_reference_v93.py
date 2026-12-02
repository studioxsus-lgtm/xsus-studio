"""Conservative reference candidates over V9.2 explicit entity declarations."""
from dataclasses import dataclass
import re

from .context_state_v92 import extract_state

_EXPLICIT = re.compile(r'\bentity\[([a-z0-9][a-z0-9._-]{0,63})\]', re.I | re.ASCII)
_CUE = re.compile(r'\b(?:it|this|that|them|they|these|those|previous|earlier)\b', re.I | re.ASCII)


@dataclass(frozen=True, slots=True)
class ReferenceCandidate:
    identifier: str
    revisions: tuple[int, ...]
    conflicting_assertions: bool


def resolve_reference(query, history, *, first_revision=1, truncated=False):
    """Return candidates, never a verified identity or inferred user authority."""
    if not isinstance(query, str) or not query.strip() or len(query) > 10000 or type(truncated) is not bool:
        raise ValueError('invalid reference query')
    entries, unmatched = extract_state(history, first_revision=first_revision)
    entities = {entry.identifier: entry for entry in entries if entry.kind == 'entity'}
    explicit = {match.group(1).lower() for match in _EXPLICIT.finditer(query)}
    # A malformed explicit reference must not fall through to a guess.
    malformed = len(re.findall(r'\bentity\[', query, re.I)) != len(list(_EXPLICIT.finditer(query)))
    cues = tuple(sorted({match.group().lower() for match in _CUE.finditer(query)}))
    if malformed or explicit - entities.keys():
        status, selected = 'unknown_explicit_reference', set()
    elif explicit:
        status, selected = ('explicit_candidate' if len(explicit) == 1 else 'multiple_explicit_references'), explicit
    elif cues:
        selected = set(entities)
        status = ('incomplete_history' if truncated or unmatched else
                  'single_unverified_candidate' if len(selected) == 1 else
                  'ambiguous_reference' if selected else 'unresolved_reference')
    else:
        status, selected = 'no_supported_reference', set()
    candidates = tuple(ReferenceCandidate(identifier,
                        tuple(sorted(revision for assertion in entities[identifier].assertions for revision in assertion.revisions)),
                        entities[identifier].status == 'conflicting_assertions') for identifier in sorted(selected))
    clarify = (status != 'no_supported_reference' and (status != 'explicit_candidate' or truncated or bool(unmatched)
               or any(candidate.conflicting_assertions for candidate in candidates)))
    return {'status': status, 'candidates': candidates, 'reference_cues': cues,
            'requires_clarification': clarify, 'history_truncated': truncated,
            'identity_verified': False, 'confidence_calibrated': False}
