import copy
import unittest
from decision_model import reason, verify, compile_input, payoff
from decision_study import malformed_controls, stress

class DecisionTests(unittest.TestCase):
    def setUp(self):
        self.args=['Input Coin. Rule Success = Coin.','Probability Coin = [1/4, 3/4].','',
                   [dict(name='Risky',interventions='',cost='0'),dict(name='Safe',interventions='Set Success = true.',cost='8')],
                   [dict(query='Success?',whenTrue='12',whenFalse='0')],[],None,'en']

    def run_case(self, **kw):
        r=reason(*self.args,**kw)
        self.assertIn(r['decision'],('verified-conditional-action-analysis','verified-no-feasible-action'),r)
        self.assertTrue(verify(*self.args,r['certificate']))
        for k in ('productionReady','sourceTruthVerified','actionsExecuted'):self.assertFalse(r[k])
        return r

    def summary(self):
        return self.run_case()['summary']

    def test_exact_bounds(self):
        s=self.summary()
        self.assertEqual(s['actions']['Risky']['expectedUtility'],{'lower':'3','upper':'9'})
        self.assertEqual(s['actions']['Safe']['expectedUtility'],{'lower':'4','upper':'4'})

    def test_maximin(self):self.assertEqual(self.summary()['maximin'],['Safe'])
    def test_minimax(self):self.assertEqual(self.summary()['minimaxRegret'],['Risky'])
    def test_regret_exact(self):
        a=self.summary()['actions'];self.assertEqual(a['Risky']['worstRegret'],'1');self.assertEqual(a['Safe']['worstRegret'],'5')
    def test_disagree(self):self.assertEqual(self.summary()['consensus'],[])
    def test_point_prior(self):
        self.args[1]='Probability Coin = 1/2.'
        s=self.summary();self.assertEqual(s['pointwiseOptimal'],['Risky']);self.assertEqual(s['maximin'],['Risky'])
    def test_ties(self):
        self.args[3][1]['interventions']='';self.args[3][1]['cost']='0'
        s=self.summary()
        for k in ('maximin','minimaxRegret','pointwiseOptimal','consensus'):self.assertEqual(s[k],['Risky','Safe'])
    def test_dominance(self):
        self.args[3][1]['cost']='1'
        s=self.summary();self.assertEqual(s['actions']['Risky']['dominatedBy'],['Safe']);self.assertEqual(s['pointwiseOptimal'],['Safe'])
    def test_paired_regret(self):
        self.args[3][1]['interventions']='';self.args[3][1]['cost']='1'
        s=self.summary();self.assertEqual(s['actions']['Safe']['worstRegret'],'1')
    def test_fractional_utility(self):
        self.args[4][0].update(whenTrue='1/3',whenFalse='-1/3')
        self.assertEqual(self.summary()['actions']['Risky']['expectedUtility'],{'lower':'-1/6','upper':'1/6'})
    def test_multiple_terms(self):
        self.args[4].append(dict(query='(not Success)?',whenTrue='4',whenFalse='-2'))
        self.assertEqual(self.summary()['actions']['Risky']['expectedUtility'],{'lower':'11/2','upper':'17/2'})
    def test_zero_risk(self):
        self.args[5]=[dict(query='(not Success)?',maxProbability='0')]
        s=self.summary();self.assertEqual(s['feasibleActions'],['Safe']);self.assertIsNone(s['actions']['Risky']['worstRegret'])
    def test_risk_bound_equality(self):
        self.args[5]=[dict(query='(not Success)?',maxProbability='3/4')]
        self.assertEqual(self.summary()['feasibleActions'],['Risky','Safe'])
    def test_risk_values(self):
        self.args[5]=[dict(query='(not Success)?',maxProbability='1')]
        self.assertEqual(self.summary()['actions']['Risky']['riskProbabilities'],[{'lower':'1/4','upper':'3/4'}])
    def test_budget(self):
        self.args[6]='7';self.assertEqual(self.summary()['feasibleActions'],['Risky'])
    def test_budget_equality(self):
        self.args[6]='8';self.assertEqual(self.summary()['feasibleActions'],['Risky','Safe'])
    def test_no_feasible(self):
        self.args[5]=[dict(query='(not Success)?',maxProbability='0')];self.args[6]='7'
        r=self.run_case();self.assertEqual(r['decision'],'verified-no-feasible-action')
        self.assertEqual(r['summary']['maximin'],[])
    def test_multiple_constraints(self):
        self.args[5]=[dict(query='(not Success)?',maxProbability='0'),dict(query='Success?',maxProbability='3/4')]
        s=self.summary();self.assertEqual(s['feasibleActions'],[])
        self.assertEqual(s['actions']['Safe']['violations'],['risk-2'])
    def test_zero_evidence(self):
        self.args[1]='Probability Coin = 0.';self.args[2]='Observe Coin = true.'
        r=reason(*self.args);self.assertEqual(r['reason'],'zero-evidence-probability');self.assertNotIn('certificate',r)
    def test_partial_zero_evidence(self):
        self.args[1]='Probability Coin = [0, 1].';self.args[2]='Observe Coin = true.'
        s=self.summary();self.assertTrue(s['evidenceMayBeImpossible']);self.assertEqual(s['definedCorners'],1)
        self.assertEqual(s['actions']['Risky']['expectedUtility'],{'lower':'12','upper':'12'})
    def test_incompatible_evidence(self):
        self.args[2]='Observe Coin = true. Observe Success = false.'
        self.assertEqual(reason(*self.args)['reason'],'incompatible-structural-observations')
    def test_factual_context(self):
        self.args[2]='Observe Success = false.'
        self.assertEqual(self.summary()['actions']['Safe']['expectedUtility'],{'lower':'4','upper':'4'})
    def test_noncausal_intervention(self):
        self.args[3][1]['interventions']='Set Success = true.'
        self.args[4][0]['query']='Coin?';a=self.summary()['actions']
        self.assertEqual(a['Safe']['expectedUtility'],{'lower':'-5','upper':'1'})
    def test_canonical_hash(self):
        a=compile_input(*self.args);self.args[3].reverse();b=compile_input(*self.args)
        self.assertEqual(a.formal_sha256,b.formal_sha256);self.assertNotEqual(a.input_sha256,b.input_sha256)
    def test_action_order(self):
        old=self.summary();self.args[3].reverse();self.assertEqual(old,self.summary())
    def test_input_binding(self):
        cert=self.run_case()['certificate'];self.args[4][0]['whenTrue']='13';self.assertFalse(verify(*self.args,cert))
    def test_bad_controls(self):
        for i,args in enumerate(malformed_controls()):
            with self.subTest(i=i):self.assertEqual(reason(*args)['decision'],'abstain')
    def mutation(self, fn):
        cert=copy.deepcopy(self.run_case()['certificate']);fn(cert);self.assertFalse(verify(*self.args,cert))
    def test_mutated_source(self):self.mutation(lambda c:c['sourceCertificates'][0]['certificate']['worlds'].pop())
    def test_omitted_corner(self):self.mutation(lambda c:c['corners'].pop())
    def test_reordered_corners(self):self.mutation(lambda c:c['corners'].reverse())
    def test_forged_evidence(self):self.mutation(lambda c:c['corners'][0].update(evidenceMass='0'))
    def test_forged_winner(self):self.mutation(lambda c:c['summary'].update(maximin=['Risky']))
    def test_forged_regret(self):self.mutation(lambda c:c['summary']['actions']['Risky'].update(worstRegret='0'))
    def test_forged_feasibility(self):self.mutation(lambda c:c['summary'].update(feasibleActions=[]))
    def test_forged_cost(self):self.mutation(lambda c:c['actionSettings'][0].update(cost='50'))
    def test_decision_budget(self):self.assertEqual(reason(*self.args,decision_budget=0)['reason'],'inference-work-budget')
    def test_source_budget(self):self.assertEqual(reason(*self.args,source_budget=0)['reason'],'inference-work-budget')
    def test_verifier_budget(self):
        self.assertEqual(reason(*self.args,decision_verification_budget=0)['reason'],'unverified-certificate-or-verifier-budget')
        self.assertEqual(reason(*self.args,source_verification_budget=0)['reason'],'unverified-certificate-or-verifier-budget')
    def test_invalid_budget(self):
        for v in (True,-1,1.5,999999999):
            self.assertEqual(reason(*self.args,decision_budget=v)['decision'],'abstain')
    def test_payoff_bounds(self):
        self.assertEqual(str(payoff('-1000000/10000')),'-100')
        for s in ('1000001','1/10001','+1','01','1.0','1/0'):
            with self.assertRaises(ValueError):payoff(s)
    def test_stress(self):
        s=stress();self.assertTrue(s['verificationPassed']);self.assertEqual(s['contexts'],4096)

if __name__=='__main__':unittest.main()
