import unittest
from clarification_study import example
from clarification_model import reason,verify,render,decode,LANGS,CATALOG


class ClarificationTests(unittest.TestCase):
    def setUp(self):
        self.b=example()

    def result(self,lang='sq',history=None):
        h=history or []
        r=reason(self.b,lang,h)
        self.assertTrue(verify(self.b,lang,h,r))
        self.assertFalse(r['actionsExecuted'])
        return r

    def test_sq(self):
        self.assertEqual(self.result()['question'],'Për cilën platformë e dëshiron aplikacionin, Android apo iOS?')

    def test_en(self):
        self.assertEqual(self.result('en')['question'],'Which platform should the app run on, Android or iOS?')

    def test_fr(self):
        self.assertEqual(self.result('fr')['question'],'Sur quelle plateforme souhaitez-vous utiliser l’application, Android ou iOS ?')

    def test_all_options(self):
        for lang in LANGS:
            for field,(_,labels) in CATALOG.items():
                question=render(field,labels,lang)
                for key,words in labels.items():
                    word=words[LANGS.index(lang)]
                    self.assertIn(word,question)
                    self.assertEqual(decode(field,word.upper(),lang),key)

    def test_cost(self):
        self.b['costs']['Platform']=3
        self.assertEqual(self.result()['selected'],'Storage')

    def test_derived(self):
        r=self.result(history=[['Platform',' iOS ']])
        self.assertEqual(r['implied'],{'Storage':'Cloud'})
        self.assertEqual(r['selected'],'BuildB')
        self.assertIsNone(r['question'])

    def test_known(self):
        self.b['known']['Storage']='Local'
        self.assertEqual(self.result()['selected'],'BuildA')

    def test_incompatible(self):
        self.b['known'].update(Storage='Local',Platform='IOS')
        self.assertEqual(reason(self.b)['reason'],'incompatible-facts')

    def test_unavailable(self):
        self.b['budget']=0
        self.assertEqual(self.result()['reason'],'budget-limited')

    def test_horizon(self):
        self.b['horizon']=0
        self.assertEqual(self.result()['reason'],'horizon-exhausted')

    def test_irrelevant(self):
        self.b['payoffs']={'BuildA':{'A':'10','B':'10'}}
        self.assertEqual(self.result()['reason'],'no-positive-net-gain')

    def test_redundant_free(self):
        self.b.update(budget=0,horizon=3,costs={'Access':0,'Language':0,'Storage':0})
        self.b['profiles']={k:dict(Access=a,Language=l,Storage=s) for k,a,l,s in [
            ('A','Team','EN','Cloud'),('B','Team','EN','Local'),
            ('C','Public','FR','Cloud'),('D','Public','FR','Local')]}
        self.b['payoffs']={k:{s:str(int(k==s)) for s in 'ABCD'} for k in 'ABCD'}
        r=self.result(history=[['Access','ekipi yt']])
        self.assertEqual(r['selected'],'Storage')
        self.assertEqual(r['implied'],{'Language':'EN'})

    def test_unsupported(self):
        self.assertEqual(reason(self.b,'de')['decision'],'abstain')

    def test_bad_reply(self):
        self.assertEqual(reason(self.b,'sq',[['Platform','Web']])['decision'],'abstain')

    def test_out_of_order(self):
        self.assertEqual(reason(self.b,'sq',[['Storage','Cloud']])['decision'],'abstain')

    def test_duplicate(self):
        self.assertEqual(reason(self.b,'sq',[['Platform','IOS']]*2)['decision'],'abstain')

    def test_unrecognized(self):
        self.b['known']['Platform']='unknown'
        self.assertEqual(reason(self.b)['decision'],'abstain')

    def test_incomplete(self):
        del self.b['profiles']['B']['Storage']
        self.assertEqual(reason(self.b)['decision'],'abstain')

    def test_injection(self):
        self.assertEqual(reason(self.b,'sq',[['Platform','Android\nIOS']])['decision'],'abstain')

    def test_bad_option(self):
        r=self.result()
        r['options']['IOS']='Unknown'
        self.assertFalse(verify(self.b,'sq',[],r))

    def test_language_binding(self):
        self.assertFalse(verify(self.b,'fr',[],self.result()))

    def test_bad_policy(self):
        r=self.result()
        r['certificate']['policy']['nodes'][0]['selected']='Storage'
        self.assertFalse(verify(self.b,'sq',[],r))

    def test_modified_input(self):
        r=self.result()
        self.b['costs']['Storage']=3
        self.assertFalse(verify(self.b,'sq',[],r))
