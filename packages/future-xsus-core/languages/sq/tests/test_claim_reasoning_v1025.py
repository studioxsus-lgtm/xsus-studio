import hashlib
import json
import unittest

from languages.sq.models.checkpoint_v1017 import load
from languages.sq.training.experiment_v1021 import ROOT
from languages.claim_reasoning_experiment_v1025 import datasets
from languages.claim_reasoning_v1025 import restore,predict


class AlbanianReasoningTests(unittest.TestCase):
    def test_splits(self):
        train,val,cal,suites=datasets(ROOT,'sq')
        self.assertEqual((len(train),len(val),len(cal),len(suites['legacy']),len(suites['reasoning'])),(30,6,6,9,9))
        self.assertTrue(all(r['id'].startswith('sq') for r in train+val+cal+suites['reasoning']))

    def test_isolated_artifact(self):
        base=ROOT/'evaluation/v1021-sq-experimental.npz'; path=ROOT/'evaluation/v1025-reasoning-experimental.json'; model,tok=load(base)
        digest=hashlib.sha256(base.read_bytes()).hexdigest(); report=json.loads((ROOT/'evaluation/v1025-reasoning-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['head_sha256']); w,policy=restore(path,'sq',digest,model.width)
        with self.assertRaises(ValueError): restore(path,'en',digest,model.width)
        result=predict(model,tok,w,policy,'Çmimi është 15 euro.','Çmimi është 16 euro.','sq')
        self.assertFalse(result['confidence_calibrated_for_production']); self.assertFalse(result['factual_truth_verified'])


if __name__=='__main__': unittest.main()
