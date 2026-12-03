import hashlib
import json
import unittest

from languages.sq.models.checkpoint_v1017 import load
from languages.sq.training.experiment_v1021 import ROOT,datasets
from languages.grounded_data_v1021 import load_grounded,instruction,grade_grounded


class GroundedAlbanianTests(unittest.TestCase):
    def test_source_isolation(self):
        parts=load_grounded(ROOT,'sq')
        self.assertEqual(tuple(map(len,parts)),(12,4,4))
        for row in parts[2]:
            self.assertIn('Burimi:',instruction(row,'sq')['prompt']); self.assertTrue(row['id'].startswith('sq21'))
        _,_,train,val,_,_=datasets(); self.assertEqual((len(train),len(val)),(76,16))

    def test_unknown_answer_and_numeric_mismatch(self):
        row=load_grounded(ROOT,'sq')[2][2]
        result={'output':row['response'],'completed':True,'valid_utf8':True,'nonempty':True}
        self.assertTrue(grade_grounded(result,row)['correct_abstention'])
        result['output']='20 euro'
        grade=grade_grounded(result,row)
        self.assertFalse(grade['correct_abstention']); self.assertTrue(grade['unsupported_numeric_literal'])

    def test_checkpoint(self):
        path=ROOT/'evaluation/v1021-sq-experimental.npz'; report=json.loads((ROOT/'evaluation/v1021-sq-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['checkpoint_sha256'])
        model,_=load(path)
        self.assertEqual(model.parameter_count,164996); self.assertFalse(report['production_authorized']); self.assertFalse(report['english_weights_used'])


if __name__=='__main__': unittest.main()
