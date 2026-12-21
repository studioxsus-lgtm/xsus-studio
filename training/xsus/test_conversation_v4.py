import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from conversation_v4 import ConversationMemory,vocabulary
from association_study import DAY,edge
from knowledge_integration_study import fixture,decisions

A='feature/orders'
B='Storage'


class ConversationTests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'test.sqlite'
        self.m=ConversationMemory(self.path,'alice','app','editor')
        self.addCleanup(self.m.close)
        self.docs=fixture(self.m,A,B,'requires','supports',('sq','en'))
        plan=self.m.plan_knowledge(self.docs,day=DAY)
        self.m.apply_knowledge(self.docs,plan,decisions(plan),confirmed=True,day=DAY)

    def test_publisher_scope(self):
        from publish_conversation_v4 import publish
        from unittest.mock import Mock
        with self.assertRaises(ValueError):
            publish(self.m,Mock())

    def test_publisher_clear_and_conflict(self):
        from publish_conversation_v4 import publish
        from unittest.mock import Mock
        from association_study import FACTS
        owner='30303030-3030-4030-8030-303030303030'
        project='20202020-2020-4020-8020-202020202020'
        with ConversationMemory(self.path,owner,project,'editor') as m:
            m.commit(FACTS,0,confirmed=True)
            m.clear(1,confirmed=True)
            cursor=Mock()
            cursor.fetchone.return_value=(2,)
            self.assertEqual(publish(m,cursor),dict(revision=2,links=0))
            self.assertEqual(cursor.execute.call_args.args[1],(project,owner,2,'[]'))
            cursor.fetchone.return_value=None
            with self.assertRaises(ValueError):
                publish(m,cursor)

    def test_local_bridge(self):
        r=self.m.answer_question('What do orders support?',day=DAY)
        self.assertEqual(r['source'],'reviewed-graph')
        self.assertIn('r6/Den',r['answer'])
        self.assertIn('storage',r['answer'])

    def test_invalid_context(self):
        with self.assertRaises(ValueError):
            self.m.answer_question('What do orders support?',history=['x']*7,day=DAY)

    def test_vocabulary_matches_source(self):
        self.assertEqual(Path('src/server/v4/vocabulary.js').read_text(),vocabulary())

    def test_approved_only(self):
        result=self.m.answer_graph(day=DAY)
        self.assertEqual(len(result['edges']),2)
        self.assertTrue(all(e['revision']==6 and e['sources']==['Den','Dsq'] for e in result['edges']))

    def test_no_scope_in_export(self):
        self.assertNotIn('alice',str(self.m.answer_graph(day=DAY)))

    def test_stale(self):
        self.assertFalse(self.m.answer_graph(day='2026-04-02')['edges'])

    def test_manual(self):
        self.m.links([edge(A,B)],6,confirmed=True,replace=True,day=DAY)
        self.assertEqual(len(self.m.answer_graph(day=DAY)['edges']),1)

    def test_forgotten(self):
        self.m.clear(6,confirmed=True)
        self.assertFalse(self.m.answer_graph(day=DAY)['edges'])

    def test_isolation(self):
        for owner,project in [('alice','other'),('bob','app')]:
            with ConversationMemory(self.path,owner,project,'viewer') as viewer:
                self.assertFalse(viewer.answer_graph(day=DAY)['edges'])

    def test_reopen(self):
        with ConversationMemory(self.path,'alice','app','viewer') as viewer:
            self.assertEqual(viewer.answer_graph(day=DAY),self.m.answer_graph(day=DAY))

    def test_missing_receipt(self):
        self.m._db.execute('DELETE FROM xsus53_receipts WHERE revision=6')
        self.assertFalse(self.m.answer_graph(day=DAY)['edges'])

    def test_lost_support(self):
        self.m._db.execute('DELETE FROM xsus54_checks WHERE family=?',('sq',))
        self.assertFalse(self.m.answer_graph(day=DAY)['edges'])
