import sqlite3
import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from tempfile import TemporaryDirectory
from pathlib import Path
from consolidation_model import ConsolidatedMemory,merge,from_turns
from semantic_memory_model import Memory,StaleRevision
from dialogue_study import example

START='2026-01-01'
LATER='2026-01-02'
DUE='2026-04-01'


class ConsolidationTests(unittest.TestCase):
    def setUp(self):
        temp=TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path=Path(temp.name)/'test.sqlite'
        self.m=ConsolidatedMemory(self.path,'alice','app','first')
        self.addCleanup(self.m.close)

    def save(self):
        return self.m.commit({'Platform':'Android'},0,confirmed=True,day=START)

    def item(self,day=START):
        return self.m.ranked(day=day)['items'][0]

    def test_duplicates(self):
        b=merge([{'Platform':'Android'}]*5)
        self.assertEqual(b,dict(updates={'Platform':'Android'},conflicts={},duplicates=4))

    def test_languages(self):
        b=from_turns(['në frëngjisht','in French','en français'])
        self.assertEqual(b['updates'],{'Language':'FR'})
        self.assertEqual(b['duplicates'],2)
        self.assertFalse(self.m.snapshot()['facts'])

    def test_conflict(self):
        b=[{'Platform':'IOS'},{'Platform':'Android'}]
        self.assertEqual(merge(b)['conflicts'],{'Platform':['IOS','Android']})
        with self.assertRaises(ValueError):
            self.m.consolidate(b,0,confirmed=True,replace=True)

    def test_ordered_focus(self):
        self.assertIn('Focus',merge([{'Focus':['menu','orders']},{'Focus':['orders','menu']}])['conflicts'])

    def test_unconfirmed(self):
        with self.assertRaises(ValueError):
            self.m.consolidate([{'Language':'SQ'}],0)

    def test_same_day(self):
        saved=self.save()
        with ConsolidatedMemory(self.path,'alice','app','second') as other:
            self.assertEqual(other.commit({'Platform':'Android'},1,confirmed=True,day=START),saved)
        self.assertEqual(self.item()['days'],1)

    def test_repeat(self):
        self.save()
        self.m.commit({'Platform':'Android'},1,confirmed=True,day=LATER)
        self.assertEqual(self.item(LATER)['days'],2)
        self.assertEqual(self.item(LATER)['score'],80)

    def test_score_cap(self):
        for i in range(1,7):
            self.m.commit({'Language':'SQ'},i-1,confirmed=True,day='2026-01-0'+str(i))
        self.assertEqual(self.item('2026-01-06')['score'],100)

    def test_joint_revision(self):
        self.save()
        snap=self.m.commit({'Platform':'Android','Language':'SQ'},1,confirmed=True,day=LATER)
        self.assertEqual(snap['revision'],2)
        self.assertTrue(all(x['revision']==2 for x in snap['facts'].values()))

    def test_boundary(self):
        self.save()
        self.assertEqual(self.item('2026-03-31')['status'],'active')
        self.assertEqual(self.item(DUE)['status'],'review')
        self.assertEqual(self.item(DUE)['value'],'Android')

    def test_reconfirm(self):
        self.save()
        self.m.commit({'Platform':'Android'},1,confirmed=True,day=DUE)
        self.assertEqual(self.item(DUE)['status'],'active')

    def test_expired_default(self):
        self.save()
        self.assertEqual(self.m.clarify(example(),day=START)['applied'],{'Platform':'Android'})
        self.assertEqual(self.m.clarify(example(),day=DUE)['applied'],{})

    def test_current_priority(self):
        self.save()
        b=example()
        b['known']['Platform']='IOS'
        r=self.m.clarify(b,day=START)
        self.assertEqual(r['conflicts']['Platform']['current'],'IOS')
        self.assertEqual(self.item()['value'],'Android')

    def test_focus_review(self):
        self.m.commit({'Focus':['orders']},0,confirmed=True,day=START)
        self.assertEqual(self.m.resume('Test it',day=DUE)['decision'],'clarify')
        self.assertEqual(self.m.resume('Test it',day=START)['decision'],'parsed')

    def test_replacement(self):
        self.save()
        self.m.commit({'Platform':'IOS'},1,confirmed=True,replace=True,day=LATER)
        self.assertEqual(self.item(LATER)['first'],LATER)
        self.assertEqual(self.item(LATER)['days'],1)

    def test_no_overwrite(self):
        self.save()
        with self.assertRaises(ValueError):
            self.m.commit({'Platform':'Web'},1,confirmed=True,day=DUE)
        self.assertEqual(self.item()['value'],'Android')

    def test_stale(self):
        self.save()
        with self.assertRaises(StaleRevision):
            self.m.commit({'Platform':'Android'},0,confirmed=True,day=LATER)

    def test_backdated(self):
        saved=self.save()
        with self.assertRaises(ValueError):
            self.m.commit({'Platform':'Web'},1,confirmed=True,replace=True,day='2025-12-31')
        self.assertEqual(self.m.snapshot(),saved)
        self.assertEqual(self.item()['days'],1)

    def test_invalid_date(self):
        for day in ('2026-02-29','20260101',1,'2026-20-20'):
            with self.assertRaises(ValueError):
                self.m.ranked(day=day)

    def test_legacy(self):
        with Memory(self.path,'alice','app','old') as legacy:
            legacy.commit({'Platform':'IOS'},0,confirmed=True)
        self.assertEqual(self.item()['status'],'undated')
        self.m.commit({'Platform':'IOS'},1,confirmed=True,day=START)
        self.assertEqual(self.item()['status'],'active')

    def test_legacy_replacement(self):
        self.save()
        with Memory(self.path,'alice','app','old') as legacy:
            legacy.commit({'Platform':'IOS'},1,confirmed=True,replace=True)
        self.assertEqual(self.item()['status'],'undated')

    def test_legacy_clear(self):
        self.save()
        with Memory(self.path,'alice','app','old') as legacy:
            legacy.clear(1,confirmed=True)
        self.assertFalse(self.m._support())

    def test_scope_isolation(self):
        self.save()
        for u,p in [('bob','app'),('alice','web')]:
            with ConsolidatedMemory(self.path,u,p,'first') as other:
                self.assertEqual(other.ranked(day=START)['items'],[])

    def test_rollback(self):
        before=self.save()
        self.m._db.execute("CREATE TRIGGER fail BEFORE INSERT ON xsus48_support BEGIN SELECT RAISE(ABORT,'test'); END")
        with self.assertRaises(sqlite3.IntegrityError):
            self.m.commit({'Platform':'IOS'},1,confirmed=True,replace=True,day=LATER)
        self.assertEqual(self.m.snapshot(),before)
        self.assertEqual(self.item()['first'],START)

    def test_race(self):
        self.save()
        ready=Barrier(2)
        def writer(session):
            with ConsolidatedMemory(self.path,'alice','app',session) as m:
                ready.wait(timeout=10)
                try:
                    m.commit({'Platform':'Android'},1,confirmed=True,day=LATER)
                    return 'saved'
                except StaleRevision:
                    return 'stale'
        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(writer,['a','b'])),['saved','stale'])
        self.assertEqual(self.item(LATER)['days'],2)
