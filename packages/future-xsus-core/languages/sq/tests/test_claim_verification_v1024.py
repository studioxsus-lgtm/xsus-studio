import hashlib
import json
import unittest

from languages.sq.models.checkpoint_v1017 import load
from languages.sq.training.experiment_v1021 import ROOT
from languages.claim_verification_v1024 import load_data,prepare,restore,verify,LABELS


class ClaimAlbanianTests(unittest.TestCase):
    def test_data_and_dimensions(self):
        parts=load_data(ROOT,'sq'); self.assertEqual(tuple(map(len,parts)),(18,6,9))
        model,tok=load(ROOT/'evaluation/v1021-sq-experimental.npz'); x,y,_=prepare(model,tok,parts[2],'sq')
        self.assertEqual(x.shape,(9,138)); self.assertEqual(set(y),{0,1,2})

    def test_artifact_and_language_isolation(self):
        base=ROOT/'evaluation/v1021-sq-experimental.npz'; path=ROOT/'evaluation/v1024-claim-experimental.json'; model,tok=load(base)
        digest=hashlib.sha256(base.read_bytes()).hexdigest(); report=json.loads((ROOT/'evaluation/v1024-claim-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['head_sha256']); w=restore(path,'sq',digest,model.width)
        with self.assertRaises(ValueError): restore(path,'en',digest,model.width)
        result=verify(model,tok,w,'Çmimi është 15 euro.','Çmimi është 15 euro.','sq')
        self.assertIn(result['prediction'],LABELS); self.assertFalse(result['confidence_calibrated']); self.assertFalse(result['production_authorized'])


if __name__=='__main__': unittest.main()
