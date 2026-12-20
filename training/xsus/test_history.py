import sqlite3
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from association_study import DAY,FACTS,edge
from history_model import HistoryMemory,RETENTION
from revision_study import batch

A='feature/orders'
B='Storage'
C='Language'
NEXT='2026-01-02'


class HistoryTests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'data.sqlite'
        self.m=HistoryMemory(self.path,'alice','app','writer')
        self.addCleanup(self.m.close)
        self.seed(self.m)

    def seed(self,m):
        m.commit(FACTS,0,confirmed=True,day=DAY)
        m.links([edge(A,B)],1,confirmed=True,day=DAY)

    def save(self,*changes,day=DAY):
        return self.m.links(list(changes),self.m.snapshot()['revision'],confirmed=True,replace=True,day=day)

    def preview(self,rev=2,day=DAY):
        return self.m.preview_undo(rev,day=day)

    def restore(self,report,day=DAY):
        return self.m.undo(report,confirmed=True,day=day)

    def test_insert(self):
        self.assertEqual(self.restore(self.preview()),3)
        self.assertEqual(len(self.m.retrieve('orders',day=DAY)['hits']),1)
        self.assertEqual(self.m.history()[0]['undoOf'],2)

    def test_discovered(self):
        docs=batch(B,A,'requires',deny=False)
        self.m.approve(docs,self.m.discover(docs,day=DAY),[0],confirmed=True,day=DAY)
        self.assertEqual(self.preview(3)['changes'],[edge(B,A,None,None)])

    def test_reopen(self):
        self.save(edge(A,B,91,'supports'))
        with HistoryMemory(self.path,'alice','app','review') as m:
            m.undo(self.preview(3),confirmed=True,day=DAY)
        row=self.m.history()[0]
        self.assertEqual(row['session'],'review')
        self.assertEqual(row['changes'][0]['after']['weight'],80)

    def test_retirement(self):
        self.save(edge(A,B,None,None))
        self.assertEqual(self.preview(3)['changes'],[edge(A,B)])

    def test_redo(self):
        self.restore(self.preview())
        self.restore(self.preview(3))
        self.assertEqual([x['undoOf'] for x in self.m.history()],[3,2,None])

    def test_noop(self):
        self.assertEqual(self.save(edge(A,B)),2)
        self.assertEqual(len(self.m.history()),1)

    def test_reconfirmation(self):
        self.save(edge(A,B),day=NEXT)
        with self.assertRaises(ValueError):
            self.preview(3,NEXT)

    def test_expired_old(self):
        self.save(edge(A,B,90),day=NEXT)
        self.m.commit(FACTS,3,confirmed=True,day=NEXT)
        with self.assertRaisesRegex(ValueError,'expired relationship'):
            self.preview(3,'2026-04-01')

    def test_expired_node(self):
        with self.assertRaises(ValueError):
            self.preview(2,'2026-04-02')

    def test_backdating_after_delete(self):
        self.save(edge(A,B,None,None),day=NEXT)
        with self.assertRaises(ValueError):
            self.save(edge(A,B))

    def test_cross_scope(self):
        for owner,project in [('bob','app'),('alice','other')]:
            with HistoryMemory(self.path,owner,project,'writer') as m:
                self.assertEqual(m.history(),[])
                self.seed(m)
                with self.assertRaises(ValueError):
                    m.undo(self.preview(),confirmed=True,day=DAY)

    def test_change_after_preview(self):
        report=self.preview()
        self.save(edge(B,C))
        with self.assertRaises(ValueError):
            self.restore(report)
        self.assertEqual(self.restore(self.preview()),4)
        self.assertEqual(self.m.retrieve('storage',day=DAY)['hits'][1]['node'],C)

    def test_superseded(self):
        self.save(edge(A,B,90))
        self.save(edge(A,B))
        with self.assertRaises(ValueError):
            self.preview()

    def test_purged_later_batch(self):
        self.save(edge(A,B,None,None))
        self.save(edge(A,B),edge(B,C))
        self.save(edge(A,B,None,None),edge(B,C,None,None))
        self.m.commit({},5,confirmed=True,forget=['Language'],day=DAY)
        with self.assertRaisesRegex(ValueError,'superseded'):
            self.preview(3)

    def test_changed_day(self):
        with self.assertRaises(ValueError):
            self.restore(self.preview(),NEXT)

    def test_tampered(self):
        report=self.preview()
        report['changes'][0]['target']=C
        with self.assertRaises(ValueError):
            self.restore(report)

    def test_confirmation(self):
        with self.assertRaises(ValueError):
            self.m.undo(self.preview(),confirmed=1,day=DAY)

    def test_bad_revision(self):
        for rev in (0,-1,'2',True,99):
            with self.assertRaises(ValueError):
                self.preview(rev)

    def test_atomic_batch(self):
        self.save(edge(A,B,90),edge(B,C))
        self.assertEqual(self.restore(self.preview(3)),4)
        self.assertEqual(len(self.m.history()[0]['changes']),2)
        self.assertEqual(self.m.retrieve('orders',day=DAY)['hits'][1]['strength'],'4/5')

    def test_one_superseded(self):
        self.save(edge(A,B,90),edge(B,C))
        self.save(edge(B,C,40))
        with self.assertRaises(ValueError):
            self.preview(3)

    def test_failed_history_insert(self):
        self.m._db.execute("""CREATE TEMP TRIGGER fail BEFORE INSERT ON xsus52_history
                              BEGIN SELECT RAISE(ABORT,'full'); END""")
        with self.assertRaises(sqlite3.IntegrityError):
            self.restore(self.preview())
        self.assertEqual(self.m.snapshot()['revision'],2)
        self.assertEqual(self.preview()['entry']['revision'],2)

    def test_failed_write(self):
        with self.assertRaises(ValueError):
            self.save(edge(A,B,90),edge(B,C,101))
        self.assertEqual(self.preview()['revision'],2)

    def test_forget(self):
        self.save(edge(B,C))
        self.m.commit({},3,confirmed=True,forget=['Focus'],day=DAY)
        self.assertEqual([e['revision'] for e in self.m.history()],[3])

    def test_replacement_purges(self):
        self.m.commit(dict(Focus=['clients']),2,confirmed=True,replace=True,day=DAY)
        self.assertFalse(self.m.history())

    def test_clear(self):
        report=self.preview()
        self.m.clear(2,confirmed=True)
        self.assertFalse(self.m.history())
        self.assertFalse(self.m._db.execute('SELECT * FROM xsus52_last').fetchall())
        with self.assertRaises(ValueError):
            self.restore(report)

    def test_retention(self):
        for i in range(RETENTION):
            self.save(edge(A,B,60+i%2))
        self.assertEqual(len(self.m.history()),RETENTION)
        self.assertEqual(self.m.history()[-1]['revision'],3)

    def test_concurrent(self):
        report=self.preview()
        gate=Barrier(2)
        def attempt(session):
            with HistoryMemory(self.path,'alice','app',session) as m:
                gate.wait(timeout=5)
                try:
                    m.undo(report,confirmed=True,day=DAY)
                    return True
                except ValueError:
                    return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(attempt,['first','second'])),1)
        self.assertEqual(len(self.m.history()),2)
