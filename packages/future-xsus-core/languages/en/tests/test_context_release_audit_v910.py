import copy
import unittest

from languages.en.evaluation.context_release_audit_v910 import audit,gate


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
