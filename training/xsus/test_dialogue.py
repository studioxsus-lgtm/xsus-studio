import unittest
from dialogue_model import reason,verify
from dialogue_study import example


class DialogueTests(unittest.TestCase):
    def setUp(self):
        self.b=example()

    def result(self,*turns,lang='sq'):
        r=reason(self.b,list(turns),lang)
        self.assertTrue(verify(self.b,list(turns),lang,r),r)
        self.assertFalse(r['actionsExecuted'])
        return r

    def test_sq(self):
        r=self.result('Dua një aplikacion Android për detyrat.')
        self.assertEqual(r['selected'],'Storage')
        self.assertEqual(r['question'],'Ku dëshiron të ruhen të dhënat, në re apo në pajisje?')

    def test_en(self):
        r=self.result('I need an iPhone app with cloud storage.',lang='en')
        self.assertEqual(r['known'],{'Platform':'IOS','Storage':'Cloud'})

    def test_fr(self):
        r=self.result('Je veux une appli iOS, sur mon appareil.',lang='fr')
        self.assertEqual(r['known'],{'Platform':'IOS','Storage':'Local'})

    def test_mixed(self):
        self.assertEqual(self.result('Krijo app për Android with cloud storage')['decision'],'stop')

    def test_negative(self):
        r=self.result('Jo Android, ruaji të dhënat në pajisje.')
        self.assertEqual(r['excluded'],{'Platform':['Android']})
        self.assertEqual(r['implied'],{'Platform':'IOS'})
        self.assertNotIn('Platform',r['known'])

    def test_not_but(self):
        r=self.result('Not Android but iOS',lang='en')
        self.assertEqual(r['known'],{'Platform':'IOS'})

    def test_ambiguity(self):
        r=self.result('Android apo iOS?')
        self.assertEqual(r['reason'],'resolve-ambiguity')
        self.assertEqual(r['known'],{})

    def test_resolution(self):
        r=self.result('Android apo iOS?','E dyta')
        self.assertEqual(r['known'],{'Platform':'IOS'})

    def test_negative_alternatives(self):
        self.assertEqual(self.result('not Android or iOS',lang='en')['known'],{})

    def test_uncertain(self):
        self.assertEqual(self.result('Ndoshta Android')['reason'],'resolve-ambiguity')

    def test_correct_after_stop(self):
        r=self.result('Android, cloud','Korrigjim, iOS')
        self.assertEqual(r['known'],{'Platform':'IOS','Storage':'Cloud'})

    def test_contradiction(self):
        r=self.result('Android','iOS')
        self.assertEqual(r['unresolved'],['Platform'])

    def test_short(self):
        r=self.result('Android','e dyta')
        self.assertEqual(r['known']['Storage'],'Local')
        self.assertEqual(r['remainingBudget'],1)

    def test_ordinal_french(self):
        r=self.result('iOS','la première',lang='fr')
        self.assertEqual(r['known']['Storage'],'Cloud')

    def test_empty_brief_text(self):
        self.assertEqual(self.result('Krijo një aplikacion')['decision'],'ask')

    def test_unsupported(self):
        for turns in ([''],['macOS'],['Androidish'],['Android','e treta'],['e dyta'],['iOS','blu'],['android\x00']):
            self.assertEqual(reason(self.b,turns)['decision'],'abstain')

    def test_out_of_catalog(self):
        self.assertEqual(reason(self.b,['Web'])['decision'],'abstain')

    def test_unsupported_field(self):
        self.assertEqual(reason(self.b,['Android në shqip'])['decision'],'abstain')

    def test_zero_budget_conflict(self):
        self.b['budget']=0
        self.assertEqual(reason(self.b,['Android or iOS'])['decision'],'abstain')

    def test_bad_language(self):
        self.assertEqual(reason(self.b,['Android'],'de')['decision'],'abstain')

    def test_trace_tamper(self):
        r=self.result('Android')
        r['certificate']['trace'][0]['mentions']=[]
        self.assertFalse(verify(self.b,['Android'],'sq',r))

    def test_replay(self):
        r=self.result('Android')
        self.assertFalse(verify(self.b,['iOS'],'sq',r))

    def test_cost(self):
        r=self.result('Krijo app','Android','cloud')
        self.assertEqual(r['remainingSteps'],0)
        self.assertEqual(r['remainingBudget'],0)

    def test_impossible(self):
        self.assertEqual(reason(self.b,['jo android, jo ios'])['decision'],'abstain')

    def test_languages(self):
        self.b=example(('Language','Access'))
        for row in self.b['profiles'].values():
            if row['Language']=='EN':
                row['Language']='FR'
        self.assertEqual(self.result('Për ekipin tim në frengjisht')['known'],{'Access':'Team','Language':'FR'})
