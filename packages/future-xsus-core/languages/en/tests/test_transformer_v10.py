import importlib.util
import tempfile
from pathlib import Path
import unittest

HAS_NUMPY=importlib.util.find_spec('numpy') is not None
if HAS_NUMPY:
    import numpy as np
    from languages.en.models.transformer_v10 import TransformerV10,Adam
    from languages.en.training.experiment_v10 import tensors
    from languages.en.text.tokenizer import BytePairTokenizer


@unittest.skipUnless(HAS_NUMPY,'optional NumPy training backend')
class TransformerV10Tests(unittest.TestCase):
    def test_multilayer_causality_gradients_and_roundtrip(self):
        tokenizer=BytePairTokenizer()
        model=TransformerV10(tokenizer.vocab_size,context=8,width=8,ff=16,heads=2,layers=2)
        np.testing.assert_allclose(model.forward([1,2,3,4])[0][:2],model.forward([1,2,9,10])[0][:2],atol=1e-6)
        single=TransformerV10(tokenizer.vocab_size,context=8,width=8,ff=16,heads=2)
        self.assertEqual(model.parameter_count-single.parameter_count,4*8*8+2*8*16)
        x,y,m=[1,2,3],[2,3,4],[False,True,True]
        _,gradient=model.loss_and_gradients(x,y,m)
        self.assertEqual(set(gradient),set(model.params))
        for name,index in [('q',(0,0)),('b1_q',(0,0)),('b1_v',(2,3)),('b1_down',(2,3))]:
            original=model.params[name][index].copy(); eps=.0001
            model.params[name][index]=original+eps
            plus=model.loss_and_gradients(x,y,m,gradients=False)[0]
            model.params[name][index]=original-eps
            minus=model.loss_and_gradients(x,y,m,gradients=False)[0]
            model.params[name][index]=original
            self.assertAlmostEqual(float(gradient[name][index]),(plus-minus)/(2*eps),delta=.01)
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/'multi.npz'; model.save(path,tokenizer,'plain')
            restored,_,_=TransformerV10.load(path)
            self.assertEqual(restored.layers,2)
            np.testing.assert_array_equal(restored.forward(x)[0],model.forward(x)[0])
        with self.assertRaises(ValueError): TransformerV10(16,layers=0)

    def test_multihead_causal_mask_and_gradients(self):
        model=TransformerV10(16,context=8,width=8,ff=16,heads=4)
        left=model.forward([1,2,3,4])[0]
        right=model.forward([1,2,9,10])[0]
        np.testing.assert_allclose(left[:2],right[:2],atol=1e-6)
        x,y,m=[1,2,3],[2,3,4],[False,True,True]
        initial,gradient=model.loss_and_gradients(x,y,m)
        for name,index in [('q',(0,0)),('k',(2,3)),('v',(6,7)),('o',(5,2)),('embedding',(2,0))]:
            original=model.params[name][index].copy(); eps=.0001
            model.params[name][index]=original+eps
            plus=model.loss_and_gradients(x,y,m,gradients=False)[0]
            model.params[name][index]=original-eps
            minus=model.loss_and_gradients(x,y,m,gradients=False)[0]
            model.params[name][index]=original
            self.assertAlmostEqual(float(gradient[name][index]),(plus-minus)/(2*eps),delta=.01)
        optimizer=Adam(model)
        for _ in range(30):
            _,g=model.loss_and_gradients(x,y,m); optimizer.update(model,g,.005)
        self.assertLess(model.loss_and_gradients(x,y,m,gradients=False)[0],initial)

    def test_multihead_checkpoint_and_legacy_compatibility(self):
        tokenizer=BytePairTokenizer()
        multi=TransformerV10(tokenizer.vocab_size,context=8,width=8,ff=16,heads=4)
        single=TransformerV10(tokenizer.vocab_size,context=8,width=8,ff=16)
        self.assertEqual(multi.parameter_count,single.parameter_count)
        with tempfile.TemporaryDirectory() as name:
            for model in (single,multi):
                path=Path(name)/f'model-{model.heads}.npz'
                model.save(path,tokenizer,'plain')
                loaded,restored,fmt=TransformerV10.load(path)
                self.assertEqual(loaded.heads,model.heads)
                self.assertEqual(restored,tokenizer)
                np.testing.assert_array_equal(loaded.forward([1,2,3])[0],model.forward([1,2,3])[0])
        with self.assertRaises(ValueError):
            TransformerV10(16,width=8,heads=3)

    def test_causal_mask(self):
        model=TransformerV10(16,context=8,width=8,ff=16)
        left=model.forward([1,2,3,4])[0]
        right=model.forward([1,2,9,10])[0]
        np.testing.assert_allclose(left[:2],right[:2],atol=1e-6)

    def test_gradient_and_training(self):
        model=TransformerV10(16,context=8,width=8,ff=16)
        x,y,m=[1,2,3],[2,3,4],[False,True,True]
        initial,gradient=model.loss_and_gradients(x,y,m)
        for name,index in [('head',(0,0)),('q',(0,0)),('embedding',(2,0)),('up',(0,0))]:
            original=model.params[name][index].copy(); eps=.0005
            model.params[name][index]=original+eps
            plus=model.loss_and_gradients(x,y,m,gradients=False)[0]
            model.params[name][index]=original-eps
            minus=model.loss_and_gradients(x,y,m,gradients=False)[0]
            model.params[name][index]=original
            self.assertAlmostEqual(float(gradient[name][index]),(plus-minus)/(2*eps),delta=.01)
        optimizer=Adam(model)
        for _ in range(30):
            _,g=model.loss_and_gradients(x,y,m); optimizer.update(model,g,.005)
        self.assertLess(model.loss_and_gradients(x,y,m,gradients=False)[0],initial)

    def test_response_mask_and_checkpoint(self):
        self.assertEqual(tensors([1,2,3],[4,5],3),([2,3,4],[3,4,5],[False,True,True]))
        tokenizer=BytePairTokenizer()
        model=TransformerV10(tokenizer.vocab_size,context=8,width=8,ff=16)
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/'model.npz'
            model.save(path,tokenizer,'plain')
            loaded,restored,fmt=TransformerV10.load(path)
            self.assertEqual(restored,tokenizer)
            self.assertEqual(fmt,'plain')
            self.assertEqual(loaded.parameter_count,model.parameter_count)
            np.testing.assert_array_equal(loaded.forward([1,2,3])[0],model.forward([1,2,3])[0])
