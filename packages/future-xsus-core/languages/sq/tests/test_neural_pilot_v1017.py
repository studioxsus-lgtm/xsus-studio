import hashlib
import json
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.sq.models.checkpoint_v1017 import load,save
from languages.sq.training.experiment_v1017 import ROOT,datasets,tokenizer_for,encode,prose_data,norm


class AlbanianPilotTests(unittest.TestCase):
    def test_isolated_corpus_and_tokenizer(self):
        train,val,test=datasets()
        self.assertEqual((len(train),len(val),len(test)),(48,8,8))
        self.assertEqual(sorted(Counter(r['category'] for r in train).values()),[6]*8)
        tokenizer=tokenizer_for(train)
        self.assertEqual(tokenizer.decode(tokenizer.encode('Çështje, mëngjes, ëndërr.')),'Çështje, mëngjes, ëndërr.')
        for row in test:
            self.assertTrue(all(norm(t) in norm(row['response']) for t in row['required']))
        for x,y,mask in encode(tokenizer,train,256):
            self.assertEqual(len(x),len(y)); self.assertTrue(mask[-1]); self.assertFalse(mask[0])

    def test_prose_split(self):
        train,val=prose_data(datasets())
        self.assertEqual((len(train),len(val)),(20,4))
        self.assertFalse(set(map(norm,train))&set(map(norm,val)))

    def test_checkpoint_roundtrip_and_cross_language_rejection(self):
        tokenizer=tokenizer_for(datasets()[0]); model=TransformerV10(tokenizer.vocab_size,context=32,width=16,ff=32,heads=2,layers=2)
        with TemporaryDirectory() as d:
            sq=Path(d)/'sq.npz'; en=Path(d)/'en.npz'
            save(sq,model,tokenizer); restored,tok=load(sq)
            self.assertEqual(tok,tokenizer)
            for name in model.params: np.testing.assert_array_equal(restored.params[name],model.params[name])
            with self.assertRaises(ValueError): TransformerV10.load(sq)
            model.save(en,tokenizer,'plain')
            with self.assertRaisesRegex(ValueError,'Albanian checkpoint'): load(en)

    def test_verified_experimental_artifacts(self):
        for name in ('v1017-sq','v1017-sq-prose'):
            report=json.loads((ROOT/'evaluation'/f'{name}-report.json').read_text())
            checkpoint=ROOT/'evaluation'/f'{name}-experimental.npz'
            self.assertEqual(hashlib.sha256(checkpoint.read_bytes()).hexdigest(),report['checkpoint_sha256'])
            model,tokenizer=load(checkpoint)
            self.assertEqual(model.parameter_count,report['parameters'])
            self.assertEqual(tokenizer.vocab_size,report['vocabulary'])
            self.assertFalse(report['production_authorized'])
            self.assertFalse(report['english_weights_used'])


if __name__=='__main__': unittest.main()
