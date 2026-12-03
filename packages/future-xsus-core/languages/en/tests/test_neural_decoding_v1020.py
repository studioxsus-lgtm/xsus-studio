import unittest

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.text.tokenizer import BytePairTokenizer,BYTE_OFFSET,EOS
from languages.neural_decoding_v1020 import advance_utf8,byte_pieces,decode,repeats
from languages.neural_decoding_experiment_v1020 import grade


class BoundedNeuralDecodingTests(unittest.TestCase):
    def setUp(self):
        self.tok=BytePairTokenizer(); self.model=TransformerV10(self.tok.vocab_size,context=16,width=8,ff=16)
        for array in self.model.params.values(): array.fill(0)
        self.model.params['bias'].fill(-30)
        self.model.params['bias'][255+BYTE_OFFSET]=10
        self.model.params['bias'][EOS]=5
        self.model.params['bias'][ord('A')+BYTE_OFFSET]=4

    def test_strict_utf8_prefix(self):
        self.assertEqual(advance_utf8(b'',b'\xc3'),(b'\xc3',''))
        self.assertEqual(advance_utf8(b'\xc3',b'\xab'),(b'','ë'))
        self.assertIsNone(advance_utf8(b'',b'\xff'))
        self.assertIsNone(advance_utf8(b'',b'\x00'))
        self.assertEqual(byte_pieces(self.tok)[ord('A')+BYTE_OFFSET],b'A')

    def test_complete_nonempty_draft_and_invalid_byte_rejection(self):
        result=decode(self.model,self.tok,[0,2,3],width=2,max_tokens=5)
        self.assertEqual(result['draft'],'A')
        self.assertTrue(result['completed']); self.assertFalse(result['production_authorized'])
        self.assertEqual(result,decode(self.model,self.tok,[0,2,3],width=2,max_tokens=5))

    def test_bounds_and_repetition(self):
        self.assertTrue(repeats((1,2,3,1,2),3,3)); self.assertFalse(repeats((1,2,3,1,2),4,3))
        with self.assertRaises(ValueError): decode(self.model,self.tok,[0]*17)
        with self.assertRaises(ValueError): decode(self.model,self.tok,[0],width=9)
        with self.assertRaises(ValueError): decode(self.model,self.tok,[0],alpha='bad')
        result=decode(self.model,self.tok,[0]*16,width=1,max_tokens=2)
        self.assertIsNone(result['draft']); self.assertFalse(result['completed'])

    def test_grade_rejects_incomplete_and_duplicate_json(self):
        row={'id':'x','json':True,'response':'{"x":1}','required':[]}
        result={'output':'{"x":1}','completed':False,'valid_utf8':True,'nonempty':True}
        self.assertFalse(grade(result,row)['exact_match'])
        result.update(completed=True,output='{"x":1,"x":1}')
        self.assertFalse(grade(result,row)['valid_json'])


if __name__=='__main__': unittest.main()
