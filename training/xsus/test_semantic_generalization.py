import json
import pathlib
import tempfile
import unittest
try:
    import numpy as np
    import scipy
    import sklearn
except ModuleNotFoundError as e:
    raise unittest.SkipTest("Optional semantic study dependencies are not installed; dedicated CI requires them") from e
from semantic_data import build,validate,DIR,CLASSES,COUNTS,oracle
from semantic_generalization import decode,masked,metrics,calibrate,apply,split_text,train,load,save,features,pair

class SemanticTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.parts,cls.audit=build()
    def test_pinned_audit(self):self.assertEqual(self.audit,json.loads((DIR/'audit.json').read_text()))
    def test_splits(self):
        self.assertEqual({k:len(v) for k,v in self.parts.items()},COUNTS);self.assertEqual(self.parts['train'][0]['split'],'train')
        self.assertNotIn('labels',self.parts['challenge'][0]);self.assertEqual({r['style'] for r in self.parts['challenge']},{5,6})
    def test_duplicate_rejected(self):
        parts={k:list(v) for k,v in self.parts.items()};parts['train'][1]=parts['train'][0]
        with self.assertRaises(ValueError):validate(parts)
    def test_masks_hide_world_values(self):
        a,b='Xabcdefgh has R123456.','Xijklmnop has V987654.'
        self.assertEqual(masked(a),masked(b));self.assertEqual((features([a],'hybrid')!=features([b],'hybrid')).nnz,0)
    def test_no_oracle_for_model(self):
        self.assertEqual(oracle([('key','Xabcdefgh','R123456'),('ignore','Xabcdefgh','V987654')],'qkey','Xabcdefgh'),'R123456')
    def fake(self,texts,labels,agree=True):
        s=np.zeros((len(labels),len(CLASSES)))
        for i,k in enumerate(labels):s[i,CLASSES.index(k)]=.9
        return decode(texts,s,agree)
    def test_conflict_abstains(self):
        r=self.fake(['Xabcdefgh uses R123456.','Xabcdefgh uses V987654.','What code for Xabcdefgh?'],['key','key','qkey'])
        self.assertIsNone(r['answer'])
    def test_negated_distractor(self):
        r=self.fake(['Xabcdefgh uses R123456.','Xabcdefgh does not use V987654.','What code for Xabcdefgh?'],['key','ignore','qkey'])
        self.assertEqual(r['answer'],'R123456')
    def test_reverse_bridge(self):
        r=self.fake(['Xijklmnop serves Xabcdefgh.','Xijklmnop has label R123456.','Which label for Xabcdefgh?'],['assignr','label','qbridge'])
        self.assertEqual(r['answer'],'R123456');self.assertEqual(r['evidence'],[0,1])
    def test_disagreement_abstains(self):
        self.assertIsNone(self.fake(['Xabcdefgh uses R123456.','What code for Xabcdefgh?'],['key','qkey'],False)['answer'])
    def test_threshold_abstains_and_removes_spans(self):
        r=apply([dict(answer='R123456',confidence=.4,start=1,end=8,evidence=[0],reason='graph-supported')],.5)[0]
        self.assertIsNone(r['start']);self.assertEqual(r['evidence'],[])
    def test_reject_fit_on_test(self):
        with self.assertRaises(ValueError):train(self.parts['challenge'],'word',17)
        with self.assertRaises(ValueError):calibrate(self.parts['challenge'],[])
    def test_policy_bound(self):
        rows=[dict(id=f'v7-calibration-{i}',split='calibration',answer='R123456' if i==0 else None) for i in range(4)]
        pred=[dict(id=r['id'],answer='R123456',confidence=.99 if i==0 else .30,start=0,end=7,evidence=[0]) for i,r in enumerate(rows)]
        t,_=calibrate(rows,pred);self.assertEqual(metrics(rows,apply(pred,t))['wrongAnswers'],0)
    def test_pair_metrics_separate_abstention(self):
        rows=[dict(id='a',group='a',answer=None),dict(id='b',group='b',answer='R123456')]
        others=[dict(id='a2',group='a',answer=None),dict(id='b2',group='b',answer='R123456')]
        first=[dict(id='a',answer=None),dict(id='b',answer='R123456')]
        second=[dict(id='a2',answer=None),dict(id='b2',answer=None)]
        result=pair(rows,first,others,second);self.assertEqual(result['bothExact'],1);self.assertEqual(result['bothCorrectAbstained'],1);self.assertEqual(result['bothCorrectAnswered'],0)
    def test_input_bounds(self):
        with self.assertRaises(ValueError):split_text('a'*12001,'?')
    def test_checkpoints_fit_and_tamper(self):
        # Full training classes on the small first-language sample; test actual fit.
        rows=self.parts['train'][:160];m=train(rows,'word',17)
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'word-17.npz';meta=save(p,m);restored=load(p,meta)
            np.testing.assert_array_equal(m['coef'],restored['coef'])
            with p.open('ab') as f:f.write(b'tamper')
            with self.assertRaises(ValueError):load(p,meta)
if __name__=='__main__':unittest.main()
