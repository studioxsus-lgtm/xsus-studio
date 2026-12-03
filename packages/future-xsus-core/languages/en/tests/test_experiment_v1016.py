import json
import unittest
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory

from languages.en.data.preparation.licensed_corpus_v1016 import extract
from languages.en.training.experiment_v1016 import ROOT,datasets
from languages.en.training.experiment_v7 import normalized


class DiverseMicroTests(unittest.TestCase):
    def test_expanded_splits_and_provenance(self):
        docs,val,train,sft_val,suites,integrity=datasets()
        self.assertEqual((len(docs),len(val),len(train),len(sft_val)),(452,142,328,40))
        self.assertEqual(len(set(map(normalized,docs))),len(docs))
        self.assertFalse(set(map(normalized,docs))&set(map(normalized,val)))
        self.assertEqual(integrity['conversation_overlap'],0)
        self.assertEqual(integrity['evaluation_rows_with_shared_target'],0)
        self.assertEqual(len(suites['diverse']),8)

    def test_balanced_instruction_categories(self):
        rows=[json.loads(line) for line in (ROOT/'data/v1016-instructions.jsonl').read_text().splitlines()]
        self.assertEqual(len(set(r['id'] for r in rows)),32)
        self.assertEqual(sorted(Counter(r['category'] for r in rows).values()),[4]*8)

    def test_extraction_requires_two_nonempty_document_splits(self):
        with TemporaryDirectory() as d:
            path=Path(d)/'book/website/communication/blogs'
            path.mkdir(parents=True)
            (path/'sample.md').write_text('A well organized meeting helps the team develop a clear understanding of its shared objectives.')
            with self.assertRaisesRegex(ValueError,'empty split'):
                extract(Path(d),set())


if __name__=='__main__': unittest.main()
