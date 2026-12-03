import copy
import json
import unittest
from unittest.mock import patch

from languages.en.evaluation.context_release_audit_v910 import audit,gate,ROOT
from languages.en.evaluation.context_v9 import load
from languages.en.evaluation.context_rank_v95 import rows
from languages.en.text import context_rank_v9
from languages.en.text.context_rank_v95 import LexicalFirstRanker


class ReleaseAuditV910Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report=audit()

    def test_reproducibility_and_no_release(self):
        self.assertTrue(self.report['gate']['fixture_gate_passed'])
        self.assertFalse(self.report['gate']['v9_complete'])
        self.assertFalse(self.report['gate']['release_authorized'])
        self.assertEqual(self.report['gate']['historical_candidates_rejected'],['9.1','9.5'])
        self.assertEqual(len(self.report['phases']),9)

    def test_digest_mismatch_blocks_fixture_gate(self):
        results=copy.deepcopy(self.report['phases'])
        results['9.9']['checkpoint_reproduced']=False
        self.assertFalse(gate(results)['fixture_gate_passed'])

    def test_incomplete_evidence_rejected(self):
        results=copy.deepcopy(self.report['phases'])
        del results['9.8']
        with self.assertRaises(ValueError):
            gate(results)

    def test_checkpoint_bytes_independent_of_legacy_float_sum(self):
        def legacy_sum(values):
            total=0.0
            for value in values:
                total+=value
            return total

        training=[(r['query'],r['history'],r['relevant']) for r in load(ROOT/'data/v9-context-train.jsonl')]
        # Simulate the pre-3.12 naive float summation algorithm locally too.
        # The published checkpoint bytes, not a tolerance, remain the gate.
        with patch.object(context_rank_v9,'sum',legacy_sum,create=True):
            models=(context_rank_v9.ContextRanker.train(training),
                    LexicalFirstRanker.train(rows(ROOT/'data/v95-context-train.jsonl')))
        for model,name in zip(models,('v9-context-experimental-checkpoint.json',
                                     'v95-context-experimental-checkpoint.json'),strict=True):
            generated=json.dumps(model.checkpoint(),sort_keys=True,separators=(',',':')).encode()
            self.assertEqual(generated,(ROOT/'evaluation'/name).read_bytes())
