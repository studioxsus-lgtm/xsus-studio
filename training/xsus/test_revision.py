import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from association_study import DAY,FACTS,edge
from revision_model import RevisionMemory
from revision_study import batch

A='feature/orders'
B='Storage'
OLD='requires'
NEW='supports'
REPLACE=[dict(index=0,action='replace')]


class ReviewTests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'data.sqlite'
        self.m=RevisionMemory(self.path,'alice','app','writer')
        self.addCleanup(self.m.close)
        self.seed(self.m)
        self.docs=batch(A,B,OLD,NEW)
        self.report=self.m.review(self.docs,day=DAY)

    def seed(self,m):
        m.commit(FACTS,0,confirmed=True,day=DAY)
        m.links([edge(A,B,80,OLD)],1,confirmed=True,day=DAY)

    def row(self,day=DAY):
        return self.m.review(self.docs,day=day)['reviews'][0]

    def apply(self,decision=REPLACE,day=DAY):
        return self.m.resolve(self.docs,self.report,decision,confirmed=True,day=day)

    def test_correct(self):
        self.assertEqual(self.row()['jointFamilies'],['en','sq'])
        self.assertEqual(self.apply(),3)
        hit=self.m.retrieve('orders',day=DAY)['hits'][1]
        self.assertEqual(hit['evidence'][0]['relation'],NEW)
        self.assertEqual(hit['strength'],'7/10')

    def test_keep(self):
        self.docs=batch(A,B,OLD,deny=False)
        self.assertEqual(self.row()['action'],'keep')
        self.assertEqual(self.m.snapshot()['revision'],2)

    def test_no_refutation(self):
        self.docs=batch(A,B,NEW,deny=False)
        self.assertEqual(self.row()['reason'],'no-explicit-refutation')

    def test_reverse(self):
        self.docs=batch(B,A,OLD,NEW)
        self.assertEqual(self.row()['reason'],'no-active-link')

    def test_expired(self):
        self.assertEqual(self.row('2026-04-02')['reason'],'no-active-link')

    def test_weak(self):
        self.docs.pop()
        self.assertEqual(self.row()['reason'],'weak-refutation')

    def test_family(self):
        self.docs[1]['family']='sq'
        self.assertEqual(self.row()['reason'],'weak-refutation')

    def test_copied_alternative(self):
        self.docs[1]['text']='Orders do not require storage. Orders support storage.'
        self.docs[0]=dict(self.docs[0],language='en',text='Orders do not need storage. Orders support storage.')
        self.assertEqual(self.row()['reason'],'insufficient-joint-evidence')

    def test_disjoint(self):
        self.docs=batch(A,B,OLD)+[dict(d,id='x'+d['id'],family='x'+d['family'])
                                 for d in batch(A,B,NEW,deny=False)]
        self.assertEqual(self.row()['reason'],'insufficient-joint-evidence')

    def test_unmatched(self):
        self.docs[1]['text']+=' Maybe.'
        self.assertEqual(self.row()['reason'],'unmatched-text')

    def test_denial_of_new(self):
        self.docs[1]['text']+=' Orders do not support storage.'
        self.assertEqual(self.row()['reason'],'contradiction')

    def test_disputed_old(self):
        self.docs[1]['text']+=' Orders need storage.'
        self.assertEqual(self.row()['reason'],'contradiction')

    def test_two_alternatives(self):
        self.docs[1]['text']+=' Orders are related to storage.'
        self.assertEqual(self.row()['reason'],'ambiguous-alternative')

    def test_no_confirmation(self):
        with self.assertRaises(ValueError):
            self.m.resolve(self.docs,self.report,REPLACE,day=DAY)

    def test_wrong_action(self):
        with self.assertRaises(ValueError):
            self.apply([dict(index=0,action='retire')])

    def test_invalid_decisions(self):
        for d in [[],REPLACE*2,[{}],[dict(index=True,action='replace')],[dict(index=-1,action='replace')]]:
            with self.assertRaises(ValueError):
                self.apply(d)
        self.assertEqual(self.m.snapshot()['revision'],2)

    def test_report_tampering(self):
        self.report['reviews'][0]['after']['weight']=99
        with self.assertRaises(ValueError):
            self.apply()

    def test_changed_text(self):
        self.docs[1]['text']+=' '
        with self.assertRaises(ValueError):
            self.apply()

    def test_new_day(self):
        with self.assertRaises(ValueError):
            self.apply(day='2026-01-02')

    def test_new_revision(self):
        self.m.links([edge(B,A)],2,confirmed=True,day=DAY)
        with self.assertRaises(ValueError):
            self.apply()

    def test_isolation(self):
        for user,project in [('alice','other'),('bob','app')]:
            with RevisionMemory(self.path,user,project,'writer') as m:
                self.seed(m)
                with self.assertRaises(ValueError):
                    m.resolve(self.docs,self.report,REPLACE,confirmed=True,day=DAY)

    def test_hold_cannot_retire(self):
        self.docs.pop()
        self.report=self.m.review(self.docs,day=DAY)
        with self.assertRaises(ValueError):
            self.apply([dict(index=0,action='retire')])

    def test_mixed_rollback(self):
        self.docs[1]['text']+=' Payments require storage.'
        self.report=self.m.review(self.docs,day=DAY)
        with self.assertRaises(ValueError):
            self.apply(REPLACE+[dict(index=1,action='retire')])
        self.assertEqual(self.m.snapshot()['revision'],2)
        self.assertEqual(self.apply(),3)

    def test_mixed_commit(self):
        self.m.links([edge('feature/payments',B,80,OLD)],2,confirmed=True,day=DAY)
        for d,extra in zip(self.docs,batch('feature/payments',B,OLD)):
            d['text']+=' '+extra['text']
        self.report=self.m.review(self.docs,day=DAY)
        self.assertEqual(self.apply(REPLACE+[dict(index=1,action='retire')]),4)
        self.assertEqual(len(self.m.retrieve('payments',day=DAY)['hits']),1)

    def test_concurrent(self):
        gate=Barrier(2)
        def attempt(session):
            with RevisionMemory(self.path,'alice','app',session) as m:
                gate.wait(timeout=5)
                try:
                    m.resolve(self.docs,self.report,REPLACE,confirmed=True,day=DAY)
                    return True
                except ValueError:
                    return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(attempt,['first','second'])),1)
        self.assertEqual(self.m.snapshot()['revision'],3)
