import json
import unittest

from languages.en.text.context_rank_v9 import features
from languages.en.text.context_rank_v99 import TemporalTieRanker,direction


class TemporalTieV99Tests(unittest.TestCase):
    def test_explicit_cues_and_neutral(self):
        history=['Meeting time Monday.','Meeting time Friday.']
        ranker=TemporalTieRanker(1.0)
        self.assertEqual(ranker.rank('Original meeting time',history),(0,1))
        self.assertEqual(ranker.rank('Current meeting time',history),(1,0))
        self.assertEqual(ranker.rank('Original and current meeting time',history),(1,0))
        self.assertEqual(direction('previous meeting time'),0)

    def test_strict_lexical_order(self):
        history=['Budget note.','The budget ceiling is 470 euros.','Calendar note.']
        query='Original budget ceiling'
        ranker=TemporalTieRanker(1000)
        ranked=ranker.rank(query,history)
        values=[features(query,history[i],i,len(history))[1] for i in ranked]
        self.assertEqual(values,sorted(values,reverse=True))

    def test_training_and_checkpoint(self):
        model=TemporalTieRanker.train([('Initial meeting time',['Meeting time Monday.','Meeting time Friday.'],{0}),
                                       ('Current budget limit',['Budget limit low.','Budget limit high.'],{1})])
        self.assertGreater(model.weight,0)
        self.assertEqual(TemporalTieRanker.restore(json.loads(json.dumps(model.checkpoint()))),model)
        with self.assertRaises(ValueError):
            TemporalTieRanker(float('nan'))

    def test_bounds_and_no_ties(self):
        model=TemporalTieRanker(1)
        self.assertEqual(model.rank('current budget',[]),())
        with self.assertRaises(ValueError):
            model.rank('current budget',['note']*101)
        with self.assertRaises(ValueError):
            TemporalTieRanker.train([('current budget',['budget ceiling','unrelated note'],{0})])
