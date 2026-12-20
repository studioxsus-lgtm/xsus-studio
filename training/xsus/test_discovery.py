import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from tempfile import TemporaryDirectory
from pathlib import Path
from copy import deepcopy
from association_study import FACTS,DAY,edge
from discovery_model import DiscoveryMemory,collect,extract

A='feature/orders'
B='Storage'


def doc(i,text,language='en',family=None):
    return dict(id=str(i),family=family or str(i),language=language,text=text)


class DiscoveryTests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'test.sqlite'
        self.m=DiscoveryMemory(self.path,'alice','app','first')
        self.addCleanup(self.m.close)
        self.m.commit(FACTS,0,confirmed=True,day=DAY)
        self.docs=[doc(1,'Orders require storage.'),doc(2,'Les commandes nécessitent le stockage.','fr')]
        self.r=self.m.discover(self.docs,day=DAY)

    def candidate(self,*extra,day=DAY):
        return self.m.discover(self.docs+list(extra),day=day)['candidates'][0]

    def approve(self,indices=None,**kw):
        return self.m.approve(self.docs,self.r,[0] if indices is None else indices,confirmed=True,day=DAY,**kw)

    def test_read_only(self):
        self.assertEqual(self.m.snapshot()['revision'],1)
        self.assertEqual(self.candidate()['weight'],70)

    def test_inverse(self):
        c=extract('Storage is required by orders.','en')
        self.assertEqual((c['source'],c['target'],c['inverse']),(A,B,True))

    def test_albanian(self):
        self.assertTrue(extract('Porositë nuk kërkojnë ruajtjen e të dhënave.','sq')['negative'])

    def test_french(self):
        self.assertTrue(extract('La langue n’est pas liée aux commandes.','fr')['negative'])

    def test_unsupported(self):
        for s in ('If orders require storage.', 'Orders require storage?', 'Orders might require storage.',
                  'Orders require orders.', 'Orders require storage unless offline.'):
            self.assertIsNone(extract(s,'en'))

    def test_unmatched_blocks(self):
        self.assertEqual(self.candidate(doc(3,'This may be wrong.'))['status'],'unmatched-review')

    def test_bounds(self):
        for batch in ([],[doc(1,' ')],[doc(1,'a'*1501)],[doc(1,'A. '*17)],
                      [doc(i,'A.') for i in range(33)],[doc(1,'Text','de')],self.docs*2):
            with self.assertRaises(ValueError):
                collect(batch)

    def test_clone(self):
        self.assertEqual(self.candidate(doc(3,'ORDERS   require STORAGE'))['support'],2)

    def test_family(self):
        self.docs[1]['family']='1'
        self.assertEqual(self.candidate()['status'],'insufficient-evidence')

    def test_matching(self):
        self.docs[1]['family']='1'
        self.assertEqual(self.candidate(doc(3,'Orders require storage.'))['support'],2)

    def test_cap(self):
        self.assertEqual(self.candidate(doc(3,'Orders need storage.'),doc(4,'Orders depend on storage.'))['weight'],90)

    def test_conflict(self):
        self.assertEqual(self.candidate(doc(3,'Orders do not require storage.'))['status'],'contradiction')

    def test_pure_negative(self):
        self.docs=[]
        self.assertEqual(self.candidate(doc(3,'Orders do not require storage.'))['status'],'negative-only')

    def test_expiry(self):
        self.assertEqual(self.candidate(day='2026-04-02')['status'],'inactive-endpoint')

    def test_absent(self):
        self.docs=[]
        self.assertEqual(self.candidate(doc(3,'Tasks require storage.'))['status'],'inactive-endpoint')

    def test_competing_labels(self):
        self.assertEqual(self.candidate(doc(3,'Orders support storage.'))['status'],'multiple-labels')

    def test_existing(self):
        self.approve()
        self.assertEqual(self.candidate()['status'],'existing')
        self.docs=[]
        self.assertEqual(self.candidate(doc(3,'Orders do not require storage.'))['status'],'disputed-existing')

    def test_replacement(self):
        self.m.links([edge(A,B)],1,confirmed=True,day=DAY)
        self.assertEqual(self.candidate()['status'],'replacement-review')

    def test_confirmation(self):
        with self.assertRaises(ValueError):
            self.m.approve(self.docs,self.r,[0],day=DAY)

    def test_selection(self):
        for selected in ([],[True],[0,0],[1],[-1],'0'):
            with self.assertRaises(ValueError):
                self.approve(selected)

    def test_changed_report(self):
        for key,value in [('weight',90),('support',2.0),('evidence',[])]:
            bad=deepcopy(self.r)
            bad['candidates'][0][key]=value
            with self.assertRaises(ValueError):
                self.m.approve(self.docs,bad,[0],confirmed=True,day=DAY)

    def test_changed_input(self):
        self.docs[0]['text']='Orders require storage'
        with self.assertRaises(ValueError):
            self.approve()

    def test_date(self):
        self.assertFalse(self.m.verify_discovery(self.docs,self.r,day='2026-01-02'))

    def test_project(self):
        with DiscoveryMemory(self.path,'alice','other','first') as m:
            m.commit(FACTS,0,confirmed=True,day=DAY)
            self.assertFalse(m.verify_discovery(self.docs,self.r,day=DAY))

    def test_selective(self):
        self.docs.append(doc(3,'Payments support orders.'))
        self.r=self.m.discover(self.docs,day=DAY)
        with self.assertRaises(ValueError):
            self.approve([0,1])
        self.assertEqual(self.m.snapshot()['revision'],1)
        self.approve([0])
        self.assertEqual(len(self.m.retrieve('payments',day=DAY)['hits']),1)

    def test_persistence(self):
        self.approve()
        with DiscoveryMemory(self.path,'alice','app','next') as m:
            self.assertEqual(m.retrieve('orders',day=DAY)['hits'][1]['node'],B)
            self.assertEqual(len(m.retrieve('storage',day=DAY)['hits']),1)
            m.clear(2,confirmed=True)
            self.assertFalse(m.retrieve('orders',day=DAY)['hits'])

    def test_concurrent(self):
        gate=Barrier(2)
        def attempt(session):
            with DiscoveryMemory(self.path,'alice','app',session) as m:
                gate.wait(timeout=5)
                try:
                    m.approve(self.docs,self.r,[0],confirmed=True,day=DAY)
                    return True
                except ValueError:
                    return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(attempt,['one','two'])),1)
        self.assertEqual(self.m.snapshot()['revision'],2)
