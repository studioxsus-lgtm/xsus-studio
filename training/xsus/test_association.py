import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from association_model import AssociationMemory
from association_study import edge,FACTS,DAY
from semantic_memory_model import Memory,StaleRevision

A='feature/orders'
B='feature/clients'
C='Storage'
D='Language'
DUE='2026-04-01'


class GraphTests(unittest.TestCase):
    def setUp(self):
        temp=TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path=Path(temp.name)/'test.sqlite'
        self.m=AssociationMemory(self.path,'alice','app','first')
        self.addCleanup(self.m.close)
        self.m.commit(FACTS,0,confirmed=True,day=DAY)

    def save(self,*links):
        return self.m.links(list(links),1,confirmed=True,day=DAY)

    def query(self,text='orders',**kw):
        r=self.m.retrieve(text,day=DAY,**kw)
        self.assertTrue(self.m.verify(text,r,day=DAY,**kw))
        return r

    def nodes(self,*args,**kw):
        return [r['node'] for r in self.query(*args,**kw)['hits']]

    def test_stronger_chain(self):
        self.save(edge(A,B,80),edge(B,C,90,'supports'),edge(A,C,50))
        hit=self.query()['hits'][-1]
        self.assertEqual(hit['path'],[A,B,C])
        self.assertEqual(hit['strength'],'18/25')
        self.assertEqual(hit['evidence'][1]['relation'],'supports')

    def test_shortest_tie(self):
        self.save(edge(A,B,100),edge(B,C,80),edge(A,C,80))
        self.assertEqual(next(x for x in self.query()['hits'] if x['node']==C)['path'],[A,C])

    def test_lex_tie(self):
        self.save(edge(A,B),edge(B,C),edge(A,D),edge(D,C))
        self.assertEqual(self.query()['hits'][-1]['path'],[A,min(B,D),C])

    def test_direction(self):
        self.save(edge(A,B))
        self.assertEqual(self.nodes('clients'),[B])

    def test_depth(self):
        self.save(edge(A,B),edge(B,C),edge(C,D))
        self.assertEqual(self.nodes(hops=0),[A])
        self.assertEqual(self.nodes(hops=1),[A,B])
        self.assertEqual(self.nodes(hops=3),[A,B,C,D])

    def test_cycle(self):
        self.save(edge(A,B,100),edge(B,A,100))
        self.assertEqual(self.nodes(hops=3),[A,B])

    def test_multiple_seeds(self):
        self.save(edge(A,C))
        self.assertEqual(set(self.nodes('orders clients',limit=2)),{A,B})

    def test_unknown(self):
        self.assertEqual(self.nodes('unrelatedtopic'),[])

    def test_languages(self):
        self.save(edge(A,B))
        for term in ('porositë','orders','commandes'):
            self.assertEqual(self.nodes(term),[A,B])

    def test_reopen(self):
        self.save(edge(A,B))
        with AssociationMemory(self.path,'alice','app','second') as m:
            self.assertEqual(m.retrieve('orders',day=DAY)['hits'][1]['evidence'][0]['session'],'first')

    def test_isolation(self):
        self.save(edge(A,B))
        for u,p in [('bob','app'),('alice','web')]:
            with AssociationMemory(self.path,u,p,'first') as m:
                m.commit(FACTS,0,confirmed=True,day=DAY)
                self.assertEqual(len(m.retrieve('orders',day=DAY)['hits']),1)

    def test_expiration(self):
        self.save(edge(A,B))
        self.assertFalse(self.m.retrieve('orders',day=DUE)['hits'])

    def test_expired_edge(self):
        self.save(edge(A,B))
        self.m.commit(FACTS,2,confirmed=True,day=DUE)
        self.assertEqual(len(self.m.retrieve('orders',day=DUE)['hits']),1)
        self.m.links([edge(A,B)],3,confirmed=True,day=DUE)
        self.assertEqual(len(self.m.retrieve('orders',day=DUE)['hits']),2)

    def test_stale_intermediate(self):
        self.save(edge(A,C),edge(C,D))
        self.m.commit({'Focus':FACTS['Focus'],'Language':'SQ'},2,confirmed=True,day='2026-03-30')
        self.m.links([edge(A,C),edge(C,D)],3,confirmed=True,day='2026-03-30')
        self.assertEqual(len(self.m.retrieve('orders',day=DUE)['hits']),1)

    def test_replace_fact(self):
        self.save(edge(A,C),edge(C,D))
        self.m.commit({'Storage':'Local'},2,confirmed=True,replace=True,day=DAY)
        self.assertEqual(self.nodes(),[A])
        self.assertEqual(self.nodes('storage'),[C])

    def test_legacy_forget_recreate(self):
        self.save(edge(A,C))
        with Memory(self.path,'alice','app','old') as legacy:
            legacy.commit({},2,confirmed=True,forget=['Storage'])
        self.m.commit({'Storage':'Cloud'},3,confirmed=True,day=DAY)
        self.assertEqual(self.nodes(),[A])

    def test_forget_link(self):
        self.save(edge(A,C))
        self.m.links([edge(A,C,None,None)],2,confirmed=True,day=DAY)
        self.assertEqual(self.nodes(),[A])

    def test_atomic(self):
        with self.assertRaises(ValueError):
            self.save(edge(A,B),edge(B,'missing'))
        self.assertEqual(self.nodes(),[A])
        self.assertEqual(self.m.snapshot()['revision'],1)

    def test_replace_requires_approval(self):
        self.save(edge(A,B))
        with self.assertRaises(ValueError):
            self.m.links([edge(A,B,30)],2,confirmed=True,day=DAY)

    def test_idempotent(self):
        self.save(edge(A,B))
        self.assertEqual(self.m.links([edge(A,B)],2,confirmed=True,day=DAY),2)

    def test_unconfirmed(self):
        with self.assertRaises(ValueError):
            self.m.links([edge(A,B)],1,day=DAY)

    def test_invalid(self):
        for x in (edge(A,A),edge(A,B,0),edge(A,B,True),edge(A,B,101),edge(A,B,50,'fake')):
            with self.assertRaises(ValueError):
                self.save(x)

    def test_limits(self):
        for kw in (dict(hops=4),dict(limit=0),dict(hops=True)):
            with self.assertRaises(ValueError):
                self.query(**kw)

    def test_concurrent(self):
        ready=Barrier(2)
        def writer(dst):
            with AssociationMemory(self.path,'alice','app','worker') as m:
                ready.wait(timeout=10)
                try:
                    m.links([edge(A,dst)],1,confirmed=True,day=DAY)
                    return 'saved'
                except StaleRevision:
                    return 'stale'
        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(writer,[B,C])),['saved','stale'])

    def test_corrupted_path(self):
        self.save(edge(A,B))
        r=self.query()
        r['hits'][1]['path']=[A,D,B]
        self.assertFalse(self.m.verify('orders',r,day=DAY))

    def test_old_graph(self):
        r=self.query()
        self.save(edge(A,B))
        self.assertFalse(self.m.verify('orders',r,day=DAY))

    def test_replay(self):
        self.assertFalse(self.m.verify('clients',self.query(),day=DAY))
