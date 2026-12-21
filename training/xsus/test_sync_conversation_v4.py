import json
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import MagicMock,patch
from conversation_v4 import ConversationMemory
from association_study import DAY
from knowledge_integration_study import decisions,fixture
from sync_conversation_v4 import scopes,sync_all,sync_one

OWNER='30303030-3030-4030-8030-303030303030'
PROJECT='20202020-2020-4020-8020-202020202020'


class SyncTests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'test.sqlite'
        self.m=ConversationMemory(self.path,OWNER,PROJECT,'editor')
        self.addCleanup(self.m.close)
        docs=fixture(self.m,'feature/orders','Storage','requires','supports',('sq','en'))
        plan=self.m.plan_knowledge(docs,day=DAY)
        self.m.apply_knowledge(docs,plan,decisions(plan),confirmed=True,day=DAY)
        self.connect=MagicMock()
        self.cursor=self.connect.return_value.__enter__.return_value.cursor.return_value.__enter__.return_value
        self.cursor.fetchone.return_value=(6,)
        self.today=patch('sync_conversation_v4.utc_day',return_value=DAY).start()
        self.clock=patch('consolidation_model.datetime').start()
        self.clock.now.return_value.date.return_value.toordinal.return_value=date.fromisoformat(DAY).toordinal()
        self.addCleanup(patch.stopall)

    def test_on_change(self):
        self.assertTrue(sync_one(self.m,self.connect))
        args=self.cursor.execute.call_args.args[1]
        self.assertEqual(args[:3],(PROJECT,OWNER,6))
        self.assertEqual(len(json.loads(args[3])),2)
        self.assertFalse(sync_one(self.m,self.connect))
        self.assertEqual(self.connect.call_count,1)

    def test_restart(self):
        sync_one(self.m,self.connect)
        self.assertEqual(sync_all(self.path,self.connect),dict(published=0,unchanged=1,failed=0))

    def test_daily(self):
        sync_one(self.m,self.connect)
        self.today.return_value='2026-01-02'
        self.clock.now.return_value.date.return_value.toordinal.return_value=date(2026,1,2).toordinal()
        self.assertTrue(sync_one(self.m,self.connect))

    def test_same_revision_lost_support(self):
        sync_one(self.m,self.connect)
        self.m._db.execute("DELETE FROM xsus54_checks WHERE family='en'")
        self.assertTrue(sync_one(self.m,self.connect))
        self.assertEqual(self.cursor.execute.call_args.args[1][-1],'[]')

    def test_clear(self):
        sync_one(self.m,self.connect)
        self.m.clear(6,confirmed=True)
        self.cursor.fetchone.return_value=(7,)
        self.assertTrue(sync_one(self.m,self.connect))
        self.assertEqual(self.cursor.execute.call_args.args[1],(PROJECT,OWNER,7,'[]'))

    def test_retry_after_commit_failure(self):
        self.connect.return_value.__exit__.side_effect=RuntimeError()
        self.assertEqual(sync_all(self.path,self.connect)['failed'],1)
        self.connect.return_value.__exit__.side_effect=None
        self.assertTrue(sync_one(self.m,self.connect))

    def test_stale(self):
        self.cursor.fetchone.return_value=None
        with self.assertRaises(ValueError):
            sync_one(self.m,self.connect)
        self.cursor.fetchone.return_value=(6,)
        self.assertTrue(sync_one(self.m,self.connect))

    def test_missing(self):
        with self.assertRaises(FileNotFoundError):
            scopes(self.path.with_name('missing.db'))

    def test_scope(self):
        with ConversationMemory(self.path,'example','test','editor') as other:
            other.commit(dict(Storage='Cloud'),0,confirmed=True,day=DAY)
        self.assertEqual(scopes(self.path),[(OWNER,PROJECT)])
