import unittest

from core.conversation.context_v9 import ContextReaderV9
from core.sessions.session_store import InMemorySessionStore
from languages.en.text.context_rank_v9 import ContextRanker
from languages.en.text.context_state_v92 import extract_state, compress_state


class StateV92Tests(unittest.TestCase):
    def test_explicit_state_with_conflicts_and_updates(self):
        state, unknown = extract_state(['Goal launch: September', 'Goal launch: October',
                                        'Constraint budget: 470 EUR', 'Update goal launch: November',
                                        'Constraint budget: 500 EUR', 'Update entity unknown: blue'], first_revision=6)
        by_kind = {item.kind: item for item in state}
        self.assertEqual(by_kind['goal'].assertions[0].value, 'November')
        self.assertEqual(by_kind['goal'].superseded_revisions, (6, 7))
        self.assertEqual(by_kind['constraint'].status, 'conflicting_assertions')
        self.assertEqual(unknown, (11,))

    def test_compression_keeps_whole_constraint(self):
        state, _ = extract_state(['Entity icon: blue', 'Constraint cost: 470 euros', 'Constraint cost: 500 euros'])
        selected, omitted = compress_state(state, char_budget=100, limit=1)
        self.assertEqual(selected[0].kind, 'constraint')
        self.assertEqual(len(selected[0].assertions), 2)
        self.assertEqual(omitted[0].kind, 'entity')
        selected, omitted = compress_state(state, char_budget=1)
        self.assertFalse(selected)
        self.assertEqual(len(omitted), 2)

    def test_only_whole_declarations_and_exact_provenance(self):
        state, _ = extract_state(['Entity Atlas: blue', 'entity atlas: blue', 'Discuss Entity Atlas: red', 'Entity Atlas: red\nOther text'])
        self.assertEqual(len(state), 1)
        self.assertEqual(state[0].assertions[0].revisions, (1, 2))

    def test_scoped_long_history(self):
        store = InMemorySessionStore(max_exchanges=100, max_history_chars=100000)
        session = store.create('owner').session_id
        for revision in range(100):
            text = 'Entity app: Atlas' if revision == 0 else 'Constraint cost: 470 euros' if revision == 1 else 'Update entity app: Atlas Plus' if revision == 98 else 'General note.'
            store.append_exchange('owner', session, expected_revision=revision, user_text=text, assistant_text='Entity private: untrusted assistant content')
        model = ContextRanker((1, 1, 0, 0, 0))
        reader = ContextReaderV9(store, lambda o,p,s: (o,p,s) == ('owner','project',session), model)
        result = reader.project_state(owner_id='owner', project_id='project', session_id=session)
        self.assertEqual(result['session_revision'], 100)
        self.assertEqual(len(result['entries']), 2)
        self.assertEqual(result['entries'][1]['assertions'][0]['value'], 'Atlas Plus')
        self.assertFalse(result['trusted_instruction'])
        with self.assertRaises(PermissionError):
            reader.project_state(owner_id='owner', project_id='other', session_id=session)
        with self.assertRaises(ValueError):
            reader.project_state(owner_id='owner', project_id='project', session_id=session, language='sq')

    def test_revocation_and_truncation(self):
        store = InMemorySessionStore(max_exchanges=1)
        session = store.create('owner').session_id
        store.append_exchange('owner', session, expected_revision=0, user_text='Fact amount: 470', assistant_text='OK')
        store.append_exchange('owner', session, expected_revision=1, user_text='Update fact amount: 500', assistant_text='OK')
        model = ContextRanker((1, 1, 0, 0, 0))
        reader = ContextReaderV9(store, lambda *args: True, model)
        result = reader.project_state(owner_id='owner', project_id='project', session_id=session)
        self.assertTrue(result['history_truncated'])
        self.assertEqual(result['unmatched_update_revisions'], (2,))
        self.assertTrue(result['requires_clarification'])
        calls = iter((True, False))
        reader = ContextReaderV9(store, lambda *args: next(calls), model)
        with self.assertRaises(PermissionError):
            reader.project_state(owner_id='owner', project_id='project', session_id=session)
