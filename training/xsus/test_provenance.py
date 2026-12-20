import sqlite3
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from association_study import DAY,FACTS,edge
from revision_study import batch
from history_model import HistoryMemory,RETENTION
from provenance_model import ProvenanceMemory

A='feature/orders'
B='Storage'
C='Language'


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'data.sqlite'
        self.m=ProvenanceMemory(self.path,'alice','app','editor')
        self.addCleanup(self.m.close)
        self.m.commit(FACTS,0,confirmed=True,day=DAY)
        self.docs=batch(A,B,'requires',deny=False)
        self.report=self.m.discover(self.docs,day=DAY)

    def save(self):
        return self.m.approve(self.docs,self.report,[0],confirmed=True,day=DAY)

    def correct(self,new='supports'):
        docs=batch(A,B,'requires',new)
        decisions=[dict(index=0,action='replace' if new else 'retire')]
        self.m.resolve(docs,self.m.review(docs,day=DAY),decisions,confirmed=True,day=DAY)
        return docs

    def test_read_only(self):
        self.assertEqual(self.m.trace('docsq'),[])
        self.assertEqual(self.m.explain(A,B)['action'],'unknown')

    def test_reopen(self):
        self.save()
        with ProvenanceMemory(self.path,'alice','app','reader') as reader:
            r=reader.explain(A,B)['chain'][0]
            self.assertEqual((r['session'],r['action'],r['claims'][0]['yes']),('editor','approve',2))

    def test_localization(self):
        self.save()
        texts={self.m.explain(A,B,language=l)['explanation'] for l in ('sq','en','fr')}
        self.assertEqual(len(texts),3)
        self.assertTrue(all('requires' in t for t in texts))

    def test_direction(self):
        self.save()
        self.assertEqual(self.m.explain(B,A)['action'],'unknown')

    def test_selective(self):
        for d in self.docs:
            d['text']+=' '+('Pagesat kërkojnë qasjen.' if d['language']=='sq' else 'Payments require access.')
        self.report=self.m.discover(self.docs,day=DAY)
        self.assertEqual(len(self.report['candidates']),2)
        self.save()
        self.assertEqual([e['source'] for e in self.m.trace('docen')],[A])

    def test_no_text(self):
        self.save()
        dump=' '.join(self.m._db.iterdump())
        for d in self.docs:
            self.assertNotIn(d['text'],dump)

    def test_mutated_source(self):
        self.save()
        d=self.docs[0]
        for k,v in [('id','other'),('family','other'),('language','en'),('text',d['text']+' ')]:
            self.assertFalse(self.m.verify_document(A,B,2,dict(d,**{k:v})))

    def test_invalid_source(self):
        self.save()
        for d in (None,{},42,dict(self.docs[0],text='')):
            self.assertFalse(self.m.verify_document(A,B,2,d))

    def test_reused_identifier(self):
        self.save()
        docs=self.correct()
        self.assertTrue(self.m.verify_document(A,B,3,docs[0]))
        self.assertFalse(self.m.verify_document(A,B,3,self.docs[0]))
        self.assertTrue(self.m.verify_document(A,B,2,self.docs[0]))
        self.assertEqual([e['revision'] for e in self.m.trace('docen')],[3,3,2])

    def test_joint(self):
        self.save()
        self.correct()
        r=self.m.explain(A,B)['chain'][0]
        self.assertEqual(r['jointFamilies'],['en','sq'])
        self.assertEqual([(c['yes'],c['no']) for c in r['claims']],[(0,2),(2,0)])

    def test_retired(self):
        self.save()
        self.correct(None)
        r=self.m.explain(A,B)
        self.assertEqual(r['action'],'retire')
        self.assertIsNone(r['chain'][0]['after'])

    def test_undo(self):
        self.save()
        self.correct()
        self.m.undo(self.m.preview_undo(3,day=DAY),confirmed=True,day=DAY)
        self.assertEqual([e['revision'] for e in self.m.explain(A,B)['chain']],[4,2])
        self.assertFalse(self.m.verify_document(A,B,4,self.docs[0]))

    def test_redo(self):
        self.save()
        self.correct()
        for rev in (3,4):
            self.m.undo(self.m.preview_undo(rev,day=DAY),confirmed=True,day=DAY)
        self.assertEqual([e['revision'] for e in self.m.explain(A,B)['chain']],[5,3])

    def test_manual(self):
        self.save()
        self.m.links([edge(A,B)],2,confirmed=True,replace=True,day=DAY)
        self.assertEqual(self.m.explain(A,B)['action'],'manual')
        self.assertFalse(self.m.explain(A,B)['chain'][0]['claims'])

    def test_old_writer(self):
        with HistoryMemory(self.path,'alice','app','prior') as m:
            m.links([edge(A,B)],1,confirmed=True,day=DAY)
        self.assertEqual(self.m.explain(A,B)['action'],'unknown')

    def test_scope(self):
        self.save()
        for user,project in [('alice','other'),('bob','app')]:
            with ProvenanceMemory(self.path,user,project,'reader') as m:
                self.assertFalse(m.trace('docen'))
                self.assertFalse(m.verify_document(A,B,2,self.docs[1]))

    def test_rollback(self):
        self.m._db.execute("""CREATE TEMP TRIGGER fail BEFORE UPDATE ON xsus53_receipts
                              BEGIN SELECT RAISE(ABORT,'full'); END""")
        with self.assertRaises(sqlite3.IntegrityError):
            self.save()
        self.assertEqual(self.m.snapshot()['revision'],1)
        self.assertEqual(self.m.history(),[])
        self.assertFalse(self.m.trace('docsq'))

    def test_tamper(self):
        self.report['candidates'][0]['evidence'][0]['family']='fake'
        with self.assertRaises(ValueError):
            self.save()
        self.assertFalse(self.m.trace('docsq'))

    def test_noop(self):
        self.save()
        self.m.links([edge(A,B,70,'requires')],2,confirmed=True,day=DAY)
        self.assertEqual(self.m.explain(A,B)['action'],'approve')

    def test_forget(self):
        self.save()
        self.m.commit({},2,confirmed=True,forget=['Storage'],day=DAY)
        self.assertFalse(self.m.trace('docen'))
        self.assertEqual(self.m.explain(A,B,revision=2)['action'],'unknown')

    def test_replaced_fact(self):
        self.save()
        self.m.commit(dict(Focus=['clients']),2,confirmed=True,replace=True,day=DAY)
        self.assertFalse(self.m.trace('docen'))

    def test_clear(self):
        self.save()
        self.correct()
        self.m.clear(3,confirmed=True)
        self.assertFalse(self.m._db.execute('SELECT * FROM xsus53_receipts').fetchall())

    def test_pruned(self):
        self.save()
        for i in range(RETENTION):
            self.m.links([edge(B,C,50+i%2)],2+i,confirmed=True,replace=True,day=DAY)
        self.assertFalse(self.m.trace('docen'))
        self.assertEqual(self.m.explain(A,B)['missingRevision'],2)

    def test_bad_arguments(self):
        for invalid in [True,-1,2**64,'2']:
            with self.assertRaises(ValueError):
                self.m.explain(A,B,revision=invalid)
        with self.assertRaises(ValueError):
            self.m.trace(' ')
        with self.assertRaises(ValueError):
            self.m.explain(A,B,language='de')

    def test_race(self):
        gate=Barrier(2)
        def attempt(session):
            with ProvenanceMemory(self.path,'alice','app',session) as m:
                gate.wait(timeout=5)
                try:
                    m.approve(self.docs,self.report,[0],confirmed=True,day=DAY)
                    return True
                except ValueError:
                    return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(attempt,['first','second'])),1)
        self.assertEqual(len(self.m.trace('docsq')),1)
