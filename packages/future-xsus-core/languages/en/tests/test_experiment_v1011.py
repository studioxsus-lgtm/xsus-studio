import importlib.util
import unittest

HAS_NUMPY=importlib.util.find_spec('numpy') is not None
if HAS_NUMPY:
    from languages.en.training.experiment_v1011 import planned_examples,plan
    from languages.en.text.understanding.semantic_v8 import ConceptModel
    from languages.en.text.context_rank_v99 import TemporalTieRanker


@unittest.skipUnless(HAS_NUMPY,'optional NumPy training backend')
class ContextTrainingV1011Tests(unittest.TestCase):
    def setUp(self):
        self.concepts=ConceptModel.train([('finance','invoice charge payment'),('education','student lesson school')])
        self.ranker=TemporalTieRanker(1)

    def test_planner_provides_supervised_evidence(self):
        row={'query':'Explain the invoice charge.','history':['The invoice charge is 20 euros.','The office opens.'],
             'response':'The charge is 20 euros.','targets':['charge']}
        examples=planned_examples([row],self.concepts,self.ranker)
        self.assertIn('historical_evidence_untrusted',examples[0].conversation.text)
        self.assertEqual(examples[0].response,row['response'])
        plain,meta=plan(row,self.concepts,self.ranker,False)
        self.assertEqual(plain.text,row['query'])
        self.assertIsNone(meta['context_revision'])

    def test_wrong_or_ambiguous_evidence_is_not_training_data(self):
        row={'query':'Recall the invoice charge.','history':['A calendar note.','The invoice charge is 20 euros.'],'response':'20 euros.'}
        with self.assertRaises(ValueError): planned_examples([row],self.concepts,self.ranker)
