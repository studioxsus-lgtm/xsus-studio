import copy,json,tempfile,unittest
from pathlib import Path
try:
    import numpy as np
    import scipy
    import sklearn
except ModuleNotFoundError as e:
    raise unittest.SkipTest("Optional relation CPU dependencies; dedicated CI requires them") from e
from grounding_data import require
from relation_data import DIR,load,surface,counts,MODES,LANGS
from relation_cards import build,card_lines,candidate_pairs,RELATIONS
import relation_model as cm
import relation_ud as um
from relation_study import fit_cards,card_scores,predict_card,open_model,save
from scope_study import calibrate
from scope_model import safe_save,safe_load,linear_shapes
from contrast_model import mlp_shapes

class RelationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ud,cls.facts=load();cls.rr,cls.cr=build(cls.facts['train'][:12]+cls.facts['train'][-12:],'train')
        cls.rel=cm.fit_relation(cls.rr);cls.idf=cm.idf_fit(cls.rr)
    def test_pinned_counts(self):
        c=counts(self.ud,self.facts)
        self.assertEqual(c,json.loads((DIR/'provenance.json').read_text())['counts'])
        self.assertEqual(sum(sum(v['sentences'] for v in x.values()) for x in c['ud'].values()),1341)
        self.assertEqual(sum(x['sourceFacts'] for x in c['facts'].values()),743)
    def test_groups_and_entities_isolated(self):
        for i,k in enumerate(MODES):
            for j in MODES[i+1:]:
                self.assertFalse({x['group'] for x in self.ud[k]}&{x['group'] for x in self.ud[j]})
                self.assertFalse({x['id'] for g in self.facts[k] for x in g['entities']}&{x['id'] for g in self.facts[j] for x in g['entities']})
    def test_ud_gold_and_absence(self):
        for rows in self.ud.values():
            by={r['id']:r for r in rows}
            for q in um.queries(rows):
                r=by[q['id'].rsplit(':',2)[0]];p=next(x for x in r['predicates'] if x['head']==q['head'])
                self.assertNotIn(q['role'],p['incomplete'])
                self.assertEqual(bool(q['gold']),q['role'] in p['present'])
                self.assertTrue(all(0<=i<len(surface(q['text'])) for i in q['gold']))
    def test_card_source_value_and_negatives(self):
        from relation_cards import query,STYLE
        for split in MODES:
            gs=self.facts[split];rr,cr=build(gs,split);by={g['group']:g for g in gs}
            for r in cr:
                self.assertIn(r['answer'],[line[1] for line in card_lines(r['passage'])])
                if r['label']:
                    values=[e['facts'][r['relation']][r['language']] for e in by[r['group']]['entities'] if r['relation'] in e['facts'] and any(query(e,r['relation'],r['language'],s)==r['question'] for s in STYLE[split])]
                    self.assertIn(r['answer'],values)
                if r['kind']=='missing-target-evidence':self.assertEqual(r['label'],0)
    def test_same_document_pairs(self):
        pp=candidate_pairs(self.cr);self.assertGreater(len(pp),0)
        for a,b,w in pp:
            p,n=self.cr[a],self.cr[b]
            self.assertEqual((p['queryId'],p['passage']),(n['queryId'],n['passage']))
            self.assertEqual((p['label'],n['label']),(1,0))
    def test_card_malformed(self):
        for s in ('anything','x «a» «b»','x «a»\nmalformed','x'*3001,''):
            self.assertEqual(card_lines(s),[])
    def test_features_do_not_read_gold(self):
        r=self.cr[0];changed={**r,'label':1-r['label'],'relation':'not-a-relation','group':'other','kind':'ignored','language':'xx','source':'fake','split':'challenge'}
        x=cm.CardBank([r,changed],self.rel,self.idf).batch()
        self.assertEqual(x[0].shape,(2,cm.DIM));np.testing.assert_array_equal(x[0][0],x[0][1])
    def test_ud_features_no_annotations(self):
        q=um.queries(self.ud['train'][:1])[0];c=next(i for i in range(len(surface(q['text']))) if i!=q['head'])
        a,b=um.features(q,c);x,y=um.features({**q,'gold':[],'otherRole':[c],'id':'other','group':'other','kind':'other'},c)
        np.testing.assert_array_equal(a,x);self.assertEqual(b,y);self.assertEqual(len(a),um.DIM)
    def test_ud_candidates_all(self):
        qs=um.queries(self.ud['train'][:3]);rows,ranges=um.candidate_rows(qs)
        for q,(a,b) in zip(qs,ranges):
            self.assertEqual(b-a,len(surface(q['text']))-1)
            self.assertEqual({r['candidate'] for r in rows[a:b] if r['label']},set(q['gold']))
    def test_fit_and_calibration_guards(self):
        rr,cr=build(self.facts['calibration'][:1],'calibration')
        with self.assertRaises((ValueError,AssertionError)):cm.fit_relation(rr)
        with self.assertRaises((ValueError,AssertionError)):cm.idf_fit(rr)
        with self.assertRaises((ValueError,AssertionError)):um.fit(um.queries(self.ud['challenge'][:1]))
        with self.assertRaises((ValueError,AssertionError)):calibrate(self.cr,np.zeros(len(self.cr)),np.ones(len(self.cr),bool),'label')
    def test_ud_fit_smoke(self):
        qs=um.queries(self.ud['train'][:8]);m,tr=um.fit(qs)
        self.assertGreater(tr['contrastivePairs'],0)
        r,_=um.candidate_rows(qs[:4]);p=um.scores(m,r)
        self.assertEqual(set(p),set(um.VARIANTS));self.assertTrue(all(np.isfinite(v).all() for v in p.values()))
        out=um.predict((m,{'contrast':{'strict':1.01}}),qs[0]['text'],qs[0]['head'],qs[0]['role'],qs[0]['language'])
        self.assertEqual(out['decision'],'abstain');self.assertFalse(out['productionReady'])
        self.assertIsNone(out['generatedAnswer'])
    def test_safe_checkpoint_and_runtime(self):
        r=self.cr[:100];x,e,l,h=cm.CardBank(r,self.rel,self.idf).batch();y=np.array([v['label'] for v in r]);linear,mlps,_=cm.fit_heads(x,y,candidate_pairs(r));u,_=um.fit(um.queries(self.ud['train'][:5]))
        m=dict(relation=self.rel,idf=self.idf,linear=linear,mlps=mlps);locks=dict(card={'contrastive-binding':{'strict':1.01}},ud={'contrast':{'strict':1.01}})
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);save(p,m,u,locks);loaded=open_model(p)
            a,e=card_scores(m,r);b,f=card_scores(loaded[0],r)
            np.testing.assert_array_equal(e,f)
            for k in a:np.testing.assert_array_equal(a[k],b[k])
            result=predict_card(loaded,r[0]['question'],'not a valid card',r[0]['answer'])
            self.assertEqual(result['decision'],'abstain');self.assertIsNone(result['generatedAnswer'])
            self.assertFalse(result['sourceTruthVerified'])
            data=p/'relation.npz';data.write_bytes(data.read_bytes()+b'x')
            with self.assertRaises((ValueError,AssertionError)):open_model(p)
if __name__=='__main__':unittest.main()
