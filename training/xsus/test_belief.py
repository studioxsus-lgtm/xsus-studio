import unittest
from belief_model import reason,verify,follow
from belief_study import example,event


class BeliefTests(unittest.TestCase):
    def setUp(self):
        self.m=example()
        self.a=self.m['actions']['Inspect']

    def cert(self):
        r=reason(self.m)
        self.assertFalse(r['actionsExecuted'])
        self.assertTrue(verify(self.m,r['certificate']))
        return r['certificate']

    def test_value(self):
        self.assertEqual(self.cert()['nodes'][0]['values'],{'ChooseA':'5','ChooseB':'5','Inspect':'7'})

    def test_adaptive(self):
        c=self.cert()
        for z,s in [('red','A'),('blue','B')]:
            x=follow(self.m,c,[z])
            self.assertEqual(x['belief'][s],'4/5')
            self.assertEqual(x['selected'],'Choose'+s)
            self.assertEqual(x['remainingBudget'],0)

    def test_noise(self):
        for row in self.a['kernel'].values():
            for e in row:
                e['probability']='1/2'
        self.assertEqual(reason(self.m)['optimalChoices'],['ChooseA','ChooseB'])

    def test_expensive(self):
        self.a['cost']=self.m['budget']=4
        self.assertEqual(reason(self.m)['selected'],'ChooseA')

    def test_tied_stop(self):
        self.a['cost']=self.m['budget']=3
        self.assertEqual(reason(self.m)['optimalChoices'],['ChooseA','ChooseB','Inspect'])

    def test_zero_budget(self):
        self.m['budget']=0
        self.assertEqual(self.cert()['nodes'][0]['branches'],{})

    def test_zero_horizon(self):
        self.m['horizon']=0
        self.assertEqual(len(self.cert()['nodes']),1)

    def test_known_prior(self):
        self.m['prior'].update(A='1',B='0')
        self.assertEqual(reason(self.m)['expectedNetUtility'],'10')

    def test_transition(self):
        self.a['kernel']={s:[event('B','same','1')] for s in 'AB'}
        self.assertEqual(follow(self.m,self.cert(),['same'])['selected'],'ChooseB')

    def test_two_signals(self):
        self.m.update(horizon=2,budget=2)
        self.a['cost']=0
        self.m['prior'].update(A='2/3',B='1/3')
        self.assertEqual(follow(self.m,self.cert(),['blue','red'])['belief']['A'],'2/3')

    def test_six_steps(self):
        self.m.update(horizon=6,budget=6)
        self.assertEqual(len(self.cert()['nodes']),127)

    def test_no_actions(self):
        self.m['actions']={}
        self.assertEqual(reason(self.m)['expectedNetUtility'],'5')

    def test_impossible(self):
        with self.assertRaises(ValueError):
            follow(self.m,self.cert(),['green'])

    def test_corrupt(self):
        c=self.cert()
        c['nodes'][1]['belief']['A']='0'
        self.assertFalse(verify(self.m,c))
        with self.assertRaises(ValueError):
            follow(self.m,c,[])

    def test_extra_node(self):
        c=self.cert()
        c['nodes'].append({})
        self.assertFalse(verify(self.m,c))

    def test_replay(self):
        c=self.cert()
        self.m['budget']=0
        self.assertFalse(verify(self.m,c))

    def test_prior(self):
        self.m['prior']['A']='3/4'
        self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_kernel(self):
        self.a['kernel']['A'].pop()
        self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_duplicate(self):
        self.a['kernel']['A'][1]['signal']='red'
        self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_unknown(self):
        self.a['kernel']['A'][0]['next']='C'
        self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_overlap(self):
        self.m['decisions']['Inspect']={'A':'1','B':'0'}
        self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_limits(self):
        for k in ('inference_budget','verification_budget'):
            for v in (0,-1,True,250001):
                self.assertEqual(reason(self.m,**{k:v})['decision'],'abstain')

    def test_node_limit(self):
        self.m.update(horizon=6,budget=6)
        self.m['actions']['Other']=self.a
        self.assertEqual(reason(self.m)['reason'],'inference-limit')
