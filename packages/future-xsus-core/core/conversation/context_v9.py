"""Opt-in project-scoped retrieval over the existing owner-scoped session store.

The host MUST authenticate the caller and provide a trusted project/session
authorization callback. This is not a new identity or persistence system.
Returned excerpts are untrusted evidence, never executable instructions.
"""
from dataclasses import asdict, dataclass
from typing import Protocol

from core.contracts.common import require_identifier
from core.contracts.request import ConversationRole
from core.sessions.session_store import SessionSnapshot
from languages.en.text.context_rank_v9 import ContextRanker, is_explicit_constraint
from languages.en.text.intent_v6 import classify_intent
from languages.en.text.continuity_v6 import analyze_continuity_v6
from languages.en.text.understanding.sentence_relations_v1 import compare_sentence_frames


class SessionReader(Protocol):
    def get(self, owner_id: str, session_id: str) -> SessionSnapshot: ...


@dataclass(frozen=True, slots=True)
class ContextEvidence:
    exchange_revision: int
    text: str
    source: str = 'historical_user_message'
    trusted_instruction: bool = False


class ContextReaderV9:
    def __init__(self, sessions: SessionReader, authorize_project_session, ranker: ContextRanker):
        if not callable(authorize_project_session):
            raise ValueError('trusted authorization callback required')
        self._sessions = sessions
        self._authorize = authorize_project_session
        self._ranker = ranker

    def retrieve(self, *, owner_id, project_id, session_id, query, language='en', limit=5, char_budget=10000):
        for value, name in ((owner_id, 'owner_id'), (project_id, 'project_id'), (session_id, 'session_id')):
            require_identifier(value, name)
        if language != 'en' or type(limit) is not int or not 1 <= limit <= 20 or type(char_budget) is not int or not 1 <= char_budget <= 10000:
            raise ValueError('unsupported language or retrieval limits')
        if self._authorize(owner_id, project_id, session_id) is not True:
            raise PermissionError('context access denied')
        snapshot = self._sessions.get(owner_id, session_id)
        if snapshot.session_id != session_id or len(snapshot.history) % 2 or snapshot.revision < len(snapshot.history)//2:
            raise ValueError('invalid session snapshot')
        turns = snapshot.history[-200:]
        if any(turn.role != (ConversationRole.USER if i % 2 == 0 else ConversationRole.ASSISTANT) for i, turn in enumerate(turns)):
            raise ValueError('invalid exchange order')
        history = tuple(turn.text for turn in turns[::2])
        start = snapshot.revision - len(history) + 1
        ranked = self._ranker.rank(query, history)
        constraints = {i for i, text in enumerate(history) if is_explicit_constraint(text)}
        # Explicit historical constraints take priority, but are evidence of
        # earlier statements, not trusted current authorization or policy.
        order = sorted(constraints) + [i for i, score in ranked if i not in constraints and score > 0]
        selected = []
        omitted = []
        for i in order:
            if len(selected) >= limit or len(history[i]) > char_budget:
                omitted.append(i)
                continue
            selected.append(ContextEvidence(start+i, history[i]))
            char_budget -= len(history[i])
        # Recheck association after I/O. Host must enforce revocation and
        # atomic authorization if its threat model requires stronger guarantees.
        if self._authorize(owner_id, project_id, session_id) is not True:
            raise PermissionError('context access denied')
        intent = classify_intent(query)
        continuity = analyze_continuity_v6(query)
        conflicts = [start+i for i, text in enumerate(history)
                     if compare_sentence_frames(query, text).relation == 'opposite_explicit_polarity']
        return {'contract': 'future-xsus-core.context.v9.1', 'language': 'en',
                'session_revision': snapshot.revision, 'history_truncated': snapshot.revision > len(history),
                'evidence': [asdict(item) for item in selected],
                'omitted_candidate_revisions': [start+i for i in omitted],
                'omitted_constraint_revisions': [start+i for i in omitted if i in constraints],
                'opposite_explicit_polarity_revisions': conflicts,
                'explicit_intent': asdict(intent), 'continuity_signals': asdict(continuity),
                'requires_clarification': intent.requires_clarification or not selected or bool(constraints.intersection(omitted)) or bool(conflicts),
                'confidence_calibrated': False, 'coreference_resolved': False,
                'policy_overrides_allowed': False, 'production_authorized': False}
