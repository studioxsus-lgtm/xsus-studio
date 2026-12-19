import sqlite3
import subprocess
import sys
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from semantic_memory_model import Memory,StaleRevision,propose,propose_focus


class MemoryTests(unittest.TestCase):
    def setUp(self):
        temp=TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path=Path(temp.name)/'test.sqlite'
        self.m=Memory(self.path,'alice','app','one')
        self.addCleanup(self.m.close)

    def save(self):
        return self.m.commit({'Platform':'IOS','Storage':'Cloud'},0,confirmed=True)

    def test_empty(self):
        self.assertEqual(self.m.snapshot(),{'revision':0,'facts':{}})

    def test_reopen(self):
        before=self.save()
        with Memory(self.path,'alice','app','two') as other:
            self.assertEqual(other.snapshot(),before)
            self.assertEqual(other.recall('platforma')['facts']['Platform']['session'],'one')

    def test_other_process(self):
        self.save()
        result=subprocess.check_output([sys.executable,'-S','-c',
            "import sys; from semantic_memory_model import Memory; print(Memory(sys.argv[1],'alice','app','two').snapshot()['facts']['Platform']['value'])",
            str(self.path)],cwd=Path(__file__).parent,text=True)
        self.assertEqual(result.strip(),'IOS')

    def test_user_project(self):
        self.save()
        for u,p in [('bob','app'),('alice','other')]:
            with Memory(self.path,u,p,'one') as other:
                self.assertEqual(other.snapshot()['facts'],{})

    def test_preview(self):
        old=self.save()
        r=self.m.review({'Storage':'Local'})
        self.assertEqual(r['effective']['Storage'],'Local')
        self.assertEqual(r['conflicts'],{'Storage':{'saved':'Cloud','proposed':'Local'}})
        self.assertEqual(self.m.snapshot(),old)

    def test_explicit(self):
        self.save()
        r=self.m.commit({'Platform':'Web'},1,confirmed=True,replace=True)
        self.assertEqual(r['facts']['Platform']['value'],'Web')
        self.assertEqual(r['facts']['Storage']['revision'],1)

    def test_idempotent(self):
        old=self.save()
        self.assertEqual(self.m.commit({'Storage':'Cloud'},1,confirmed=True),old)

    def test_conflict_atomic(self):
        old=self.save()
        with self.assertRaises(ValueError):
            self.m.commit({'Access':'Team','Platform':'Web'},1,confirmed=True,forget=['Storage'])
        self.assertEqual(self.m.snapshot(),old)

    def test_unconfirmed(self):
        for flag in (1,False,'yes',None):
            with self.assertRaises(ValueError):
                self.m.commit({'Language':'SQ'},0,confirmed=flag)

    def test_stale(self):
        self.save()
        with self.assertRaises(StaleRevision):
            self.m.clear(0,confirmed=True)

    def test_concurrent(self):
        barrier=Barrier(2)
        def writer(value):
            with Memory(self.path,'alice','app',value) as other:
                barrier.wait(timeout=10)
                try:
                    other.commit({'Storage':value},0,confirmed=True)
                    return 'saved'
                except StaleRevision:
                    return 'stale'
        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(writer,['Local','Cloud'])),['saved','stale'])
        self.assertEqual(self.m.snapshot()['revision'],1)

    def test_forget(self):
        self.save()
        self.m.commit({},1,confirmed=True,forget=['Platform'])
        self.assertEqual(set(self.m.snapshot()['facts']),{'Storage'})

    def test_clear(self):
        self.save()
        self.m.clear(1,confirmed=True)
        self.assertEqual(self.m.snapshot(),dict(revision=2,facts={}))
        with self.assertRaises(StaleRevision):
            self.save()

    def test_bad_key(self):
        with self.assertRaises(ValueError):
            self.m.commit({'rawMessage':'text'},0,confirmed=True)

    def test_bad_value(self):
        with self.assertRaises(ValueError):
            self.m.commit({'Platform':'secret'},0,confirmed=True)

    def test_invalid_scope(self):
        for s in ('','a/b','a b','a'*65):
            with self.assertRaises(ValueError):
                Memory(self.path,s,'app','session')

    def test_multilingual(self):
        self.save()
        for q in ('Où sont les données ?','Where is the storage?','Ku ruhen të dhënat?'):
            self.assertEqual(set(self.m.recall(q)['facts']),{'Storage'})

    def test_unknown_topic(self):
        self.save()
        self.assertFalse(self.m.recall('unknown')['facts'])

    def test_propose(self):
        self.assertEqual(propose('Dua aplikacion Android në shqip'),{'Platform':'Android','Language':'SQ'})
        self.assertFalse(self.m.snapshot()['facts'])

    def test_no_guessing(self):
        for x in ('Android or iOS','not Android','maybe Android','app'):
            with self.assertRaises(ValueError):
                propose(x)

    def test_focus(self):
        focus=propose_focus(['Shto porositë dhe klientët pa pagesa'])
        self.assertEqual(focus,{'Focus':['orders','clients']})
        self.m.commit(focus,0,confirmed=True)
        self.assertEqual(self.m.resume('Testoje')['decision'],'clarify')
        self.assertEqual(self.m.resume('Testo të fundit')['intents'][0]['target'],'clients')

    def test_synonym(self):
        self.m.commit({'Focus':['orders','clients']},0,confirmed=True)
        self.assertEqual(self.m.recall('customers')['facts']['Focus']['value'],['clients'])
        self.assertFalse(self.m.recall('alerts')['facts'])

    def test_reset(self):
        self.m.commit({'Focus':['orders']},0,confirmed=True)
        self.m.clear(1,confirmed=True)
        self.assertEqual(self.m.resume('Test it','en')['decision'],'clarify')

    def test_no_removal_focus(self):
        with self.assertRaises(ValueError):
            propose_focus(['Delete orders'])

    def test_rollback(self):
        before=self.save()
        self.m._db.execute("CREATE TRIGGER reject_update BEFORE INSERT ON xsus47_facts BEGIN SELECT RAISE(ABORT,'test'); END")
        with self.assertRaises(sqlite3.IntegrityError):
            self.m.commit({'Access':'Team'},1,confirmed=True,forget=['Storage'])
        self.assertEqual(self.m.snapshot(),before)

    def test_apply_defaults(self):
        from dialogue_study import example
        self.save()
        r=self.m.clarify(example())
        self.assertEqual(r['applied'],{'Platform':'IOS','Storage':'Cloud'})
        self.assertEqual(r['result']['decision'],'stop')

    def test_current_wins(self):
        from dialogue_study import example
        before=self.save()
        brief=example()
        brief['known']['Platform']='Android'
        r=self.m.clarify(brief)
        self.assertEqual(r['conflicts']['Platform'],dict(saved='IOS',current='Android'))
        self.assertEqual(r['applied'],{'Storage':'Cloud'})
        self.assertEqual(self.m.snapshot(),before)
        self.assertEqual(brief['known'],{'Platform':'Android'})

    def test_incompatible_defaults(self):
        from dialogue_study import example
        self.m.commit({'Platform':'Web'},0,confirmed=True)
        r=self.m.clarify(example())
        self.assertEqual(r['skipped'],{'Platform':'Web'})
        self.assertEqual(r['result']['decision'],'ask')
