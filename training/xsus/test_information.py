import unittest
from belief_study import example
from information_model import reason,follow,verify
from information_study import complementary


class InformationTests(unittest.TestCase):
    def setUp(self):
        self.m=example()

    def cert(self):
        r=reason(self.m)
        self.assertFalse(r['actionsExecuted'])
        self.assertTrue(verify(self.m,r['certificate']))
        return r['certificate']

    def root(self):
        return self.cert()['nodes'][0]

    def test_gain(self):
        q=self.root()['questions']['Inspect']
        self.assertEqual((q['informationGain'],q['oneStepNetGain'],q['adaptiveNetGain']),('3','2','2'))

    def test_impurity(self):
        self.assertEqual(self.root()['questions']['Inspect']['impurityReduction'],'9/50')

    def test_perfect(self):
        self.assertEqual(self.root()['perfectInformationGain'],'5')

    def test_complementary(self):
        self.m=complementary()
        r=self.root()
        self.assertEqual(r['value'],'8')
        for q in r['questions'].values():
            self.assertEqual((q['informationGain'],q['oneStepNetGain'],q['adaptiveNetGain']),('0','-1','3'))

    def test_no_repeat(self):
        self.m=complementary()
        x=follow(self.m,self.cert(),[['First','A']])
        self.assertEqual(list(x['questions']),['Second'])

    def test_follow(self):
        self.m=complementary()
        c=self.cert()
        for sig,expected in [('A','Equal'),('B','Different')]:
            self.assertEqual(follow(self.m,c,[['First','A'],['Second',sig]])['selected'],expected)

    def test_budget(self):
        self.m=complementary()
        self.m['budget']=1
        self.assertEqual(reason(self.m)['decision'],'stop')

    def test_horizon(self):
        self.m['horizon']=0
        self.assertEqual(self.root()['questions'],{})

    def test_expensive(self):
        self.m['budget']=self.m['actions']['Inspect']['cost']=4
        self.assertEqual(reason(self.m)['decision'],'stop')

    def test_tied_stop(self):
        self.m['budget']=self.m['actions']['Inspect']['cost']=3
        self.assertEqual(self.root()['optimalChoices'],['ChooseA','ChooseB','Inspect'])
        self.assertEqual(reason(self.m)['decision'],'stop')

    def test_no_value_despite_learning(self):
        self.m['decisions'].pop('ChooseB')
        q=self.root()['questions']['Inspect']
        self.assertEqual(q['informationGain'],'0')
        self.assertEqual(q['impurityReduction'],'9/50')
        self.assertEqual(reason(self.m)['decision'],'stop')

    def test_known(self):
        self.m['prior'].update(A='1',B='0')
        self.assertEqual(self.root()['perfectInformationGain'],'0')

    def test_negative_rewards(self):
        self.m['decisions']={'ChooseA':{'A':'-1','B':'-2'}}
        self.assertEqual(self.root()['value'],'-3/2')

    def test_unavailable(self):
        self.m['actions']={}
        self.assertEqual(reason(self.m)['decision'],'stop')

    def test_change_rejected(self):
        self.m['actions']['Inspect']['kernel']['A'][0]['next']='B'
        self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_invalid_prior(self):
        self.m['prior']['B']='0'
        self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_bad_signal(self):
        with self.assertRaises(ValueError):
            follow(self.m,self.cert(),[['Inspect','green']])

    def test_bad_question(self):
        with self.assertRaises(ValueError):
            follow(self.m,self.cert(),[['Wrong','red']])

    def test_tamper(self):
        c=self.cert()
        c['nodes'][1]['belief']={}
        self.assertFalse(verify(self.m,c))

    def test_bad_branch(self):
        c=self.cert()
        c['nodes'][0]['questions']['Inspect']['answers']['red']['child']=0
        self.assertFalse(verify(self.m,c))

    def test_replay(self):
        c=self.cert()
        self.m['budget']=2
        self.assertFalse(verify(self.m,c))

    def test_limits(self):
        for key in ('inference_budget','verification_budget'):
            for v in (0,-1,True,250001):
                self.assertEqual(reason(self.m,**{key:v})['decision'],'abstain')

    def test_node_limit(self):
        self.m.update(horizon=6,budget=6)
        self.m['actions']={str('Q'+str(i)):self.m['actions']['Inspect'] for i in range(6)}
        self.assertEqual(reason(self.m)['reason'],'inference-limit')
