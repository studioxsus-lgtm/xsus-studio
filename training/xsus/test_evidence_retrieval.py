"""Mechanics and fail-closed regression tests for VIII.30 (not benchmark data)."""
import tempfile,unittest
from pathlib import Path
try:
    import numpy as np
    import scipy
    import sklearn
    SCIENTIFIC=True
except ModuleNotFoundError:
    SCIENTIFIC=False
if SCIENTIFIC:
    from evidence_retrieval_model import FactIndex,fit_idf,fit_pairs,corpus,fact_id,FEATURES
    from evidence_retrieval_study import lock,summary,load_sources
    from multilingual_semantic_model import INPUT,LATENT
    from scope_model import safe_save,safe_load,linear_shapes
@unittest.skipUnless(SCIENTIFIC,'Dedicated scientific CPU CI')
class RetrievalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        rnd=np.random.default_rng(830)
        cls.encoder=dict(components=rnd.normal(size=(LATENT,INPUT)).astype(np.float32),maps=np.stack([np.eye(LATENT,dtype=np.float32)]*3))
        cls.rows=[dict(id='q'+str(i),group='g'+str(i),split='train',facts=[f'Plant {i} has purple leaves.',f'Purple leaves contain pigment {i}.'],question=f'What does plant {i} contain?',options=[f'pigment {i}','a stone','a seat','a window']) for i in range(10)]
        cls.idf=fit_idf(cls.rows)
        cls.bank=FactIndex(corpus(cls.rows),cls.encoder,cls.idf)
        cls.head,cls.stats=fit_pairs(cls.bank,cls.rows)
    def test_train_guard(self):
        for fn in (fit_idf,lambda rs:fit_pairs(self.bank,rs)):
            with self.assertRaises(ValueError):fn([{**self.rows[0],'split':'challenge'}])
    def test_pair_training_real_fit(self):
        self.assertGreater(self.stats['positivePairs'],0)
        self.assertGreater(self.stats['trainingPairs'],self.stats['positivePairs'])
        self.assertTrue(np.isfinite(self.head['coef']).all())
        self.assertEqual(self.head['coef'].shape,(FEATURES,))
    def test_deduplicate_and_input_order(self):
        texts=corpus(self.rows)
        a=FactIndex(texts+texts,self.encoder,self.idf)
        b=FactIndex(list(reversed(texts)),self.encoder,self.idf)
        self.assertEqual(a.ids,b.ids);self.assertEqual(len(a.ids),len(texts))
        r=self.rows[0]
        self.assertEqual(a.result(r['question'],r['options'],self.head),b.result(r['question'],r['options'],self.head))
    def test_option_order(self):
        r=self.rows[0]
        a=self.bank.search(r['question'],r['options'])
        b=self.bank.search(r['question'],list(reversed(r['options'])))
        np.testing.assert_array_equal(a['a'],b['a'])
        np.testing.assert_array_equal(a['b'],b['b'])
        np.testing.assert_allclose(a['features'],b['features'],atol=2e-6)
    def test_gold_not_argument(self):
        r=self.rows[0]
        with self.assertRaises(TypeError):self.bank.search(r['question'],r['options'],gold=r['facts'])
    def test_removal(self):
        r=self.rows[0];bad={fact_id(t) for t in r['facts']}
        x=self.bank.result(r['question'],r['options'],self.head,exclude=bad)
        self.assertFalse(any(self.bank.ids[i] in bad for i in x['shortlist']))
        for pair in x['top5']:self.assertFalse(set(self.bank.fact_ids(pair))&bad)
    def test_empty_and_single(self):
        for texts in ([],['A plant has leaves.']):
            self.assertIsNone(FactIndex(texts,self.encoder,self.idf).result('What has leaves?',['plant','chair'],self.head))
    def test_bad_queries(self):
        for q,o in [('', ['a','b']),('test',['a','a']),('test',['a']),('test',['x']*9)]:
            with self.assertRaises(ValueError):self.bank.search(q,o)
    def test_invalid_idf(self):
        for a in (np.ones(5,dtype=np.float32),np.full(INPUT,np.nan,dtype=np.float32)):
            with self.assertRaises(ValueError):FactIndex(['leaf'],self.encoder,a)
    def test_policy_locked_on_calibration(self):
        x=dict(split='calibration',removed=False,jointCorrect=True,gateScore=.9)
        y=dict(split='calibration',removed=True,jointCorrect=False,gateScore=.8)
        self.assertGreater(lock([x],[y]),.8)
        with self.assertRaises(ValueError):lock([{**x,'split':'challenge'}],[y])
    def test_manifest_missing_or_tampered(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            for name in ['train','validation']:(root/(name+'-00000-of-00001.parquet')).write_bytes(b'wrong')
            with self.assertRaises(ValueError):load_sources(root)
    def test_checkpoint_roundtrip(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'retriever.npz';m=safe_save(p,{**self.head,'idf':self.idf})
            h=safe_load(p,m,{**linear_shapes(FEATURES),'idf':(INPUT,)})
            np.testing.assert_array_equal(h.pop('idf'),self.idf)
            r=self.rows[0];self.assertEqual(self.bank.result(r['question'],r['options'],self.head),self.bank.result(r['question'],r['options'],h))
            p.write_bytes(p.read_bytes()+b'x')
            with self.assertRaises(ValueError):safe_load(p,m,{**linear_shapes(FEATURES),'idf':(INPUT,)})
if __name__=='__main__':unittest.main()
