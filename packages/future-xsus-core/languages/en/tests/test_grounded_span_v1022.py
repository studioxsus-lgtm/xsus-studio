import hashlib
import json
import unittest
import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.training.experiment_v1021 import ROOT
from languages.grounded_data_v1021 import load_grounded
from languages.grounded_span_v1022 import candidates,prepare,train,extract,restore,token_f1


class EnglishSpanTests(unittest.TestCase):
    def test_exact_source_offsets_and_boundaries(self):
        source='At 14:30. The room has 19 seats.'
        values=candidates(source)
        self.assertIn('14:30',[s.text for s in values]); self.assertNotIn('14:30. The',[s.text for s in values])
        self.assertTrue(all(source[s.start:s.end]==s.text for s in values[1:]))
        self.assertAlmostEqual(token_f1('19','19 seats'),2/3)

    def test_training_updates_head_without_backbone_mutation(self):
        model,tok,_=TransformerV10.load(ROOT/'evaluation/v1021-en-experimental.npz')
        before={k:v.copy() for k,v in model.params.items()}; tr,val,_=load_grounded(ROOT,'en')
        weights,report=train(prepare(model,tok,tr),prepare(model,tok,val),epochs=2)
        self.assertTrue(np.any(weights)); self.assertEqual(report['updates'],2)
        for k,v in before.items(): np.testing.assert_array_equal(model.params[k],v)

    def test_head_artifact_and_inference(self):
        checkpoint=ROOT/'evaluation/v1021-en-experimental.npz'; model,tok,_=TransformerV10.load(checkpoint)
        digest=hashlib.sha256(checkpoint.read_bytes()).hexdigest(); path=ROOT/'evaluation/v1022-span-experimental.json'
        report=json.loads((ROOT/'evaluation/v1022-span-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['head_sha256'])
        w=restore(path,'en',digest,model.width)
        with self.assertRaises(ValueError): restore(path,'sq',digest,model.width)
        for row in load_grounded(ROOT,'en')[2]:
            result=extract(model,tok,w,row['source'],row['question'])
            if not result['abstained']: self.assertEqual(row['source'][result['evidence_start']:result['evidence_end']],result['answer'])
            self.assertFalse(result['factual_truth_verified']); self.assertFalse(result['production_authorized'])


if __name__=='__main__': unittest.main()
