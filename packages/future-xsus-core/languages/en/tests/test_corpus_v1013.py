import json
import tempfile
from pathlib import Path
import unittest

from languages.en.data.preparation.corpus import parse_example
from languages.en.data.preparation.corpus_v1013 import load_authored,audit_splits,near_duplicate_pairs


class CorpusV1013Tests(unittest.TestCase):
    def test_real_corpus_balanced_and_disjoint(self):
        root=Path(__file__).resolve().parents[1]
        splits=[load_authored(root/name) for name in ('data/v1013-corpus.jsonl','evaluation/v1013-corpus-validation.jsonl','evaluation/v1013-corpus-holdout.jsonl')]
        audit=audit_splits(*splits)
        self.assertEqual([x['rows'] for x in audit],[48,6,8])
        self.assertEqual(set(audit[0]['categories'].values()),{8})
        self.assertFalse(near_duplicate_pairs(tuple(row for examples,_ in splits for row in examples)))
        with self.assertRaises(ValueError): audit_splits(splits[0],splits[0])

    def test_duplicate_and_identifier_screen(self):
        row={'id':'a','category':'writing','prompt':'Write a note.','response':'The note is ready.'}
        with tempfile.TemporaryDirectory() as name:
            path=Path(name)/'data.jsonl'
            path.write_text(json.dumps(row)+'\n'+json.dumps({**row,'id':'b'})+'\n')
            with self.assertRaises(ValueError): load_authored(path)
            path.write_text(json.dumps({**row,'response':'Contact synthetic@example.invalid.'})+'\n')
            with self.assertRaises(ValueError): load_authored(path)

    def test_near_duplicate_diagnostic(self):
        rows=(parse_example({'prompt':'The blue folder is ready.','response':'One'}),
              parse_example({'prompt':'Ready is the blue folder.','response':'Two'}))
        self.assertEqual(near_duplicate_pairs(rows),[(0,1,1.0)])
