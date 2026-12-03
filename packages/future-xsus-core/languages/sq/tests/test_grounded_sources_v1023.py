import hashlib
import json
import unittest
import numpy as np

from languages.sq.models.checkpoint_v1017 import load
from languages.sq.training.experiment_v1021 import ROOT
from languages.grounded_sources_v1023 import load_sources,feature_matrix,restore,extract
from languages.grounded_sources_experiment_v1023 import datasets


class AlbanianMultiSourceTests(unittest.TestCase):
    def test_source_disjoint_splits(self):
        train,val,suites=datasets(ROOT,'sq'); self.assertEqual((len(train),len(val),len(suites['multi_source'])),(24,8,6))
        model,tok=load(ROOT/'evaluation/v1021-sq-experimental.npz')
        sources=['Çmimi është 15 euro.','Është e hënë.']; evidence,x=feature_matrix(model,tok,sources,'Sa është çmimi?')
        self.assertEqual(x.shape[1],137)
        self.assertTrue(all(sources[s.source_index][s.start:s.end]==s.text for s in evidence[1:]))

    def test_head_isolation_and_null(self):
        path=ROOT/'evaluation/v1023-sources-experimental.json'; base=ROOT/'evaluation/v1021-sq-experimental.npz'
        model,tok=load(base); digest=hashlib.sha256(base.read_bytes()).hexdigest(); report=json.loads((ROOT/'evaluation/v1023-sources-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['head_sha256']); w=restore(path,'sq',digest,model.width)
        lexical=ROOT/'evaluation/v1023-lexical-experimental.json'
        self.assertEqual(hashlib.sha256(lexical.read_bytes()).hexdigest(),report['lexical_head_sha256'])
        self.assertTrue(np.all(restore(lexical,'sq',digest,model.width)[9:]==0))
        with self.assertRaises(ValueError): restore(path,'en',digest,model.width)
        row=load_sources(ROOT,'sq')[2][0]; result=extract(model,tok,np.zeros_like(w),row['sources'],row['question'])
        self.assertTrue(result['abstained']); self.assertIsNone(result['answer']); self.assertFalse(result['production_authorized'])


if __name__=='__main__': unittest.main()
