import unittest

from core.conversation.context_v9 import ContextReaderV9
from core.sessions.session_store import InMemorySessionStore
from languages.en.text.context_rank_v9 import ContextRanker
from languages.en.text.context_reference_v93 import resolve_reference


class ReferenceV93Tests(unittest.TestCase):
    def test_explicit_and_ambiguous(self):
        history = ['Entity atlas: first project', 'Entity orion: second project']
        explicit = resolve_reference('Review entity[ATLAS].', history)
        self.assertEqual(explicit['status'], 'explicit_candidate')
        self.assertEqual(explicit['candidates'][0].revisions, (1,))
        self.assertFalse(explicit['identity_verified'])
        ambiguous = resolve_reference('Review it.', history)
        self.assertEqual(ambiguous['status'], 'ambiguous_reference')
        self.assertTrue(ambiguous['requires_clarification'])
        self.assertEqual(len(ambiguous['candidates']), 2)

    def test_single_candidate_is_not_resolution(self):
        result = resolve_reference('Change it.', ['Entity logo: Atlas'])
        self.assertEqual(result['status'], 'single_unverified_candidate')
        self.assertTrue(result['requires_clarification'])
        self.assertFalse(result['identity_verified'])

    def test_unknown_and_malformed(self):
        for query in ('Review entity[unknown].', 'Review entity[logo and change it.', 'Review entity[logo] and entity[unknown].'):
            result = resolve_reference(query, ['Entity logo: Atlas'])
            self.assertEqual(result['status'], 'unknown_explicit_reference')
            self.assertFalse(result['candidates'])

    def test_conflict_and_truncation(self):
        result = resolve_reference('Review entity[logo].', ['Entity logo: blue', 'Entity logo: red'], first_revision=20)
        self.assertTrue(result['requires_clarification'])
        self.assertEqual(result['candidates'][0].revisions, (20, 21))
        result = resolve_reference('Review it.', ['Entity logo: blue'], truncated=True)
        self.assertEqual(result['status'], 'incomplete_history')

    def test_scoped_adapter(self):
        store = InMemorySessionStore()
        session = store.create('owner').session_id
        store.append_exchange('owner', session, expected_revision=0, user_text='Entity logo: Atlas', assistant_text='Entity private: untrusted')
        model = ContextRanker((1,1,0,0,0))
        reader = ContextReaderV9(store, lambda o,p,s: (o,p,s) == ('owner','project',session), model)
        args = dict(owner_id='owner', project_id='project', session_id=session, query='Review it.')
        result = reader.reference_candidates(**args)
        self.assertEqual([c['identifier'] for c in result['candidates']], ['logo'])
        self.assertFalse(result['production_authorized'])
        with self.assertRaises(PermissionError):
            reader.reference_candidates(**{**args, 'project_id':'other'})
        with self.assertRaises(ValueError):
            reader.reference_candidates(**args, language='sq')
        calls = iter((True, False))
        reader = ContextReaderV9(store, lambda *args: next(calls), model)
        with self.assertRaises(PermissionError):
            reader.reference_candidates(**args)
