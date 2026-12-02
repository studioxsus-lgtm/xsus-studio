import unittest

from languages.en.text.understanding.professional_senses_v7 import analyze_professional_sense
from languages.en.text.understanding.word_sense_v1 import analyze_word_sense


class ProfessionalSensesTests(unittest.TestCase):
    def test_professional_contexts(self):
        cases = (
            ('The audit identified a material misstatement.', 'material', 'significant'),
            ('The supplier submitted a tender for the contract.', 'tender', 'procurement_offer'),
            ('The invoice shows a charge for the payment.', 'charge', 'fee'),
            ('Electrical current passes through the conductor.', 'current', 'electric_flow'),
            ('The investor acquired equity shares.', 'equity', 'ownership_value'),
            ('The page margin affects the print layout.', 'margin', 'page_border'),
            ('The loan carries an interest rate.', 'interest', 'financial_return'),
            ('The account balance appears on the statement.', 'balance', 'account_value'),
        )
        for text, word, expected in cases:
            with self.subTest(word=word):
                self.assertEqual(analyze_professional_sense(text, word).sense, expected)

    def test_abstention_and_isolation(self):
        self.assertEqual(analyze_professional_sense('The charge changed.', 'charge').status, 'insufficient_evidence')
        self.assertEqual(analyze_professional_sense('The battery charge appears on the invoice.', 'charge').status, 'ambiguous')
        self.assertEqual(analyze_professional_sense('The sentence lacks the target.', 'equity').status, 'target_absent')
        self.assertEqual(analyze_word_sense('The loan carries an interest rate.', 'interest').status, 'unknown')
        self.assertEqual(analyze_professional_sense('The bank approved a loan.', 'bank'), analyze_word_sense('The bank approved a loan.', 'bank'))
