import hashlib
import json
import unittest

from languages.sq.models.checkpoint_v1017 import load
from languages.sq.training.experiment_v1019 import ROOT,datasets,structured_check


class AlbanianRehearsalTests(unittest.TestCase):
    def test_splits(self):
        prose,pval,train,val,suites=datasets()
        self.assertEqual((len(prose),len(pval),len(train),len(val),len(suites['v1019'])),(32,24,64,12,4))

    def test_strict_json(self):
        rows=[{'id':'x','category':'structured','response':'{"a":1}'}]
        for output in ('{"a":1,"a":1}','{"a":NaN}'):
            self.assertEqual(structured_check({'details':[{'id':'x','output':output}]},rows)['valid_json'],0)
        self.assertEqual(structured_check({'details':[{'id':'x','output':'{"a":true}'}]},rows)['exact_structure'],0)
        self.assertEqual(structured_check({'details':[{'id':'x','output':'{"a":1}'}]},rows)['exact_structure'],1)

    def test_checkpoint(self):
        path=ROOT/'evaluation/v1019-sq-experimental.npz'; report=json.loads((ROOT/'evaluation/v1019-sq-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['checkpoint_sha256'])
        model,tok=load(path)
        self.assertEqual(model.parameter_count,164996); self.assertFalse(report['production_authorized']); self.assertFalse(report['english_weights_used'])


if __name__=='__main__': unittest.main()
