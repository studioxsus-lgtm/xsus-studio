import importlib.util
import tempfile
from pathlib import Path
import unittest

HAS_NUMPY=importlib.util.find_spec('numpy') is not None
if HAS_NUMPY:
    import numpy as np
    from languages.en.models.transformer_v10 import TransformerV10
    from languages.en.text.tokenizer import BytePairTokenizer
    from languages.en.training.training_state_v105 import TrainingState


@unittest.skipUnless(HAS_NUMPY,'optional NumPy training backend')
class TrainingStateV105Tests(unittest.TestCase):
    def setUp(self):
        self.tokenizer=BytePairTokenizer()
        self.rows=[([0,5,6],[5,6,1],[False,True,True]),([0,7,8],[7,8,1],[False,True,True])]

    def fresh(self):
        return TrainingState.initialize(TransformerV10(self.tokenizer.vocab_size,context=8,width=8,ff=16,heads=2),self.tokenizer,self.rows,4)

    def test_exact_resume_and_optimizer(self):
        full=self.fresh(); full.advance(self.rows,4)
        split=self.fresh(); split.advance(self.rows,2)
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/'state.npz'; split.save(path)
            resumed=TrainingState.load(path,self.rows); resumed.advance(self.rows,4)
            self.assertEqual(full.optimizer.step,resumed.optimizer.step)
            for a,b in [(full.model.params,resumed.model.params),(full.optimizer.m,resumed.optimizer.m),(full.optimizer.v,resumed.optimizer.v)]:
                for key in a: np.testing.assert_array_equal(a[key],b[key])
            with self.assertRaises(FileExistsError): split.save(path)

    def test_corpus_and_progress_mismatch(self):
        state=self.fresh(); state.advance(self.rows,1)
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/'state.npz'; state.save(path)
            with self.assertRaises(ValueError): TrainingState.load(path,list(reversed(self.rows)))
        with self.assertRaises(ValueError): state.advance(self.rows,0)
        with self.assertRaises(ValueError): state.advance(self.rows,5)
