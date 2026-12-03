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
from languages.en.text.context_state_v92 import extract_state, compress_state
from languages.en.text.context_reference_v93 import resolve_reference
from languages.en.text.context_intent_v94 import track_intents
from languages.en.text.context_temporal_v96 import temporal_state
from languages.en.text.context_confidence_v98 import annotate_reference, PresentationProfile
from languages.en.text.context_evidence_v911 import select_context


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

    def _history(self, owner_id, project_id, session_id, language):
        for value, name in ((owner_id, 'owner_id'), (project_id, 'project_id'), (session_id, 'session_id')):
            require_identifier(value, name)
        if language != 'en':
            raise ValueError('unsupported language')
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
        return snapshot, history, start

    def retrieve(self, *, owner_id, project_id, session_id, query, language='en', limit=5, char_budget=10000):
        if type(limit) is not int or not 1 <= limit <= 20 or type(char_budget) is not int or not 1 <= char_budget <= 10000:
            raise ValueError('invalid retrieval limits')
        snapshot, history, start = self._history(owner_id, project_id, session_id, language)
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
        intent = classify_intent(query)
        continuity = analyze_continuity_v6(query)
        conflicts = [start+i for i, text in enumerate(history)
                     if compare_sentence_frames(query, text).relation == 'opposite_explicit_polarity']
        # Recheck after analysis and before returning. Host must enforce
        # atomic authorization if its threat model requires stronger guarantees.
        if self._authorize(owner_id, project_id, session_id) is not True:
            raise PermissionError('context access denied')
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

    def project_state(self, *, owner_id, project_id, session_id, language='en', limit=20, char_budget=10000):
        """Return explicitly asserted project state as bounded, untrusted evidence."""
        snapshot, history, start = self._history(owner_id, project_id, session_id, language)
        entries, unknown_updates = extract_state(history, first_revision=start)
        selected, omitted = compress_state(entries, limit=limit, char_budget=char_budget)
        if self._authorize(owner_id, project_id, session_id) is not True:
            raise PermissionError('context access denied')
        truncated = snapshot.revision > len(history)
        return {'contract': 'future-xsus-core.project-state.v9.2', 'language': 'en',
                'session_revision': snapshot.revision, 'history_truncated': truncated,
                'entries': [asdict(entry) for entry in selected], 'omitted_entry_count': len(omitted),
                'omitted_constraint_count': sum(entry.kind == 'constraint' for entry in omitted),
                'unmatched_update_revisions': unknown_updates,
                'requires_clarification': truncated or bool(omitted) or bool(unknown_updates) or any(entry.status == 'conflicting_assertions' for entry in entries),
                'values_verified_as_facts': False, 'trusted_instruction': False,
                'policy_overrides_allowed': False, 'production_authorized': False}

    def reference_candidates(self, *, owner_id, project_id, session_id, query, language='en'):
        """Return scoped reference hints; an ambiguous pronoun cannot select an entity."""
        snapshot, history, start = self._history(owner_id, project_id, session_id, language)
        result = resolve_reference(query, history, first_revision=start,
                                   truncated=snapshot.revision > len(history))
        if self._authorize(owner_id, project_id, session_id) is not True:
            raise PermissionError('context access denied')
        return {**result, 'candidates': [asdict(candidate) for candidate in result['candidates']],
                'contract': 'future-xsus-core.context-reference.v9.3', 'language': 'en',
                'session_revision': snapshot.revision, 'trusted_instruction': False,
                'policy_overrides_allowed': False, 'production_authorized': False}

    def intent_timeline(self, *, owner_id, project_id, session_id, language='en'):
        """Read historical intent signals without taking action on requests."""
        snapshot, history, start = self._history(owner_id, project_id, session_id, language)
        result = track_intents(history, first_revision=start, truncated=snapshot.revision > len(history))
        if self._authorize(owner_id, project_id, session_id) is not True:
            raise PermissionError('context access denied')
        return {**result, 'events': [asdict(event) for event in result['events']],
                'contract': 'future-xsus-core.intent-timeline.v9.4', 'language': 'en',
                'session_revision': snapshot.revision, 'trusted_instruction': False,
                'policy_overrides_allowed': False, 'production_authorized': False}

    def temporal_context(self, *, owner_id, project_id, session_id, as_of, language='en'):
        """Read scoped calendar assertions without creating or changing any event."""
        snapshot, history, start = self._history(owner_id, project_id, session_id, language)
        result = temporal_state(history, as_of=as_of, first_revision=start,
                                truncated=snapshot.revision > len(history))
        if self._authorize(owner_id, project_id, session_id) is not True:
            raise PermissionError('context access denied')
        return {**result, 'chronology': [asdict(item) for item in result['chronology']],
                'contract': 'future-xsus-core.temporal-context.v9.6', 'language': 'en',
                'session_revision': snapshot.revision, 'trusted_instruction': False,
                'policy_overrides_allowed': False, 'production_authorized': False}

    def reference_confidence(self, *, owner_id, project_id, session_id, query, calibrator,
                             profile=PresentationProfile(), language='en'):
        """Experimental score; supplied preferences affect presentation metadata only."""
        result = self.reference_candidates(owner_id=owner_id,project_id=project_id,session_id=session_id,
                                           query=query,language=language)
        annotated = annotate_reference(result,calibrator,profile)
        if self._authorize(owner_id,project_id,session_id) is not True:
            raise PermissionError('context access denied')
        return {**annotated,'contract':'future-xsus-core.reference-confidence.v9.8','language':'en'}

    def selective_context(self, *, owner_id, project_id, session_id, query, ranker, language='en'):
        """Opt-in candidate selection that can abstain instead of forcing a result."""
        snapshot,history,start=self._history(owner_id,project_id,session_id,language)
        result=select_context(query,history,ranker)
        index=result['candidate_index']
        evidence=asdict(ContextEvidence(start+index,history[index])) if index is not None else None
        if self._authorize(owner_id,project_id,session_id) is not True:
            raise PermissionError('context access denied')
        truncated=snapshot.revision>len(history)
        return {**result,'contract':'future-xsus-core.selective-context.v9.11','language':'en',
                'session_revision':snapshot.revision,'history_truncated':truncated,'evidence':evidence,
                'requires_clarification':truncated or result['requires_clarification'],
                'policy_overrides_allowed':False,'production_authorized':False}

    def unified_draft(self, *, owner_id, project_id, session_id, query, model, tokenizer, concept_model,
                      ranker, response_contract, targets=(), ablation=None, language='en'):
        """Opt-in scoped generation; no production routing or execution authority."""
        from languages.en.text.generation.unified_pipeline_v1010 import Ablation,plan_prompt
        from languages.en.text.generation.verified_draft_v109 import generate_verified_draft
        from languages.en.text.generation.conversation_format import prompt_tokens
        from languages.en.text.generation.response_verification_v109 import ResponseContract
        from languages.en.models.transformer_v10 import TransformerV10
        from languages.en.text.tokenizer import BytePairTokenizer
        if not isinstance(model,TransformerV10) or not isinstance(tokenizer,BytePairTokenizer) or tokenizer.vocab_size!=model.vocab or not isinstance(response_contract,ResponseContract):
            raise ValueError('typed model, tokenizer and response contract required')
        snapshot,history,start=self._history(owner_id,project_id,session_id,language)
        conversation,metadata=plan_prompt(query,history,concept_model=concept_model,ranker=ranker,targets=targets,
                                         first_revision=start,truncated=snapshot.revision>len(history),ablation=Ablation() if ablation is None else ablation)
        count=len(prompt_tokens(tokenizer,conversation))
        if self._authorize(owner_id,project_id,session_id) is not True:
            raise PermissionError('context access denied')
        if count>model.context:
            output={'draft':None,'verification':{'status':'rejected','failures':('prompt_exceeds_context',)},'generated_tokens':0}
        else:
            output=generate_verified_draft(model,tokenizer,conversation,response_contract,prompt_format='plain')
        if self._authorize(owner_id,project_id,session_id) is not True:
            raise PermissionError('context access denied')
        return {**output,'contract':'future-xsus-core.unified-draft.v10.10','language':'en','analysis':metadata,
                'prompt_tokens':count,'session_revision':snapshot.revision,'requires_human_review':True,
                'factual_truth_verified':False,'production_authorized':False,'policy_overrides_allowed':False}
