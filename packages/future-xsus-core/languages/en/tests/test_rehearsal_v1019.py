import hashlib
import json
import unittest

import numpy as np
from languages.en.models.transformer_v10 import TransformerV10,Adam
from languages.en.training.experiment_v1019 import ROOT,datasets
from languages.neural_rehearsal_v1019 import fit_rehearsal


class RehearsalTests(unittest.TestCase):
    def test_accumulation_matches_token_weighted_gradient(self):
        model=TransformerV10(16,context=8,width=8,ff=16)
        expected=TransformerV10(16,context=8,width=8,ff=16)
        a=([1,4],[4,2],[True,True]); b=([1,5,6],[5,6,2],[False,True,True])
        _,ga=expected.loss_and_gradients(*a); _,gb=expected.loss_and_gradients(*b)
        Adam(expected).update(expected,{k:(ga[k]+gb[k])/2 for k in ga},.0003)
        report=fit_rehearsal(model,[a],[b],[a],[b],epochs=1,accumulate=4)
        self.assertEqual(report['training_updates'],1)
        for k in model.params: np.testing.assert_allclose(model.params[k],expected.params[k],rtol=1e-5,atol=1e-7)

    def test_english_splits(self):
        prose,pval,train,val,suites,rows,integrity=datasets()
        self.assertEqual((len(prose),len(pval),len(train),len(val),len(suites['v1019'])),(32,24,344,44,4))
        self.assertEqual(integrity['conversation_overlap'],0)
        self.assertEqual(integrity['evaluation_rows_with_shared_target'],0)

    def test_english_checkpoint(self):
        path=ROOT/'evaluation/v1019-en-experimental.npz'; report=json.loads((ROOT/'evaluation/v1019-en-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['checkpoint_sha256'])
        model,tok,fmt=TransformerV10.load(path)
        self.assertEqual(model.parameter_count,1083268); self.assertEqual(fmt,'plain'); self.assertFalse(report['production_authorized'])


if __name__=='__main__': unittest.main()
