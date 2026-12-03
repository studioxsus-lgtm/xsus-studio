import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import tomllib
import unittest

from languages.en.data.preparation.licensed_corpus_v1014 import paragraphs,excluded_texts
from languages.en.training.experiment_v7 import normalized


class LicensedCorpusV1014Tests(unittest.TestCase):
    def test_pinned_corpus_digests_and_document_split(self):
        root=Path(__file__).resolve().parents[1]
        manifest=tomllib.loads((root/'data/manifests/v1014-style-corpus.toml').read_text())
        rows=[]
        for split in ('train','validation'):
            path=root/f'data/v1014-style-{split}.jsonl'
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),manifest[f'{split}_sha256'])
            rows.append([json.loads(line) for line in path.read_text().splitlines()])
        self.assertEqual([len(s) for s in rows],[1398,102])
        self.assertFalse({r['source_path'] for r in rows[0]}&{r['source_path'] for r in rows[1]})
        self.assertEqual(len({normalized(r['text']) for group in rows for r in group}),1500)
        self.assertFalse({normalized(r['text']) for group in rows for r in group}&excluded_texts())

    def test_only_plain_prose_and_identifier_filter(self):
        text='---\nauthor: name\n---\n# Heading\n\nThis clear paragraph describes a simple process with enough words to pass.\n\n```\nThis code block contains enough words but should never become prose.\n```\n\nContact example@example.invalid for further information about this sample paragraph and its details.'
        result=list(paragraphs(text))
        self.assertEqual(len(result),1)
        self.assertTrue(result[0][1].startswith('This clear paragraph'))

    @unittest.skipUnless(importlib.util.find_spec('numpy') is not None,'optional NumPy training backend')
    def test_int8_archive_roundtrip_and_real_micro_size(self):
        import numpy as np
        from languages.en.models.transformer_v10 import TransformerV10
        from languages.en.models.quantized_v1014 import save_quantized,load_quantized
        from languages.en.text.tokenizer import BytePairTokenizer
        tokenizer=BytePairTokenizer()
        model=TransformerV10(tokenizer.vocab_size,context=8,width=8,ff=16,heads=2,layers=2)
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/'int8.npz'; error=save_quantized(path,model,tokenizer,'plain')
            restored,other,fmt=load_quantized(path)
            self.assertEqual(other,tokenizer); self.assertEqual(fmt,'plain')
            self.assertEqual(restored.parameter_count,model.parameter_count)
            for key in model.params:
                np.testing.assert_allclose(restored.params[key],model.params[key],atol=error+1e-7,rtol=0)
        micro=TransformerV10(388,context=256,width=192,ff=384,heads=6,layers=3)
        self.assertGreaterEqual(micro.parameter_count,1000000)
