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
from semantic_followup_data import build,DIR,COUNTS
from semantic_followup import concept_vector,eligibility,fit,calibrate,save,load,predict,N_EXTRA,PAT,SEEDS
from semantic_generalization import CLASSES,apply,metrics

class FollowupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.parts,cls.audit=build()
    def test_pinned_audit(self):self.assertEqual(self.audit,json.loads((DIR/'followup-audit.json').read_text()))
    def test_fresh_splits(self):
        self.assertEqual({k:len(v) for k,v in self.parts.items()},COUNTS);self.assertEqual({r['style'] for r in self.parts['challenge']},{8,9});self.assertTrue(all('labels' not in r for r in self.parts['challenge']))
    def test_cross_language_concepts(self):
        i=list(PAT).index('storage')*5
        for s in ('Storage code Xabcdefgh V123456','Kodi i ruajtjes Xabcdefgh V123456','Code de stockage Xabcdefgh V123456'):
            self.assertEqual(concept_vector(s)[i],1.)
        self.assertEqual(len(concept_vector(s)),N_EXTRA)
    def test_shape_eligibility(self):
        self.assertEqual(eligibility('Xabcdefgh works at Xijklmnop.',False),('assignf','assignr'))
        self.assertIn('ignore',eligibility('Xabcdefgh never received V123456.',False))
        self.assertEqual(eligibility('Which code?',True),())
    def test_reject_test_fit(self):
        with self.assertRaises(ValueError):fit(self.parts['challenge'],'concept',17)
        with self.assertRaises(ValueError):calibrate(self.parts['challenge'],[])
    def test_fit_roundtrip_and_reject_wrong_checksum(self):
        rows=self.parts['train'][:240];m=fit(rows,'concept',17)
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'concept-17.npz';meta=save(p,m);other=load(p,meta);np.testing.assert_array_equal(m['coef'],other['coef'])
            with self.assertRaises(ValueError):load(p,{**meta,'sha256':'0'*64})
            pred=predict([other],self.parts['challenge'][:4])
            for r,x in zip(self.parts['challenge'][:4],pred):
                if x['answer']:self.assertEqual(r['passage'][x['start']:x['end']],x['answer'])
    def test_invalid_shapes_abstain(self):
        m=fit(self.parts['train'][:240],'shape',17)
        self.assertIsNone(predict([m],[dict(passage='This is an ordinary sentence.',question='What is it?')])[0]['answer'])
if __name__=='__main__':unittest.main()
