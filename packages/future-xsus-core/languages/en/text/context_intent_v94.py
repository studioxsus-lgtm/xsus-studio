"""Bounded English intent-transition evidence, never workflow execution."""
from dataclasses import dataclass
import re

from .intent_v6 import classify_intent
from .context_state_v92 import extract_state

_CANCEL = re.compile(r'^\s*(?:please\s+)?(?:cancel|stop)\s+(?:the\s+)?current\s+task[.!]?\s*$', re.I)
_CONTINUE = re.compile(r'^\s*(?:please\s+)?(?:continue|resume)\s+(?:the\s+)?current\s+task[.!]?\s*$', re.I)


@dataclass(frozen=True, slots=True)
class IntentEvent:
    revision: int
    observed_intent: str
    transition: str
    prior_task_revision: int | None
    candidate_task_revision: int | None
    requires_clarification: bool


def track_intents(history, *, first_revision=1, truncated=False):
    """Keep the most recent explicit complete task, not a confirmed active job."""
    if not isinstance(history, (tuple, list)) or len(history) > 100 or type(first_revision) is not int or first_revision < 1 or type(truncated) is not bool:
        raise ValueError('invalid history bounds')
    entries, unmatched = extract_state(history, first_revision=first_revision)
    active_intent = None
    active_revision = None
    events = []
    for offset, text in enumerate(history):
        revision = first_revision + offset
        prior = active_revision
        intent = classify_intent(text)
        observed = intent.intent
        clarify = intent.requires_clarification
        if _CANCEL.fullmatch(text):
            observed, transition = 'cancel_signal', 'cancellation_observed' if prior is not None else 'no_retained_task'
            active_intent, active_revision = None, None
            clarify = True
        elif _CONTINUE.fullmatch(text):
            observed, transition = 'continuation_signal', 'continuation_candidate' if prior is not None else 'no_retained_task'
            clarify = True
        elif observed == 'question':
            transition = 'question_observed'
        elif observed in ('unknown', 'clarify') or clarify:
            transition = 'unresolved_or_clarification'
            clarify = True
        else:
            transition = ('first_explicit_task' if prior is None else
                          'same_intent_type' if observed == active_intent else 'changed_intent_type')
            active_intent, active_revision = observed, revision
        events.append(IntentEvent(revision, observed, transition, prior, active_revision, clarify))
    unresolved = tuple(entry.identifier for entry in entries if entry.kind == 'issue')
    conflict = any(entry.status == 'conflicting_assertions' for entry in entries)
    return {'events': tuple(events), 'candidate_task_intent': active_intent,
            'candidate_task_revision': active_revision, 'asserted_issue_identifiers': unresolved,
            'unmatched_update_revisions': unmatched, 'history_truncated': truncated,
            'requires_clarification': truncated or bool(unmatched) or conflict or not events or events[-1].requires_clarification,
            'task_execution_state_verified': False, 'intent_confidence_calibrated': False}
