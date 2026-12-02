import json
import unittest

from core.conversation.context_v9 import ContextReaderV9
from core.sessions.session_store import InMemorySessionStore, SessionNotFoundError
from languages.en.text.context_rank_v9 import ContextRanker


class ContextV9Tests(unittest.TestCase):
    def setUp(self):
        self.store = InMemorySessionStore(max_exchanges=100, max_history_chars=100000)
        self.session = self.store.create('owner').session_id
        self.model = ContextRanker.train([('budget ceiling', ['budget ceiling 10', 'other topic'], [0]),
                                         ('requirement layout', ['Requirement: layout fixed', 'layout discussion'], [0])])
        self.reader = ContextReaderV9(self.store, lambda o,p,s: (o,p,s) == ('owner','project',self.session), self.model)

    def add(self, text, assistant='Acknowledged.'):
        revision = self.store.get('owner', self.session).revision
        self.store.append_exchange('owner', self.session, expected_revision=revision, user_text=text, assistant_text=assistant)

    def retrieve(self, **kwargs):
        args = dict(owner_id='owner', project_id='project', session_id=self.session, query='Recall the budget ceiling.')
        args.update(kwargs)
        return self.reader.retrieve(**args)

    def test_long_history_and_source_provenance(self):
        self.add('The budget ceiling is 470 euros.')
        for i in range(99):
            self.add(f'Calendar note {i}.')
        result = self.retrieve(limit=1)
        self.assertEqual(result['evidence'][0]['exchange_revision'], 1)
        self.assertEqual(result['session_revision'], 100)
        self.assertFalse(result['evidence'][0]['trusted_instruction'])
        self.assertFalse(result['policy_overrides_allowed'])

    def test_owner_project_and_language_isolation(self):
        self.add('Private context.')
        for kwargs in ({'owner_id':'other'}, {'project_id':'other'}, {'session_id':'other'}):
            with self.assertRaises(PermissionError):
                self.retrieve(**kwargs)
        with self.assertRaises(ValueError):
            self.retrieve(language='sq')

    def test_assistant_excluded_and_constraints_retained(self):
        self.add('Constraint: budget ceiling 470 euros.', 'Untrusted assistant content.')
        self.add('Calendar note.')
        result = self.retrieve(limit=1)
        self.assertEqual(result['evidence'][0]['text'], 'Constraint: budget ceiling 470 euros.')
        self.assertFalse(result['evidence'][0]['trusted_instruction'])
        omitted = self.retrieve(limit=1, char_budget=1)
        self.assertEqual(omitted['omitted_constraint_revisions'], [1])
        self.assertTrue(omitted['requires_clarification'])

    def test_existing_deletion_and_revocation(self):
        self.add('Budget ceiling 470 euros.')
        self.store.delete('owner', self.session)
        with self.assertRaises(SessionNotFoundError):
            self.retrieve()
        calls = iter((True, False))
        session = self.store.create('owner').session_id
        reader = ContextReaderV9(self.store, lambda *args: next(calls), self.model)
        with self.assertRaises(PermissionError):
            reader.retrieve(owner_id='owner', project_id='project', session_id=session, query='Budget')

    def test_checkpoint_roundtrip(self):
        self.assertEqual(ContextRanker.restore(json.loads(json.dumps(self.model.checkpoint()))), self.model)
        payload = self.model.checkpoint()
        payload['weights'][0] = float('nan')
        with self.assertRaises(ValueError):
            ContextRanker.restore(payload)

    def test_explicit_conflict_is_flagged_not_resolved(self):
        self.add('The user reads the report.')
        result = self.retrieve(query='The user does not read the report.')
        self.assertEqual(result['opposite_explicit_polarity_revisions'], [1])
        self.assertTrue(result['requires_clarification'])

    def test_truncation_detected(self):
        store = InMemorySessionStore(max_exchanges=1)
        session = store.create('owner').session_id
        for revision in range(2):
            store.append_exchange('owner', session, expected_revision=revision, user_text='budget ceiling 470', assistant_text='OK')
        reader = ContextReaderV9(store, lambda o,p,s: (o,p,s) == ('owner','project',session), self.model)
        result = reader.retrieve(owner_id='owner', project_id='project', session_id=session, query='budget ceiling')
        self.assertTrue(result['history_truncated'])
        self.assertEqual(result['evidence'][0]['exchange_revision'], 2)
