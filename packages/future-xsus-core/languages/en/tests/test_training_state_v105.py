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
    def test_accumulation_weighting_and_resume(self):
        rows=[([0,5,6],[5,6,1],[False,True,True]),([0,7,8],[7,8,1],[False,False,True]),([0,9,10],[9,10,1],[True,True,True])]
        def fresh():
            return TrainingState.initialize(TransformerV10(self.tokenizer.vocab_size,context=8,width=8,ff=16,heads=2,layers=2),self.tokenizer,rows,2,accumulate_steps=2)
        full=fresh(); full.advance(rows,2)
        split=fresh(); split.advance(rows,1)
        self.assertEqual(split.optimizer.step,2)
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/'state.npz'; split.save(path)
            resumed=TrainingState.load(path,rows); resumed.advance(rows,2)
            self.assertEqual(resumed.accumulate_steps,2)
            self.assertEqual(resumed.optimizer.step,4)
            for key in full.model.params: np.testing.assert_array_equal(full.model.params[key],resumed.model.params[key])

    def test_accumulated_update_matches_token_weighted_gradient(self):
        rows=[([0,5,6],[5,6,1],[False,True,True]),([0,7,8],[7,8,1],[False,False,True])]
        def fresh():
            return TrainingState.initialize(TransformerV10(self.tokenizer.vocab_size,context=8,width=8,ff=16,heads=2),self.tokenizer,rows,1,accumulate_steps=2)
        actual=fresh(); reference=fresh()
        _,a=reference.model.loss_and_gradients(*rows[0]); _,b=reference.model.loss_and_gradients(*rows[1])
        weighted={key:(2*a[key]+b[key])/3 for key in a}
        reference.optimizer.update(reference.model,weighted,.001)
        actual.advance(rows,1)
        self.assertEqual(actual.optimizer.step,1)
        for key in actual.model.params: np.testing.assert_allclose(actual.model.params[key],reference.model.params[key],atol=1e-7)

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
