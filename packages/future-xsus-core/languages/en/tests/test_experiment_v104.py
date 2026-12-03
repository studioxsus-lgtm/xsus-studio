import importlib.util
import tempfile
from pathlib import Path
import unittest

HAS_NUMPY=importlib.util.find_spec('numpy') is not None
if HAS_NUMPY:
    from languages.en.models.transformer_v10 import TransformerV10
    from languages.en.text.tokenizer import BytePairTokenizer,BOS,EOS
    from languages.en.training.experiment_v104 import pretraining_rows,load_prose,fit


@unittest.skipUnless(HAS_NUMPY,'optional NumPy training backend')
class PretrainingV104Tests(unittest.TestCase):
    def test_chunk_targets_cover_document_once(self):
        tok=BytePairTokenizer()
        rows=pretraining_rows(tok,['abcdefghij'],4)
        self.assertEqual([token for _,targets,_ in rows for token in targets],tok.encode('abcdefghij')+[EOS])
        self.assertEqual(rows[0][0][0],BOS)
        self.assertTrue(all(all(mask) and len(x)<=4 for x,_,mask in rows))

    def test_duplicate_prose_rejected(self):
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/'prose.jsonl'
            path.write_text('{"id":"a","text":"Hello."}\n{"id":"b","text":"hello."}\n')
            with self.assertRaises(ValueError):
                load_prose(path)

    def test_pretraining_changes_weights_and_tracks_validation(self):
        tok=BytePairTokenizer()
        model=TransformerV10(tok.vocab_size,context=16,width=8,ff=16,heads=2)
        train=pretraining_rows(tok,['hello world'],model.context)
        result=fit(model,train,train.copy(),epochs=3)
        self.assertEqual(result['training_updates'],3)
        self.assertLess(min(e['validation_loss'] for e in result['epochs']),result['initial']['validation_loss'])
