import importlib.util
import unittest

HAS_NUMPY=importlib.util.find_spec('numpy') is not None
if HAS_NUMPY:
    from core.contracts.request import Conversation
    from languages.en.models.transformer_v10 import TransformerV10
    from languages.en.text.tokenizer import BytePairTokenizer,EOS,BYTE_OFFSET
    from languages.en.text.generation.decoding_v1012 import beam_search,select_verified_beam
    from languages.en.text.generation.response_verification_v109 import ResponseContract


@unittest.skipUnless(HAS_NUMPY,'optional NumPy training backend')
class DecodingV1012Tests(unittest.TestCase):
    def setUp(self):
        self.tokenizer=BytePairTokenizer()
        self.model=TransformerV10(self.tokenizer.vocab_size,context=16,width=8,ff=16)
        for value in self.model.params.values(): value.fill(0)
        self.model.params['bias'].fill(-20)
        self.model.params['bias'][EOS]=2
        self.model.params['bias'][ord('A')+BYTE_OFFSET]=1

    def test_deterministic_completed_candidates(self):
        first=beam_search(self.model,[0,2,3],width=4,max_tokens=3)
        self.assertEqual(first,beam_search(self.model,[0,2,3],width=4,max_tokens=3))
        self.assertEqual(len(first),4)
        self.assertTrue(any(c.finished and c.tokens==(ord('A')+BYTE_OFFSET,) for c in first))
        self.assertTrue(all(EOS not in c.tokens for c in first))

    def test_selects_only_contract_passing_neural_candidate(self):
        result=select_verified_beam(self.model,self.tokenizer,Conversation('x'),ResponseContract(required_phrases=('A',)),width=4,max_tokens=3)
        self.assertEqual(result['draft'],'A')
        self.assertTrue(result['requires_human_review'])
        rejected=select_verified_beam(self.model,self.tokenizer,Conversation('x'),ResponseContract(required_phrases=('missing',)),width=4,max_tokens=3)
        self.assertIsNone(rejected['draft'])
        self.assertFalse(rejected['production_authorized'])

    def test_bounds_and_no_context_truncation(self):
        with self.assertRaises(ValueError): beam_search(self.model,[0]*17)
        with self.assertRaises(ValueError): beam_search(self.model,[0],width=9)
        result=beam_search(self.model,[0]*16,width=4,max_tokens=4)
        self.assertTrue(all(len(c.tokens)<=1 for c in result))
