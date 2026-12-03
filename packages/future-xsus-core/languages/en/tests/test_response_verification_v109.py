import unittest
import importlib.util
from pathlib import Path

from languages.en.text.generation.response_verification_v109 import ResponseContract,verify_response,strict_json


class VerificationV109Tests(unittest.TestCase):
    def test_literal_and_number_constraints(self):
        contract=ResponseContract(required_phrases=('Saturday','8 a.m.'),allowed_numbers=('8',))
        result=verify_response('On Saturday at 8 a.m.',contract)
        self.assertEqual(result['status'],'literal_contract_satisfied')
        self.assertTrue(result['requires_review'])
        self.assertFalse(result['factual_truth_verified'])
        self.assertEqual(verify_response('On Saturday at 8 a.m. Fee 500.',contract)['status'],'rejected')
        self.assertEqual(verify_response('On Saturday at 9 a.m.',contract)['status'],'rejected')

    def test_exact_json_and_invalid_constants(self):
        contract=ResponseContract(expected_json='{"a":[1,true]}')
        self.assertEqual(verify_response('{"a":[1,true]}',contract)['status'],'literal_contract_satisfied')
        self.assertEqual(verify_response('{"a":[true,1]}',contract)['status'],'rejected')
        for value in ('{"a":1,"a":2}','{"a":NaN}','{"a":1e999}','['*21+'0'+']'*21):
            with self.assertRaises(ValueError): strict_json(value)

    def test_missing_contract_and_bounds(self):
        self.assertEqual(verify_response('Anything.',ResponseContract())['status'],'rejected')
        self.assertEqual(verify_response('Long text.',ResponseContract(required_phrases=('text',),max_chars=4))['status'],'rejected')
        self.assertEqual(verify_response('Messenger',ResponseContract(required_phrases=('message',)))['status'],'rejected')
        with self.assertRaises(ValueError): ResponseContract(required_phrases=('same',),forbidden_phrases=('SAME',))
        with self.assertRaises(ValueError): ResponseContract(expected_json='[]')

    @unittest.skipUnless(importlib.util.find_spec('numpy') is not None,'optional NumPy training backend')
    def test_actual_neural_draft_rejected_without_fabricated_fallback(self):
        from core.contracts.request import Conversation
        from languages.en.models.transformer_v10 import TransformerV10
        from languages.en.text.generation.verified_draft_v109 import generate_verified_draft
        path=Path(__file__).resolve().parents[1]/'evaluation/v108-transformer-experimental.npz'
        model,tokenizer,fmt=TransformerV10.load(path)
        result=generate_verified_draft(model,tokenizer,Conversation('Return only JSON with status open and count 9.'),
                                      ResponseContract(expected_json='{"status":"open","count":9}'),prompt_format=fmt)
        self.assertIsNone(result['draft'])
        self.assertEqual(result['verification']['status'],'rejected')
        self.assertTrue(result['requires_human_review'])
