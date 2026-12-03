import hashlib
import json
import unittest

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.training.experiment_v1021 import ROOT,datasets
from languages.grounded_data_v1021 import load_grounded,instruction,grade_grounded,span


class GroundedEnglishTests(unittest.TestCase):
    def test_source_disjoint_splits(self):
        parts=load_grounded(ROOT,'en')
        self.assertEqual(tuple(map(len,parts)),(12,4,4))
        for rows in parts:
            for row in rows:
                self.assertEqual(span(row['response'],row['source']),row['supported'])
                self.assertIn(row['source'],instruction(row,'en')['prompt'])
        _,_,train,val,_,_,audit=datasets()
        self.assertEqual((len(train),len(val)),(356,48)); self.assertEqual(audit['conversation_overlap'],0)

    def test_span_does_not_certify_correctness(self):
        row=load_grounded(ROOT,'en')[2][0]
        def result(text): return {'output':text,'completed':True,'valid_utf8':True,'nonempty':True}
        wrong=grade_grounded(result('36 atlases'),row)
        self.assertTrue(wrong['source_span']); self.assertFalse(wrong['exact'])
        self.assertTrue(grade_grounded(result('99 dictionaries'),row)['unsupported_numeric_literal'])
        self.assertTrue(grade_grounded(result(row['response']),row)['exact'])

    def test_checkpoint(self):
        path=ROOT/'evaluation/v1021-en-experimental.npz'; report=json.loads((ROOT/'evaluation/v1021-en-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['checkpoint_sha256'])
        model,_,fmt=TransformerV10.load(path)
        self.assertEqual(model.parameter_count,1083268); self.assertFalse(report['production_authorized'])


if __name__=='__main__': unittest.main()
