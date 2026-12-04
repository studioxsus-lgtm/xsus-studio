import unittest
from core.intelligence.problem_solver_v5 import solve_word_problem

class WordProblemTests(unittest.TestCase):
    def test_bilingual_templates(self):
        for language,text,expected in [
            ('sq','Kam 12 libra dhe blej 5 libra. Sa libra kam gjithsej?','17'),
            ('en','I have 12 books and give away 5 books. How many books do I have left?','7'),
            ('sq','Çdo kuti ka 6 lapsa. Kam 4 kuti. Sa lapsa kam gjithsej?','24'),
            ('en','Each box contains 6 pencils. I have 4 boxes. How many pencils do I have in total?','24'),
            ('sq','Një produkt kushton 12 euro. Blej 5 produkte. Sa paguaj gjithsej?','60'),
            ('en','One item costs 100 euros. It has a 20% discount. What is the price after the discount?','80'),
            ('sq','Ndaj 24 libra në mënyrë të barabartë mes 6 personave. Sa libra merr secili?','4'),
            ('en','2x + 4 = 10','3'),
            ('sq','-2x - 3 = 5','-4')]:
            result=solve_word_problem(text,language);self.assertEqual(result['result'],expected);self.assertTrue(result['verified'])
    def test_unsupported_and_inconsistent(self):
        for language,text in [('sq','Kam 12 libra dhe blej 5 lapsa. Sa libra kam gjithsej?'),('en','Divide 7 books equally among 3 people. How many books does each person get?'),('en','One item costs 100 euros. It has a 120% discount. What is the price after the discount?'),('sq','Kam 12 libra dhe jap 20 libra. Sa libra më mbeten?'),('en','0x + 2 = 4')]:
            self.assertEqual(solve_word_problem(text,language)['status'],'abstained')
    def test_bounds(self):
        for text,language in [('', 'en'),('a'*4097,'sq'),('x','fr')]:
            with self.assertRaises(ValueError): solve_word_problem(text,language)
