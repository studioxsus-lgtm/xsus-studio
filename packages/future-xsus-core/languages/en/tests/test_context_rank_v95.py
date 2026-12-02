import json
import unittest

from languages.en.text.context_rank_v9 import ContextRanker, features
from languages.en.text.context_rank_v95 import LexicalFirstRanker


class LexicalFirstV95Tests(unittest.TestCase):
    def test_strict_lexical_order_preserved(self):
        model = LexicalFirstRanker(ContextRanker((0, -100, 100, 0, 0)))
        query = 'Recall the budget ceiling.'
        history = ['Budget ceiling 470 euros.', 'Budget note.', 'Calendar note.']
        ranked = model.rank(query, history)
        overlaps = [features(query, history[i], i, len(history))[1] for i in ranked]
        self.assertEqual(overlaps, sorted(overlaps, reverse=True))
        self.assertEqual(ranked[0], 0)

    def test_learned_tie_break(self):
        query = 'Meeting time'
        history = ['Meeting time Monday.', 'Meeting time Friday.']
        model = LexicalFirstRanker(ContextRanker((0, 0, -1, 0, 0)))
        self.assertEqual(model.rank(query, history), (0, 1))

    def test_checkpoint_roundtrip(self):
        model = LexicalFirstRanker.train([('budget ceiling', ['budget ceiling 470', 'calendar note'], {0})])
        self.assertEqual(LexicalFirstRanker.restore(json.loads(json.dumps(model.checkpoint()))), model)
        with self.assertRaises(ValueError):
            LexicalFirstRanker.restore({'format':'incorrect'})

    def test_bounds_and_empty(self):
        model = LexicalFirstRanker(ContextRanker((1,1,1,1,1)))
        self.assertEqual(model.rank('budget', []), ())
        with self.assertRaises(ValueError):
            model.rank('budget', ['note'] * 101)
