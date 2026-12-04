import unittest
from core.intelligence.reasoning_gateway_v4 import calculate, infer

class ReasoningV4Tests(unittest.TestCase):
    def test_exact_arithmetic(self):
        for expression,expected in [('25+17','42'),('2*(3+4)','14'),('0.1+0.2','3/10'),('2^10','1024'),('5÷2','5/2'),('−2^2','-4')]:
            self.assertEqual(calculate(expression)['result'],expected)
    def test_invalid_operations(self):
        for expression in ['1/0','9^1000','2//3','2%3','x+2','1e9','2+','2**(1/2)','1'*81]:
            with self.assertRaises(ValueError): calculate(expression)
    def test_proof_replay(self):
        for text in ['Facts: a,b; Rules: a -> c, c & b -> d; Goal: d','Faktet: a,b; Rregullat: a -> c, c & b -> d; Qëllimi: d']:
            result=infer(text)
            self.assertTrue(result['verified_derivation']);self.assertFalse(result['external_truth_verified']);self.assertEqual(result['proof'][-1]['conclusion'],'d')
    def test_abstention(self):
        result=infer('Facts: a; Rules: b -> c; Goal: c')
        self.assertEqual(result['status'],'abstained');self.assertEqual(result['proof'],[])
    def test_reject_ambiguous(self):
        for text in ['Facts: a; Goal: b','Facts: a; Rules: a -> B; Goal: b','Facts: a; Facts: b; Rules: a -> b; Goal: b']:
            with self.assertRaises(ValueError): infer(text)
