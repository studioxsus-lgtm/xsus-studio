import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from association_study import FACTS,DAY
from revision_study import batch
from source_trust_model import SourceTrustMemory,profile
from source_trust_study import seed,check

A='feature/orders'
B='Storage'


class TrustTests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'test.sqlite'
        self.m=SourceTrustMemory(self.path,'alice','app','editor')
        self.addCleanup(self.m.close)
        self.m.commit(FACTS,0,confirmed=True,day=DAY)
        self.records=seed(self.m,A,B)
        self.docs=batch(A,B,'requires',deny=False)

    def assess(self):
        return self.m.assess_sources(self.docs,day=DAY)

    def reason(self):
        return self.assess()['assessments'][0]['reason']

    def rate(self):
        for r in self.records:
            for i in range(2):
                check(self.m,r,i)

    def test_graph_approval_is_not_a_check(self):
        self.assertEqual(self.m.source_profile('sq',day=DAY)['tier'],'unknown')
        self.assertEqual(self.reason(),'insufficient-track-record')

    def test_threshold(self):
        for r in self.records[:2]:
            check(self.m,r,0)
        self.assertEqual(self.m.source_profile('sq',day=DAY)['tier'],'limited')
        self.assertEqual(check(self.m,self.records[2],0)['tier'],'established')
        self.assertEqual(self.reason(),'insufficient-track-record')

    def test_adverse(self):
        check(self.m,self.records[0],0,False)
        self.assertEqual(self.reason(),'adverse-history')

    def test_no_double_count(self):
        self.assertEqual(profile([(A,B,1),(B,A,1),(A,B,1)])['distinctPairs'],1)

    def test_adverse_priority(self):
        self.assertEqual(profile([(A,B,0),(B,A,1)])['tier'],'caution')

    def test_holdout_both_directions(self):
        self.assertEqual(profile([(A,B,1),(B,A,1)],tuple(sorted((A,B))))['tier'],'unknown')

    def test_duplicate_review(self):
        r=self.records[0]
        check(self.m,r,0)
        with self.assertRaises(ValueError):
            self.m.record_check(*r[:3],r[3][0],0,'second',accurate=False,confirmed=True,day=DAY)

    def test_duplicate_check_id(self):
        check(self.m,self.records[0],0)
        r=self.records[1]
        with self.assertRaises(ValueError):
            self.m.record_check(*r[:3],r[3][0],0,'case2',accurate=True,confirmed=True,day=DAY)

    def test_invalid_source(self):
        r=self.records[0]
        with self.assertRaises(ValueError):
            self.m.record_check(*r[:3],dict(r[3][0],family='other'),0,'case',accurate=True,confirmed=True,day=DAY)

    def test_sentence(self):
        r=self.records[0]
        for s in (True,1,-1,16):
            with self.assertRaises(ValueError):
                self.m.record_check(*r[:3],r[3][0],s,'case',accurate=True,confirmed=True,day=DAY)

    def test_invalid_verdict(self):
        with self.assertRaises(ValueError):
            check(self.m,self.records[0],0,1)

    def test_no_confirmation(self):
        r=self.records[0]
        with self.assertRaises(ValueError):
            self.m.record_check(*r[:3],r[3][0],0,'case',accurate=True,day=DAY)

    def test_time_bounds(self):
        with self.assertRaises(ValueError):
            check(self.m,self.records[0],0,day='2025-12-31')
        self.rate()
        self.assertEqual(self.m.source_profile('sq',day='2026-03-31')['tier'],'established')
        self.assertEqual(self.m.source_profile('sq',day='2026-04-01')['tier'],'unknown')

    def test_future_verdict(self):
        check(self.m,self.records[0],0,day='2026-01-02')
        self.assertEqual(self.m.source_profile('sq',day=DAY)['tier'],'unknown')

    def test_isolation(self):
        self.rate()
        for user,project in [('alice','other'),('bob','app')]:
            with SourceTrustMemory(self.path,user,project,'reader') as m:
                self.assertEqual(m.source_profile('sq',day=DAY)['tier'],'unknown')

    def test_reopen(self):
        self.rate()
        with SourceTrustMemory(self.path,'alice','app','reader') as m:
            self.assertEqual(m.assess_sources(self.docs,day=DAY),self.assess())

    def test_unknown_extra(self):
        self.rate()
        self.docs.extend(batch(A,B,'requires',None,('fr',),False))
        self.assertEqual(self.reason(),'unreviewed-contributor')

    def test_clone(self):
        self.rate()
        self.docs[1]=dict(self.docs[0],id='clone',family='en')
        self.assertEqual(self.reason(),'insufficient-evidence')

    def test_contradiction(self):
        self.rate()
        self.docs[1]['text']+=' Orders do not require storage.'
        self.assertEqual(self.reason(),'contradiction')

    def test_unmatched(self):
        self.rate()
        self.docs[1]['text']+=' Perhaps.'
        self.assertEqual(self.reason(),'unmatched-review')

    def test_tamper(self):
        report=self.assess()
        report['assessments'][0]['reason']='well-supported'
        with self.assertRaises(ValueError):
            self.m.approve_assessed(self.docs,report,[0],confirmed=True,day=DAY)

    def test_stale_after_adverse(self):
        self.rate()
        docs=batch('Language','Access','related',deny=False)
        rev=self.m.approve(docs,self.m.discover(docs,day=DAY),[0],confirmed=True,day=DAY)
        report=self.assess()
        check(self.m,('Language','Access',rev,docs),0,False)
        with self.assertRaises(ValueError):
            self.m.approve_assessed(self.docs,report,[0],confirmed=True,day=DAY)

    def test_selection(self):
        self.rate()
        for invalid in ([],[True],[0,0],[1],[-1]):
            with self.assertRaises(ValueError):
                self.m.approve_assessed(self.docs,self.assess(),invalid,confirmed=True,day=DAY)
        self.assertEqual(self.m.snapshot()['revision'],4)

    def test_keep_receipts(self):
        self.rate()
        rev=self.m.approve_assessed(self.docs,self.assess(),[0],confirmed=True,day=DAY)
        self.assertTrue(self.m.verify_document(A,B,rev,self.docs[0]))
        self.assertEqual(self.m.source_profile('sq',day=DAY)['distinctPairs'],3)

    def test_clear(self):
        self.rate()
        self.m.clear(4,confirmed=True)
        self.assertFalse(self.m._db.execute('SELECT * FROM xsus54_checks').fetchall())

    def test_forget(self):
        self.rate()
        self.m.commit({},4,confirmed=True,forget=['Platform'],day=DAY)
        self.assertEqual(self.m.source_profile('sq',day=DAY)['tier'],'unknown')

    def test_race(self):
        gate=Barrier(2)
        def attempt(session):
            with SourceTrustMemory(self.path,'alice','app',session) as m:
                gate.wait(timeout=5)
                try:
                    check(m,self.records[0],0)
                    return True
                except ValueError:
                    return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(attempt,['first','second'])),1)
        self.assertEqual(self.m.source_profile('sq',day=DAY)['distinctPairs'],1)
