import sqlite3
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from association_study import DAY,edge
from knowledge_integration_model import IntegratedMemory
from knowledge_integration_study import fixture,decisions
from revision_study import batch
from source_trust_study import check

A='feature/orders'
B='Storage'
LANGS=('sq','en')


class IntegrationTests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'db.sqlite'
        self.m=IntegratedMemory(self.path,'alice','app','editor')
        self.addCleanup(self.m.close)
        self.docs=fixture(self.m,A,B,'requires','supports',LANGS)
        self.plan=self.preview()
        self.actions=decisions(self.plan)

    def preview(self):
        return self.m.plan_knowledge(self.docs,day=DAY)

    def apply(self,actions=None):
        return self.m.apply_knowledge(self.docs,self.plan,self.actions if actions is None else actions,
                                      confirmed=True,day=DAY)

    def test_read_only(self):
        self.assertEqual(self.plan,self.preview())
        self.assertEqual(self.m.snapshot()['revision'],5)

    def test_mixed(self):
        self.assertEqual(self.apply(),6)
        self.assertEqual(len(self.m.history()[0]['changes']),3)
        self.assertEqual(self.m.explain(A,B)['action'],'replace')
        self.assertEqual(self.m.explain(B,A)['action'],'retire')

    def test_policy_receipt(self):
        self.apply()
        for row in self.plan['rows']:
            entry=self.m.explain(row['source'],row['target'])['chain'][0]['integration']
            self.assertEqual(entry['reason'],row['reason'])
            self.assertEqual(entry['policy'],self.plan['policy'])
            self.assertEqual(entry['familyCount'],2)

    def test_selective(self):
        self.apply([d for d in self.actions if d['action']=='retire'])
        self.assertEqual(self.m.explain(A,B)['revision'],5)
        self.assertEqual(len(self.m.history()[0]['changes']),1)

    def test_prior_removal(self):
        self.apply()
        self.docs=batch(B,A,'requires',deny=False)
        row=self.preview()['rows'][0]
        self.assertEqual((row['action'],row['reason']),('hold','prior-removal'))

    def test_keep(self):
        self.docs=batch(A,B,'requires',deny=False)
        self.plan=self.preview()
        self.assertEqual(self.plan['rows'][0]['action'],'keep')
        with self.assertRaises(ValueError):
            self.apply(decisions(self.plan))

    def test_wrong_action(self):
        self.actions[-1]['action']='hold'
        with self.assertRaises(ValueError):
            self.apply()
        self.assertEqual(self.m.snapshot()['revision'],5)

    def test_invalid_selection(self):
        for inputs in ([],self.actions*2,[dict(index=True,action='approve')],[{}],
                       [dict(index=5,action='replace')]):
            with self.assertRaises(ValueError):
                self.apply(inputs)

    def test_confirmation(self):
        with self.assertRaises(ValueError):
            self.m.apply_knowledge(self.docs,self.plan,self.actions,day=DAY)

    def test_tampering(self):
        self.plan['rows'][0]['families']['sq']['consistent']=99
        with self.assertRaises(ValueError):
            self.apply()

    def test_changed_text(self):
        self.docs[1]['text']+=' '
        with self.assertRaises(ValueError):
            self.apply()

    def test_day(self):
        with self.assertRaises(ValueError):
            self.m.apply_knowledge(self.docs,self.plan,self.actions,confirmed=True,day='2026-01-02')

    def test_graph_change(self):
        self.m.links([edge(A,B,85,'requires')],5,confirmed=True,replace=True,day=DAY)
        with self.assertRaises(ValueError):
            self.apply()

    def test_trust_change_only(self):
        # A reviewed prior claim affects the other pair even without a graph write.
        original=batch(A,B,'requires',deny=False)
        for d in original:
            d['id']='D'+d['language']
            d['text']+=' '+batch(B,A,'requires',deny=False)[LANGS.index(d['language'])]['text']
        check(self.m,(A,B,5,original),0,False)
        self.assertEqual(self.m.snapshot()['revision'],5)
        with self.assertRaises(ValueError):
            self.apply()
        self.assertIn('adverse-history',[r['reason'] for r in self.preview()['rows']])

    def test_adverse_all(self):
        with IntegratedMemory(self.path,'alice','bad','editor') as m:
            docs=fixture(m,A,B,'requires','supports',LANGS,True)
            plan=m.plan_knowledge(docs,day=DAY)
            self.assertEqual([r['reason'] for r in plan['rows']],['adverse-history']*3)
            with self.assertRaises(ValueError):
                m.apply_knowledge(docs,plan,self.actions,confirmed=True,day=DAY)

    def test_unknown_family(self):
        self.docs[0]['family']='unknown'
        self.assertTrue(all(r['action']=='hold' for r in self.preview()['rows']))

    def test_expired(self):
        plan=self.m.plan_knowledge(self.docs,day='2026-04-02')
        self.assertTrue(all(r['action']=='hold' for r in plan['rows']))

    def test_unmatched(self):
        self.docs[1]['text']+=' Unclear.'
        report=self.preview()
        self.assertTrue(report['unmatched'])
        self.assertTrue(all(r['action']=='hold' for r in report['rows']))

    def test_conflict(self):
        self.docs[1]['text']+=' Orders require storage.'
        self.plan=self.preview()
        self.assertIn('contradiction',[r['reason'] for r in self.plan['rows']])
        with self.assertRaises(ValueError):
            self.apply()
        self.assertEqual(self.m.snapshot()['revision'],5)

    def test_missing_receipt(self):
        self.m._db.execute('DELETE FROM xsus53_receipts WHERE revision=5')
        self.assertEqual(sum(r['reason']=='history-unavailable' for r in self.preview()['rows']),2)

    def test_failure_after_writes(self):
        self.m._db.execute("""CREATE TEMP TRIGGER fail BEFORE UPDATE ON xsus53_receipts
             WHEN NEW.src='feature/orders' BEGIN SELECT RAISE(ABORT,'no space'); END""")
        with self.assertRaises(sqlite3.IntegrityError):
            self.apply()
        self.assertEqual(self.preview(),self.plan)
        self.assertFalse(self.m._db.execute('SELECT * FROM xsus53_receipts WHERE revision=6').fetchall())

    def test_project_and_owner(self):
        for owner,project in [('alice','other'),('bob','app')]:
            with IntegratedMemory(self.path,owner,project,'editor') as m:
                fixture(m,A,B,'requires','supports',LANGS)
                with self.assertRaises(ValueError):
                    m.apply_knowledge(self.docs,self.plan,self.actions,confirmed=True,day=DAY)

    def test_reopen(self):
        with IntegratedMemory(self.path,'alice','app','reviewer') as m:
            self.assertEqual(m.plan_knowledge(self.docs,day=DAY),self.plan)
            m.apply_knowledge(self.docs,self.plan,self.actions,confirmed=True,day=DAY)
        self.assertEqual(self.m.history()[0]['session'],'reviewer')

    def test_recovery(self):
        self.apply()
        self.m.undo(self.m.preview_undo(6,day=DAY),confirmed=True,day=DAY)
        self.assertEqual(self.m._stored()[A,B]['relation'],'requires')
        self.assertEqual(self.m._stored()[B,A]['relation'],'requires')

    def test_clear(self):
        self.apply()
        self.m.clear(6,confirmed=True)
        self.assertFalse(self.m.history())
        self.assertFalse(self.m.trace('Den'))
        self.assertEqual(self.m.source_profile('sq',day=DAY)['tier'],'unknown')

    def test_race(self):
        gate=Barrier(2)
        def attempt(session):
            with IntegratedMemory(self.path,'alice','app',session) as m:
                gate.wait(timeout=5)
                try:
                    m.apply_knowledge(self.docs,self.plan,self.actions,confirmed=True,day=DAY)
                    return True
                except ValueError:
                    return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(attempt,['first','second'])),1)
        self.assertEqual(self.m.snapshot()['revision'],6)
