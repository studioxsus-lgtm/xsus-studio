import unittest

from languages.en.training.experiment_v1015 import datasets,distinct_prose
from languages.en.training.experiment_v7 import normalized


class ExtendedMicroCorpusTests(unittest.TestCase):
    def test_normalized_deduplication_and_exclusion(self):
        self.assertEqual(distinct_prose(['Hello world','hello world','Keep this'],{normalized('keep this')}),['Hello world'])

    def test_replay_expansion_and_holdout_isolation(self):
        docs,val,train,sft_val,suites,audit=datasets()
        self.assertEqual((len(docs),len(val),len(train),len(sft_val)),(1640,106,296,36))
        self.assertEqual(len({normalized(x) for x in docs}),len(docs))
        self.assertFalse({normalized(x) for x in docs}&{normalized(x) for x in val})
        heldout={normalized(t) for rows in suites.values() for r in rows for t in (r.conversation.text,r.response)}
        self.assertFalse({normalized(x) for x in docs}&heldout)
        self.assertEqual(audit['conversation_overlap'],0)
        self.assertEqual(audit['evaluation_rows_with_shared_target'],0)


if __name__=='__main__':
    unittest.main()
