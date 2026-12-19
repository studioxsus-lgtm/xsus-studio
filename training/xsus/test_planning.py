import copy
import unittest
from planning_model import reason, verify, compile_input, MAX_WORK
from planning_study import model, state, act, out, invalid_models, stress, evaluate_case

class PlanningTests(unittest.TestCase):
    def setUp(self):
        self.m=model([state('Start',act('Prepare',1,out('Mid'))),
                      state('Mid',act('Finish',1,out('Goal'))),
                      state('Goal',kind='goal'),state('Hazard',kind='hazard'),
                      state('Loss',kind='failure')],2,2,safe=True)
    def run_case(self,**kw):
        r=reason(self.m,**kw)
        self.assertIn(r['decision'],('verified-conditional-policy','verified-no-safe-policy'),r)
        self.assertTrue(verify(self.m,r['certificate']))
        for k in ('productionReady','actionsExecuted','sourceTruthVerified'):self.assertFalse(r[k])
        return r
    def summary(self):return self.run_case()['summary']
    def set_actions(self,*actions):self.m['states'][0]['actions']=list(actions)
    def test_two_step(self):
        s=self.summary()
        self.assertEqual(s['metrics'],dict(goalProbability='1',hazardProbability='0',netUtility='10',expectedCost='2',expectedSteps='2'))
        self.assertEqual([x['selectedAction'] for x in s['policy']],['Prepare','Finish'])
    def test_short_horizon(self):
        self.m['horizon']=1;s=self.summary()
        self.assertEqual(s['terminalDistribution'],[dict(outcome='timeout',cost=1,steps=1,probability='1')])
    def test_zero_horizon(self):
        self.m['horizon']=0;s=self.summary()
        self.assertEqual(s['terminalDistribution'],[dict(outcome='timeout',cost=0,steps=0,probability='1')])
    def test_goal_terminal_precedes_timeout(self):
        self.m.update(initial='Goal',horizon=0);self.assertEqual(self.summary()['metrics']['goalProbability'],'1')
    def test_failure_terminal(self):
        self.m['initial']='Loss';self.assertEqual(self.summary()['metrics']['netUtility'],'-2')
    def test_forbidden_initial_hazard(self):
        self.m['initial']='Hazard';self.assertEqual(self.run_case()['decision'],'verified-no-safe-policy')
    def test_permitted_initial_hazard(self):
        self.m.update(initial='Hazard',avoidHazards=False);self.assertEqual(self.summary()['metrics']['hazardProbability'],'1')
    def test_budget_pathwise(self):
        self.m['budget']=1;s=self.summary()
        self.assertEqual(s['terminalDistribution'],[dict(outcome='dead-end',cost=1,steps=1,probability='1')])
    def test_dead_end(self):
        self.set_actions();s=self.summary();self.assertEqual(s['terminalDistribution'][0]['outcome'],'dead-end')
    def test_zero_cost_progress(self):
        self.m['budget']=0;self.m['states'][0]['actions'][0]['cost']=0;self.m['states'][1]['actions'][0]['cost']=0
        self.assertEqual(self.summary()['metrics']['goalProbability'],'1')
    def test_if_unaffordable_not_selected(self):
        self.set_actions(act('Expensive',3,out('Goal')),act('Cheap',1,out('Loss')))
        self.assertEqual(self.summary()['policy'][0]['selectedAction'],'Cheap')
    def test_budget_not_expected_cost(self):
        self.set_actions(act('Branch',0,out('Mid','1/2'),out('Goal','1/2')))
        self.m['budget']=1;self.m['states'][1]['actions'][0]['cost']=2
        s=self.summary();self.assertEqual(s['metrics']['goalProbability'],'1/2');self.assertEqual(s['maxCost'],0)
    def test_stochastic_exact(self):
        self.set_actions(act('Risk',1,out('Goal','1/3'),out('Loss','2/3')))
        self.assertEqual(self.summary()['metrics']['goalProbability'],'1/3')
    def test_fractional_rewards(self):
        self.set_actions(act('Go',0,out('Goal','1/3'),out('Loss','2/3')))
        self.m['rewards'].update(goal='3/2',failure='-1/4')
        self.assertEqual(self.summary()['metrics']['netUtility'],'1/3')
    def test_retry(self):
        self.m['horizon']=3;self.m['budget']=3
        self.set_actions(act('Retry',1,out('Goal','1/2'),out('Start','1/2')))
        s=self.summary();self.assertEqual(s['metrics']['goalProbability'],'7/8')
        self.assertEqual(s['metrics']['expectedSteps'],'7/4');self.assertEqual(s['metrics']['expectedCost'],'7/4')
    def test_safe_direct_alternative(self):
        self.set_actions(act('Risk',0,out('Goal','3/4'),out('Hazard','1/4')),act('Safe',1,out('Loss')))
        s=self.summary();self.assertEqual(s['policy'][0]['selectedAction'],'Safe')
    def test_nonzero_hazard_allowed(self):
        self.m['avoidHazards']=False
        self.set_actions(act('Risk',0,out('Goal','3/4'),out('Hazard','1/4')),act('Safe',1,out('Loss')))
        self.assertEqual(self.summary()['metrics']['hazardProbability'],'1/4')
    def test_downstream_hazard_refuses(self):
        self.m['states'][1]['actions']=[act('Danger',0,out('Hazard'))]
        self.assertEqual(self.run_case()['decision'],'verified-no-safe-policy')
    def test_safe_failure_is_not_no_safe_policy(self):
        self.set_actions(act('Fail',0,out('Loss')))
        self.assertEqual(self.run_case()['decision'],'verified-conditional-policy')
        self.assertEqual(self.summary()['metrics']['goalProbability'],'0')
    def test_goal_vs_utility(self):
        self.set_actions(act('Assure',2,out('Goal')),act('Cheap',0,out('Goal','3/4'),out('Loss','1/4')))
        self.m['rewards'].update(goal='1',failure='0')
        self.assertEqual(self.summary()['policy'][0]['selectedAction'],'Assure')
        self.m['objective']='utility-first'
        self.assertEqual(self.summary()['policy'][0]['selectedAction'],'Cheap')
    def test_risk_tiebreak(self):
        self.m['avoidHazards']=False
        self.m['rewards'].update(hazard='-2',failure='-2')
        self.set_actions(act('Risk',0,out('Goal','1/2'),out('Hazard','1/2')),
                         act('Safe',0,out('Goal','1/2'),out('Loss','1/2')))
        self.assertEqual(self.summary()['policy'][0]['selectedAction'],'Safe')
    def test_steps_tiebreak(self):
        self.set_actions(act('Direct',2,out('Goal')),act('Prepare',1,out('Mid')))
        self.assertEqual(self.summary()['policy'][0]['selectedAction'],'Direct')
    def test_all_ties_preserved(self):
        self.set_actions(act('Zeta',1,out('Goal')),act('Alpha',1,out('Goal')))
        a=self.summary()['policy'][0];self.assertEqual(a['optimalActions'],['Alpha','Zeta']);self.assertEqual(a['selectedAction'],'Alpha')
    def test_adaptive_actions(self):
        self.set_actions(act('Inspect',0,out('Left','1/2'),out('Right','1/2')))
        self.m['states'] += [state('Left',act('A',1,out('Goal')),act('B',1,out('Hazard'))),
                             state('Right',act('A',1,out('Hazard')),act('B',1,out('Goal')))]
        s=self.summary();self.assertEqual(s['metrics']['goalProbability'],'1')
        p={r['state']:r for r in s['policy']}
        self.assertEqual(p['Left']['selectedAction'],'A');self.assertEqual(p['Right']['selectedAction'],'B')
        self.assertEqual(p['Left']['reachProbability'],'1/2')
    def test_convergence(self):
        self.m['horizon']=3;self.m['budget']=3
        self.set_actions(act('Inspect',0,out('Left','1/2'),out('Right','1/2')))
        self.m['states'] += [state('Left',act('Go',1,out('Mid'))),state('Right',act('Go',1,out('Mid')))]
        mid=next(r for r in self.summary()['policy'] if r['state']=='Mid')
        self.assertEqual(mid['reachProbability'],'1')
    def test_convergence_different_budget(self):
        self.m['horizon']=3;self.m['budget']=2
        self.set_actions(act('Inspect',0,out('Left','1/2'),out('Right','1/2')))
        self.m['states'] += [state('Left',act('Go',1,out('Mid'))),state('Right',act('Go',0,out('Mid')))]
        mids=[r for r in self.summary()['policy'] if r['state']=='Mid']
        self.assertEqual([r['remainingBudget'] for r in mids],[1,2])
    def test_explicit_quit(self):
        self.set_actions(act('Quit',0,out('Loss')),act('Risk',0,out('Hazard')))
        self.assertEqual(self.summary()['policy'][0]['selectedAction'],'Quit')
    def test_canonical_sorting(self):
        a=compile_input(self.m);self.m['states'].reverse();b=compile_input(self.m)
        self.assertEqual(a.formal_sha256,b.formal_sha256);self.assertNotEqual(a.input_sha256,b.input_sha256)
    def test_canonical_rational(self):
        self.m['rewards']['goal']='12/1';a=compile_input(self.m);self.m['rewards']['goal']='24/2'
        self.assertEqual(a.formal_sha256,compile_input(self.m).formal_sha256)
    def test_input_replay(self):
        cert=self.run_case()['certificate'];self.m['budget']=1;self.assertFalse(verify(self.m,cert))
    def mutation(self,fn):
        cert=copy.deepcopy(self.run_case()['certificate']);fn(cert);self.assertFalse(verify(self.m,cert))
    def test_omitted_row(self):self.mutation(lambda c:c['rows'].pop())
    def test_duplicate_row(self):self.mutation(lambda c:c['rows'].append(c['rows'][0]))
    def test_reordered_rows(self):self.mutation(lambda c:c['rows'].reverse())
    def test_forged_action(self):self.mutation(lambda c:c['rows'][-1].update(selectedAction='Forged'))
    def test_forged_alternative(self):self.mutation(lambda c:c['rows'][-1].update(alternatives=[{'action':'Forged'}]))
    def test_forged_terminal_mass(self):self.mutation(lambda c:c['summary']['terminalDistribution'][0].update(probability='999'))
    def test_forged_reach(self):self.mutation(lambda c:c['summary']['policy'][0].update(reachProbability='0'))
    def test_forged_max_cost(self):self.mutation(lambda c:c['summary'].update(maxCost=0))
    def test_forged_summary(self):self.mutation(lambda c:c['summary']['metrics'].update(goalProbability='0'))
    def test_forged_formal_hash(self):self.mutation(lambda c:c.update(formalSha256='0'*64))
    def test_invalid_controls(self):
        for i,m in enumerate(invalid_models()):
            with self.subTest(i=i):self.assertEqual(reason(m)['decision'],'abstain')
    def test_inference_budget(self):self.assertEqual(reason(self.m,inference_budget=0)['reason'],'inference-work-budget')
    def test_verify_budget(self):self.assertEqual(reason(self.m,verification_budget=0)['reason'],'unverified-certificate-or-verifier-budget')
    def test_invalid_budgets(self):
        for b in (True,-1,MAX_WORK+1,1.5):
            self.assertEqual(reason(self.m,inference_budget=b)['decision'],'abstain')
            self.assertEqual(reason(self.m,verification_budget=b)['decision'],'abstain')
    def test_independent_oracle(self):evaluate_case(self.m)
    def test_stress(self):self.assertEqual(stress()['rows'],3600)

if __name__=='__main__':unittest.main()
