import hashlib
import json
import unittest
import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.training.experiment_v1021 import ROOT
from languages.claim_verification_v1024 import load_data,prepare,train,evaluate,restore,verify,LABELS


class ClaimEnglishTests(unittest.TestCase):
    def test_group_disjoint_and_balanced(self):
        parts=load_data(ROOT,'en'); self.assertEqual(tuple(map(len,parts)),(18,6,9))
        for rows in parts:
            self.assertEqual(len(set(r['source'] for r in rows)),len(rows)//3)
            self.assertEqual({r['label'] for r in rows},set(LABELS))
        self.assertFalse({r['source'] for r in parts[0]}&{r['source'] for r in parts[2]})

    def test_training_and_ablation(self):
        model,tok,_=TransformerV10.load(ROOT/'evaluation/v1021-en-experimental.npz'); tr,val,test=load_data(ROOT,'en')
        tr,val,test=(prepare(model,tok,s,'en') for s in (tr,val,test))
        w,report=train(tr,val,lexical=True,epochs=2)
        self.assertTrue(np.all(w[10:]==0)); self.assertEqual(report['updates'],2)
        self.assertEqual(evaluate(test,np.zeros_like(w))['correct'],3)

    def test_checkpoint_and_no_truth_claim(self):
        base=ROOT/'evaluation/v1021-en-experimental.npz'; path=ROOT/'evaluation/v1024-claim-experimental.json'; model,tok,_=TransformerV10.load(base)
        digest=hashlib.sha256(base.read_bytes()).hexdigest(); report=json.loads((ROOT/'evaluation/v1024-claim-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['head_sha256']); w=restore(path,'en',digest,model.width)
        with self.assertRaises(ValueError): restore(path,'sq',digest,model.width)
        row=load_data(ROOT,'en')[2][0]; result=verify(model,tok,w,row['source'],row['claim'],'en')
        self.assertIn(result['prediction'],LABELS); self.assertFalse(result['factual_truth_verified']); self.assertFalse(result['production_authorized'])


if __name__=='__main__': unittest.main()
