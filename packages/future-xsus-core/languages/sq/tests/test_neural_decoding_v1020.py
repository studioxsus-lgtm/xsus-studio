import unittest

from languages.sq.models.checkpoint_v1017 import load
from languages.sq.training.experiment_v1017 import ROOT,prompt_tokens
from languages.neural_decoding_v1020 import advance_utf8,byte_pieces,decode
from languages.neural_decoding_experiment_v1020 import load_experiment


class AlbanianDecodingTests(unittest.TestCase):
    def test_albanian_token_bytes_and_checkpoint_isolation(self):
        model,tok=load(ROOT/'evaluation/v1019-sq-experimental.npz')
        text='Çështje, mëngjes, ëndërr.'
        pieces=byte_pieces(tok)
        self.assertEqual(b''.join(pieces[t] for t in tok.encode(text)).decode(),text)
        self.assertEqual(advance_utf8(b'\xc3',b'\x87'),(b'','Ç'))
        self.assertEqual(model.parameter_count,164996)

    def test_frozen_albanian_cases_loaded_separately(self):
        model,tok,prompt,suites,path,digests=load_experiment('sq')
        self.assertEqual([len(x) for x in suites.values()],[8,4])
        self.assertTrue(all(r['id'].startswith('sq') for rows in suites.values() for r in rows))
        self.assertEqual(prompt(suites['v1019'][0]),prompt_tokens(tok,suites['v1019'][0]))
        result=decode(model,tok,prompt(suites['v1019'][0]),width=1,max_tokens=4)
        self.assertFalse(result['production_authorized'])


if __name__=='__main__': unittest.main()
