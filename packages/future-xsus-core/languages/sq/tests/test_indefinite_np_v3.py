import unittest
from languages.sq.pipeline import analyze_text
from languages.sq.syntax import parse_clause
from languages.sq.quality import evaluate_text

class IndefiniteObjectTests(unittest.TestCase):
    def test_contextual_article_and_object(self):
        analysis=analyze_text('Unë lexoj një libër.')
        self.assertEqual(analysis.tokens[2].lexical_pos,'DET')
        self.assertEqual(analysis.clause.clauses[0].object,'një libër')
        self.assertTrue(analysis.clause.clauses[0].agreement)
        self.assertEqual(evaluate_text('Unë lexoj një libër.').lexical_coverage,1)
    def test_number_without_noun(self):
        self.assertEqual(analyze_text('një').tokens[0].lexical_pos,'NUM')
    def test_indefinite_singular_only(self):
        self.assertIsNone(parse_clause('Unë lexoj një librin.'))
        self.assertIsNone(parse_clause('Unë lexoj një libra.'))
    def test_negated_clause(self):
        self.assertEqual(analyze_text('Unë nuk lexoj një libër.').clause.negated,(True,))
