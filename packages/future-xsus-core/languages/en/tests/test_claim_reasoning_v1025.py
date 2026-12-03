import hashlib
import json
import unittest
import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.training.experiment_v1021 import ROOT
from languages.claim_reasoning_experiment_v1025 import datasets
from languages.claim_reasoning_v1025 import normalize_features,calibrate,selective_evaluate,restore,predict


class EnglishReasoningTests(unittest.TestCase):
    def test_separate_calibration(self):
        train,val,cal,suites=datasets(ROOT,'en')
        self.assertEqual((len(train),len(val),len(cal),len(suites['reasoning'])),(30,6,6,9))
        sets=[{r['source'] for r in rows} for rows in (train,val,cal,*suites.values())]
        self.assertTrue(all(not a&b for i,a in enumerate(sets) for b in sets[i+1:]))

    def test_normalization_and_fail_closed_calibration(self):
        x=np.ones((2,14)); z=normalize_features(x,2)
        np.testing.assert_array_equal(x[:,:10],z[:,:10]); np.testing.assert_allclose(np.linalg.norm(z[:,10:12],axis=1),1)
        data=(np.ones((3,1)),np.array([0,1,2]),[{'id':str(i),'label':label} for i,label in enumerate(('supported','contradicted','insufficient'))])
        w=np.zeros((1,3)); policy=calibrate(data,w)
        self.assertIsNone(policy['threshold']); result=selective_evaluate(data,w,policy)
        self.assertEqual(result['accepted'],0); self.assertIsNone(result['selective_accuracy'])
        self.assertAlmostEqual(result['uncalibrated_diagnostics']['brier'],2/3)

    def test_checkpoint_and_human_review(self):
        base=ROOT/'evaluation/v1021-en-experimental.npz'; path=ROOT/'evaluation/v1025-reasoning-experimental.json'; model,tok,_=TransformerV10.load(base)
        digest=hashlib.sha256(base.read_bytes()).hexdigest(); report=json.loads((ROOT/'evaluation/v1025-reasoning-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['head_sha256']); w,policy=restore(path,'en',digest,model.width)
        with self.assertRaises(ValueError): restore(path,'sq',digest,model.width)
        result=predict(model,tok,w,{**policy,'threshold':None},'The room is closed.','The room is open.','en')
        self.assertTrue(result['abstained']); self.assertIsNone(result['prediction']); self.assertFalse(result['production_authorized'])


if __name__=='__main__': unittest.main()
