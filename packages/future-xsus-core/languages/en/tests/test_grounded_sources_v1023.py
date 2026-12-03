import hashlib
import json
import unittest
import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.training.experiment_v1021 import ROOT
from languages.grounded_sources_v1023 import load_sources,feature_matrix,evaluate,Evidence,restore,extract
from languages.grounded_sources_experiment_v1023 import datasets


class EnglishMultiSourceTests(unittest.TestCase):
    def test_splits_and_provenance(self):
        parts=load_sources(ROOT,'en'); self.assertEqual(tuple(map(len,parts)),(12,4,6))
        train,val,suites=datasets(ROOT,'en'); self.assertEqual((len(train),len(val),len(suites['legacy'])),(24,8,4))
        model,tok,_=TransformerV10.load(ROOT/'evaluation/v1021-en-experimental.npz')
        row=parts[2][0]; evidence,x=feature_matrix(model,tok,row['sources'],row['question'])
        self.assertEqual(x.shape[1],393)
        self.assertTrue(all(row['sources'][s.source_index][s.start:s.end]==s.text for s in evidence[1:]))
        self.assertEqual(sum(s.source_index<0 for s in evidence),1)

    def test_correct_words_wrong_source_not_correct(self):
        spans=[Evidence(-1,-1,-1,''),Evidence(0,0,3,'Ada'),Evidence(1,0,3,'Ada')]
        result=evaluate([(spans,np.array([[0.],[0.],[1.]]),(1,),'case')],np.array([1.]))
        self.assertEqual(result['exact'],0); self.assertEqual(result['source_correct'],0); self.assertEqual(result['mean_token_f1'],0)

    def test_report_and_head(self):
        path=ROOT/'evaluation/v1023-sources-experimental.json'; base=ROOT/'evaluation/v1021-en-experimental.npz'
        model,tok,_=TransformerV10.load(base); digest=hashlib.sha256(base.read_bytes()).hexdigest()
        report=json.loads((ROOT/'evaluation/v1023-sources-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['head_sha256'])
        w=restore(path,'en',digest,model.width)
        lexical=ROOT/'evaluation/v1023-lexical-experimental.json'
        self.assertEqual(hashlib.sha256(lexical.read_bytes()).hexdigest(),report['lexical_head_sha256'])
        self.assertTrue(np.all(restore(lexical,'en',digest,model.width)[9:]==0))
        with self.assertRaises(ValueError): restore(path,'sq',digest,model.width)
        row=load_sources(ROOT,'en')[2][0]; result=extract(model,tok,w,row['sources'],row['question'])
        if not result['abstained']: self.assertEqual(row['sources'][result['source_index']][result['start']:result['end']],result['answer'])
        self.assertFalse(result['production_authorized'])


if __name__=='__main__': unittest.main()
