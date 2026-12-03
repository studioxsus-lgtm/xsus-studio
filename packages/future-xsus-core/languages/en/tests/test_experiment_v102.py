import importlib.util
import unittest

HAS_NUMPY=importlib.util.find_spec('numpy') is not None
if HAS_NUMPY:
    from languages.en.data.preparation.corpus import parse_example
    from languages.en.training.experiment_v102 import prepare_split,train_tokenizer
    from languages.en.training.experiment_v7 import audit


@unittest.skipUnless(HAS_NUMPY,'optional NumPy training backend')
class CorpusV102Tests(unittest.TestCase):
    def test_group_split_and_target_cap(self):
        rows=tuple(parse_example({'prompt':f'Prompt {i}-{j}','response':f'Answer group {i}'}) for i in range(12) for j in range(4))
        holdout=(parse_example({'prompt':'Unseen prompt','response':'Answer group 0'}),)
        train,val,clean,groups=prepare_split(rows,holdout,cap=2)
        self.assertEqual(groups,11)
        self.assertEqual(clean,44)
        self.assertEqual(len(train)+len(val),22)
        self.assertEqual(audit(train,val+holdout)['evaluation_rows_with_shared_target'],0)
        self.assertEqual(prepare_split(rows,holdout,cap=2),(train,val,clean,groups))

    def test_tokenizer_training_only_and_roundtrip(self):
        rows=(parse_example({'prompt':'hello hello','response':'world world'}),)
        tokenizer=train_tokenizer(rows,merges=8)
        self.assertEqual(tokenizer,train_tokenizer(rows,merges=8))
        self.assertEqual(tokenizer.decode(tokenizer.encode('Unseen shqip ë')), 'Unseen shqip ë')
        self.assertLessEqual(len(tokenizer.merges),8)

    def test_insufficient_groups_fail(self):
        rows=(parse_example({'prompt':'hello','response':'world'}),)
        with self.assertRaises(ValueError):
            prepare_split(rows,())
