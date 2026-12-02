import json
import unittest

from languages.en.text.context_association_v912 import AssociationModel,select_associated_context
from languages.en.text.context_rank_v99 import TemporalTieRanker


class AssociationV912Tests(unittest.TestCase):
    def setUp(self):
        self.model=AssociationModel.train([('monthly cost','monthly expense',True),('annual cost','annual expense',True),
                                          ('spending limit','spending ceiling',True),('allocation limit','allocation ceiling',True)])
        self.ranker=TemporalTieRanker(1)

    def test_learned_fallback_and_clarification(self):
        result=select_associated_context('Find the cost limit',['Expense ceiling 500.','Calendar note.'],self.ranker,self.model)
        self.assertEqual(result['candidate_index'],0)
        self.assertEqual(result['association_support'],2)
        self.assertTrue(result['requires_clarification'])
        self.assertFalse(result['production_authorized'])

    def test_abstains_and_preserves_lexical(self):
        for history in (['Expense note.'],['Expense ceiling 500.','Expense ceiling 600.']):
            self.assertIsNone(select_associated_context('Find the cost limit',history,self.ranker,self.model)['candidate_index'])
        result=select_associated_context('Find the cost limit',['Cost limit 400.','Expense ceiling 500.'],self.ranker,self.model)
        self.assertEqual(result['candidate_index'],0)
        self.assertEqual(result['status'],'unverified_candidate')

    def test_distinct_matching_and_negative_veto(self):
        model=AssociationModel((('cost','expense'),('expense','fee')))
        self.assertEqual(model.support('cost fee','expense'),1)
        model=AssociationModel.train([('monthly cost','monthly expense',True),('annual cost','annual expense',True),('project cost','project expense',False)])
        self.assertFalse(model.links)

    def test_checkpoint_roundtrip_and_duplicate(self):
        self.assertEqual(AssociationModel.restore(json.loads(json.dumps(self.model.checkpoint()))),self.model)
        with self.assertRaises(ValueError):
            AssociationModel.train([('monthly cost','monthly expense',True)]*2)
        with self.assertRaises(ValueError):
            AssociationModel.restore({'format':'bad'})
