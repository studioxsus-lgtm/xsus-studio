import hashlib
import json
import unittest
import numpy as np

from languages.sq.models.checkpoint_v1017 import load
from languages.sq.training.experiment_v1021 import ROOT
from languages.grounded_data_v1021 import load_grounded
from languages.grounded_span_v1022 import candidates,prepare,extract,restore


class AlbanianSpanTests(unittest.TestCase):
    def test_unicode_offset_alignment(self):
        source='Çmimi është 15 euro. Është e hënë.'
        spans=candidates(source); self.assertIn('15 euro',[s.text for s in spans])
        self.assertTrue(all(source[s.start:s.end]==s.text for s in spans[1:]))
        model,tok=load(ROOT/'evaluation/v1021-sq-experimental.npz')
        tr,val,test=load_grounded(ROOT,'sq')
        self.assertEqual(len(prepare(model,tok,tr+val+test)),20)

    def test_artifact_and_abstention(self):
        path=ROOT/'evaluation/v1022-span-experimental.json'; checkpoint=ROOT/'evaluation/v1021-sq-experimental.npz'
        model,tok=load(checkpoint); digest=hashlib.sha256(checkpoint.read_bytes()).hexdigest()
        report=json.loads((ROOT/'evaluation/v1022-span-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['head_sha256'])
        weights=restore(path,'sq',digest,model.width)
        with self.assertRaises(ValueError): restore(path,'en',digest,model.width)
        row=load_grounded(ROOT,'sq')[2][0]
        result=extract(model,tok,np.zeros_like(weights),row['source'],row['question'])
        self.assertTrue(result['abstained']); self.assertIsNone(result['answer']); self.assertFalse(result['production_authorized'])


if __name__=='__main__': unittest.main()
