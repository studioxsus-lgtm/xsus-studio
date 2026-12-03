import json
import hashlib
import unittest

from languages.sq.data.preparation.licensed_corpus_v1018 import key,ALLOWED,EXCLUDE
from languages.sq.models.checkpoint_v1017 import load
from languages.sq.training.experiment_v1017 import ROOT,datasets,tokenizer_for,prose_data
from languages.sq.training.experiment_v1018 import licensed_data,refit_tokenizer


class LicensedPretrainingTests(unittest.TestCase):
    def test_exact_and_word_order_deduplication(self):
        self.assertEqual(key('Fëmijët lexojnë libra.'),key('Libra lexojnë fëmijët!'))
        train,val=licensed_data(datasets())
        self.assertEqual((len(train),len(val)),(1444,156))
        self.assertEqual(len(set(map(key,train+val))),1600)
        self.assertTrue(all(ALLOWED.fullmatch(text) and not EXCLUDE.search(text) for text in train+val))

    def test_experimental_artifact_and_tokenizer_isolation(self):
        path=ROOT/'evaluation/v1018-sq-experimental.npz'
        report=json.loads((ROOT/'evaluation/v1018-sq-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['checkpoint_sha256'])
        model,tokenizer=load(path)
        self.assertEqual(model.parameter_count,report['parameters'])
        self.assertEqual(tokenizer,tokenizer_for(datasets()[0]))
        self.assertFalse(report['production_authorized'])
        self.assertFalse(report['english_weights_used'])

    def test_refitted_tokenizer_artifact(self):
        path=ROOT/'evaluation/v1018-sq-bpe-experimental.npz'
        report=json.loads((ROOT/'evaluation/v1018-sq-bpe-report.json').read_text())
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),report['checkpoint_sha256'])
        model,tokenizer=load(path)
        splits=datasets(); train,_=licensed_data(splits); prose,_=prose_data(splits)
        self.assertEqual(tokenizer,refit_tokenizer(splits[0],train,prose,384))
        self.assertEqual(model.parameter_count,report['parameters'])
        self.assertEqual(tokenizer.decode(tokenizer.encode('Çfarë është një ëndërr?')),'Çfarë është një ëndërr?')
        self.assertFalse(report['production_authorized'])


if __name__=='__main__': unittest.main()
