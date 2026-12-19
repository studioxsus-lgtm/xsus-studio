import unittest
from planning_study import state, model, act, out, invalid_models
from robust_planning_model import reason, verify, compile_input
from robust_planning_study import example, uncertain


class RobustTests(unittest.TestCase):
    def setUp(self):
        self.m = example()
        self.a = self.m['states'][0]['actions']
        self.a[0]['outcomes'][0]['probability']=['1/2','1']
        self.a[0]['outcomes'][1]['probability']=['0','1/2']

    def result(self):
        r=reason(self.m)
        self.assertIsNotNone(r['summary'],r)
        self.assertTrue(verify(self.m,r['certificate']))
        self.assertFalse(r['actionsExecuted'])
        return r

    def test_flip(self):
        self.assertEqual(reason(example())['summary']['optimalActions'],['Risk'])
        self.assertEqual(self.result()['summary']['optimalActions'],['Stable'])

    def test_worst(self):
        self.assertEqual(self.result()['summary']['worstCaseMetrics']['goalProbability'],'2/3')

    def test_utility(self):
        self.m['objective']='utility-first'
        self.m['rewards'].update(goal='1',failure='0')
        self.assertEqual(self.result()['summary']['optimalActions'],['Risk'])

    def test_witness(self):
        rows=self.result()['certificate']['rows']
        x=next(r for r in rows if r['state']=='Start' and r['remainingBudget']==1 and r['remainingSteps']==1)
        self.assertEqual(x['alternatives'][0]['witness'],{'Goal':'1/2','Loss':'1/2'})

    def test_point_canonical(self):
        m=example()
        before=compile_input(m)[2]
        m['states'][0]['actions'][0]['outcomes'][0]['probability']=['6/8','3/4']
        self.assertEqual(before,compile_input(m)[2])

    def test_ties(self):
        self.a[1]['cost']=0
        self.a[1]['outcomes']=[out('Goal','1/2'),out('Loss','1/2')]
        self.assertEqual(self.result()['summary']['optimalActions'],['Risk','Stable'])

    def test_forced_zero_hazard(self):
        self.m['avoidHazards']=True
        self.m['states'][2]['kind']='hazard'
        self.a[0]['outcomes'][0]['probability']='1'
        self.assertEqual(self.result()['summary']['optimalActions'],['Risk'])

    def test_possible_hazard(self):
        self.m['avoidHazards']=True
        self.m['states'][2]['kind']='hazard'
        self.assertEqual(self.result()['decision'],'verified-no-safe-policy')

    def test_possible_but_zero_witness(self):
        self.m=model([state('Start',act('Go',0,out('Mid'),out('Loss'))),
                      state('Mid',act('Finish',1,out('Goal'))),
                      state('Goal',kind='goal'),state('Loss',kind='failure')],2,1)
        for o in self.m['states'][0]['actions'][0]['outcomes']:
            o['probability']=['0','1']
        s=self.result()['summary']
        self.assertEqual(s['worstCaseMetrics']['goalProbability'],'0')
        self.assertEqual([x['state'] for x in s['policy']],['Start','Mid'])

    def test_cycle(self):
        self.m=uncertain(model([state('Start',act('Retry',1,out('Start','1/2'),out('Goal','1/2'))),
                               state('Goal',kind='goal')],3,3))
        self.assertEqual(self.result()['summary']['worstCaseMetrics']['goalProbability'],'37/64')

    def test_horizon(self):
        self.m['horizon']=0
        self.assertEqual(self.result()['summary']['policy'],[])

    def test_budget(self):
        self.m['budget']=0
        self.assertEqual(self.result()['summary']['optimalActions'],['Risk'])

    def test_three_way(self):
        self.m['states'].append(state('Danger',kind='hazard'))
        self.a.pop()
        self.a[0]['outcomes'].append(out('Danger'))
        self.a[0]['outcomes'][-1]['probability']=['0','1/3']
        s=self.result()['summary']['worstCaseMetrics']
        self.assertEqual((s['goalProbability'],s['hazardProbability']),('1/2','1/3'))

    def test_bad_intervals(self):
        for v in ([],['1'],['0','1','1'],['1','0'],['0','2'],[0,1],['0','0'],['-1','1']):
            self.a[0]['outcomes'][0]['probability']=v
            self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_bad_minimum_sum(self):
        self.a[0]['outcomes'][1]['probability']='3/4'
        self.assertEqual(reason(self.m)['decision'],'abstain')

    def test_old_invalid(self):
        for m in invalid_models():
            self.assertEqual(reason(m)['decision'],'abstain')

    def test_work(self):
        self.assertEqual(reason(self.m,inference_budget=0)['decision'],'abstain')
        self.assertEqual(reason(self.m,verification_budget=0)['decision'],'abstain')

    def test_bad_budget(self):
        self.assertEqual(reason(self.m,inference_budget=True)['decision'],'abstain')

    def test_input_replay(self):
        c=self.result()['certificate']
        self.a[0]['outcomes'][0]['probability']=['1/4','1']
        self.assertFalse(verify(self.m,c))

    def test_omitted_row(self):
        c=self.result()['certificate']
        c['rows'].pop()
        self.assertFalse(verify(self.m,c))

    def test_forged_action(self):
        c=self.result()['certificate']
        c['summary']['policy'][0]['selectedAction']='Risk'
        self.assertFalse(verify(self.m,c))

    def test_forged_witness(self):
        c=self.result()['certificate']
        w=next(a for r in c['rows'] for a in r['alternatives'] if a['witness'])
        w['witness']={'Goal':'1','Loss':'0'}
        self.assertFalse(verify(self.m,c))
