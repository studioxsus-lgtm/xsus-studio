import unittest

from core.conversation.context_v9 import ContextReaderV9
from core.sessions.session_store import InMemorySessionStore
from languages.en.text.context_intent_v94 import track_intents
from languages.en.text.context_rank_v9 import ContextRanker


class IntentV94Tests(unittest.TestCase):
    def test_explicit_transition_and_questions(self):
        result = track_intents(['Summarize the report.', 'What is the deadline?', 'Translate the report.', 'Translate the letter.'])
        self.assertEqual([e.transition for e in result['events']], ['first_explicit_task', 'question_observed', 'changed_intent_type', 'same_intent_type'])
        self.assertEqual(result['candidate_task_intent'], 'translate')
        self.assertEqual(result['candidate_task_revision'], 4)
        self.assertFalse(result['task_execution_state_verified'])

    def test_unknown_and_continuation(self):
        result = track_intents(['Rewrite the letter.', 'OK.', 'Continue the current task.'])
        self.assertEqual(result['candidate_task_revision'], 1)
        self.assertEqual(result['events'][-1].transition, 'continuation_candidate')
        self.assertTrue(result['requires_clarification'])

    def test_cancellation_observed_not_executed(self):
        result = track_intents(['Explain the report.', 'Cancel the current task.'])
        self.assertIsNone(result['candidate_task_intent'])
        self.assertTrue(result['requires_clarification'])
        self.assertFalse(result['task_execution_state_verified'])
        result = track_intents(['Explain the report.', 'Cancel the current task?'])
        self.assertEqual(result['candidate_task_intent'], 'explain')

    def test_missing_and_truncated(self):
        result = track_intents(['Continue the current task.'], first_revision=50, truncated=True)
        self.assertEqual(result['events'][0].revision, 50)
        self.assertEqual(result['events'][0].transition, 'no_retained_task')
        self.assertTrue(result['requires_clarification'])
        self.assertTrue(track_intents([])['requires_clarification'])

    def test_long_history_absolute_revisions(self):
        history = ['Summarize the contract.'] + ['General note.'] * 98 + ['Continue the current task.']
        result = track_intents(history, first_revision=301)
        self.assertEqual(len(result['events']), 100)
        self.assertEqual(result['candidate_task_revision'], 301)
        self.assertEqual(result['events'][-1].revision, 400)
        self.assertTrue(result['requires_clarification'])

    def test_invalid_bounds(self):
        for history in (['Note.'] * 101, [''], [None]):
            with self.assertRaises(ValueError):
                track_intents(history)

    def test_scoped_adapter(self):
        store = InMemorySessionStore()
        session = store.create('owner').session_id
        store.append_exchange('owner', session, expected_revision=0, user_text='Rewrite the report.', assistant_text='Translate the report.')
        store.append_exchange('owner', session, expected_revision=1, user_text='Issue format: pending', assistant_text='Summarize the report.')
        model = ContextRanker((1,1,0,0,0))
        reader = ContextReaderV9(store, lambda o,p,s: (o,p,s) == ('owner','project',session), model)
        args = dict(owner_id='owner', project_id='project', session_id=session)
        result = reader.intent_timeline(**args)
        self.assertEqual(result['candidate_task_intent'], 'rewrite')
        self.assertEqual(result['asserted_issue_identifiers'], ('format',))
        self.assertFalse(result['production_authorized'])
        with self.assertRaises(PermissionError):
            reader.intent_timeline(**{**args, 'project_id':'other'})
        with self.assertRaises(ValueError):
            reader.intent_timeline(**args, language='sq')
        calls = iter((True, False))
        reader = ContextReaderV9(store, lambda *args: next(calls), model)
        with self.assertRaises(PermissionError):
            reader.intent_timeline(**args)
