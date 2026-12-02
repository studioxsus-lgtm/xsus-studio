import unittest

from core.conversation.context_v9 import ContextReaderV9
from core.sessions.session_store import InMemorySessionStore
from languages.en.text.context_rank_v9 import ContextRanker
from languages.en.text.context_temporal_v96 import temporal_state


class TemporalV96Tests(unittest.TestCase):
    def test_calendar_order_and_reference_date(self):
        result = temporal_state(['Fact deadline.release: 2026-12-10', 'Fact event.review: 2026-11-30',
                                 'Fact event.meeting: 2026-12-02'], as_of='2026-12-02')
        self.assertEqual([e.relative_to_reference for e in result['chronology']], ['before','on','after'])
        self.assertEqual([e.identifier for e in result['chronology']], ['review','meeting','release'])
        self.assertFalse(result['deadline_completion_verified'])

    def test_update_and_conflict_provenance(self):
        result = temporal_state(['Fact deadline.release: 2026-12-01', 'Fact deadline.release: 2026-12-03',
                                 'Update fact deadline.release: 2026-12-10'], as_of='2026-12-02', first_revision=10)
        self.assertEqual(result['chronology'][0].superseded_revisions, (10,11))
        self.assertEqual(result['chronology'][0].revisions, (12,))
        self.assertFalse(result['requires_clarification'])
        conflict = temporal_state(['Fact deadline.release: 2026-12-01', 'Fact deadline.release: 2026-12-03'], as_of='2026-12-02')
        self.assertEqual(conflict['conflicting_identifiers'], ('deadline.release',))
        self.assertTrue(conflict['requires_clarification'])

    def test_invalid_relative_and_truncated(self):
        result = temporal_state(['Fact event.meeting: tomorrow', 'Fact deadline.ship: 2026-02-30',
                                 'Update fact deadline.release: 2026-12-10'], as_of='2026-12-02', truncated=True)
        self.assertEqual(result['invalid_date_revisions'], (1,2))
        self.assertEqual(result['unmatched_update_revisions'], (3,))
        self.assertTrue(result['requires_clarification'])
        for bad in ('20261202','2026-02-30','tomorrow'):
            with self.assertRaises(ValueError):
                temporal_state([], as_of=bad)

    def test_long_history(self):
        result = temporal_state(['Fact deadline.release: 2026-12-10'] + ['General note.']*99, as_of='2026-12-02')
        self.assertEqual(result['chronology'][0].revisions, (1,))

    def test_scoped_adapter(self):
        store = InMemorySessionStore()
        session = store.create('owner').session_id
        store.append_exchange('owner', session, expected_revision=0, user_text='Fact event.meeting: 2026-12-03', assistant_text='Fact event.private: 2026-12-04')
        model = ContextRanker((1,1,0,0,0))
        reader = ContextReaderV9(store, lambda o,p,s: (o,p,s) == ('owner','project',session), model)
        args = dict(owner_id='owner', project_id='project', session_id=session, as_of='2026-12-02')
        result = reader.temporal_context(**args)
        self.assertEqual([e['identifier'] for e in result['chronology']], ['meeting'])
        self.assertFalse(result['production_authorized'])
        with self.assertRaises(PermissionError):
            reader.temporal_context(**{**args,'project_id':'other'})
        with self.assertRaises(ValueError):
            reader.temporal_context(**args, language='sq')
        calls = iter((True,False))
        reader = ContextReaderV9(store, lambda *args: next(calls), model)
        with self.assertRaises(PermissionError):
            reader.temporal_context(**args)
