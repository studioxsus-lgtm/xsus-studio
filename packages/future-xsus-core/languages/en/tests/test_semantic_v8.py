import json
import unittest

from languages.en.evaluation.semantic_v8 import run
from languages.en.text.understanding.semantic_v8 import ConceptModel, analyze, compare


class SemanticV8Tests(unittest.TestCase):
    def setUp(self):
        self.rows = [('finance', 'loan principal payment'), ('finance', 'loan balance interest'),
                     ('science', 'experiment laboratory pressure'), ('science', 'experiment measures pressure')]
        self.model = ConceptModel.train(self.rows)

    def test_roundtrip_and_abstention(self):
        restored = ConceptModel.restore(json.loads(json.dumps(self.model.checkpoint())))
        self.assertEqual(restored, self.model)
        self.assertEqual(restored.classify('loan payment')['concept'], 'finance')
        self.assertEqual(restored.classify('unfamiliar word')['status'], 'unknown_vocabulary')
        self.assertIsNone(restored.similarity('unknown', 'loan'))

    def test_retrieval(self):
        self.assertEqual(self.model.retrieve('loan', ['laboratory pressure', 'loan balance'])[0][0], 1)

    def test_graph_uses_explicit_evidence(self):
        result = analyze('The user reads the report.', self.model)
        self.assertEqual(result['relationships'][0]['relation'], 'read')
        self.assertFalse(result['world_truth_verified'])
        self.assertFalse(result['production_authorized'])

    def test_checkpoint_invalid(self):
        payload = self.model.checkpoint()
        payload['counts'] = [[-1]]
        with self.assertRaises(ValueError):
            ConceptModel.restore(payload)

    def test_document_and_opposite_polarity(self):
        result = analyze('The user reads the report. The teacher checks the file.', self.model)
        self.assertEqual(len(result['relationships']), 2)
        relation = compare('The user reads the report.', 'The user does not read the report.', self.model)
        self.assertEqual(relation['explicit_frame_relation']['relation'], 'opposite_explicit_polarity')
        self.assertFalse(relation['logical_contradiction_proven'])

    def test_split_overlap(self):
        with self.assertRaises(ValueError):
            run(self.rows, [('finance', 'payment loan principal')])
