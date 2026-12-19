import copy
import unittest
from counterfactual_model import compile_input, reason, verify, MAX_WORK
from counterfactual_study import REJECT, stress

class CounterfactualTests(unittest.TestCase):
    def assertResult(self,m,o,d,q,l,label,**kw):
        r=reason(m,o,d,q,l,**kw)
        self.assertEqual(r.get('label'),label,r)
        self.assertEqual(r['decision'],'verified-conditional-counterfactual')
        self.assertTrue(verify(m,o,d,q,l,r['certificate']))
        self.assertFalse(r['sourceTruthVerified'])
        self.assertFalse(r['productionReady'])
        self.assertTrue(r['causalModelAssumed'])
        self.assertFalse(r['probabilitiesEstimated'])
        return r

    def test_chain_intervention(self):
        m='Input Rain. Rule Wet = Rain. Rule Alarm = Wet.'
        r=self.assertResult(m,'Observe Alarm = true.','Set Rain = false.','Alarm?','en','false')
        self.assertEqual(r['summary']['effect'],'decrease-only')
        self.assertTrue(r['summary']['necessaryChange'])

    def test_descendant_does_not_change_parent(self):
        m='Input Rain. Rule Wet = Rain.'
        r=self.assertResult(m,'Observe Wet = true.','Set Wet = false.','Rain?','en','true')
        self.assertEqual(r['summary']['effect'],'invariant')
        self.assertEqual(r['summary']['conditioningLabel'],'incompatible')

    def test_common_cause_condition_vs_do(self):
        m='Input Rain. Rule Wet = Rain. Rule Umbrella = Rain.'
        r=self.assertResult(m,'','Set Umbrella = true.','Wet?','en','undetermined')
        self.assertEqual(r['summary']['conditioningLabel'],'true')
        self.assertEqual(r['summary']['effect'],'invariant')

    def test_collider_abduction(self):
        m='Input Rain. Input Sprinkler. Rule Wet = (Rain or Sprinkler).'
        r=self.assertResult(m,'Observe Wet = true.','Set Rain = false.','Wet?','en','undetermined')
        self.assertEqual(r['summary']['compatibleContexts'],3)
        self.assertEqual(r['summary']['transitions'],{'00':0,'01':0,'10':1,'11':2})

    def test_contradictory_observations(self):
        m='Input Rain. Rule Wet = Rain.'
        r=reason(m,'Observe Rain = false. Observe Wet = true.','Set Wet = true.','Wet?','en')
        self.assertEqual(r['decision'],'abstain')
        self.assertEqual(r['reason'],'incompatible-observations')
        self.assertIsNone(r['label'])

    def test_intervention_not_observation(self):
        m='Input Rain. Rule Wet = Rain.'
        r=self.assertResult(m,'Observe Rain = false.','Set Wet = true.','Wet?','en','true')
        self.assertEqual(r['summary']['conditioningLabel'],'incompatible')
        self.assertEqual(r['summary']['effect'],'increase-only')

    def test_xor_mixed_direction(self):
        m='Input Rain. Input Switch. Rule Lamp = (Rain xor Switch).'
        r=self.assertResult(m,'','Set Rain = true.','Lamp?','en','undetermined')
        self.assertEqual(r['summary']['effect'],'mixed-direction')
        self.assertEqual(r['summary']['transitions'],{'00':1,'01':1,'10':1,'11':1})

    def test_no_intervention_identity(self):
        m='Input Rain. Rule Wet = Rain.'
        r=self.assertResult(m,'','','Wet?','en','undetermined')
        self.assertFalse(r['summary']['possibleChange'])
        self.assertEqual(r['summary']['conditioningLabel'],r['summary']['factualLabel'])

    def test_redundant_sufficient_path(self):
        m='Input Rain. Input Sprinkler. Rule Wet = (Rain or Sprinkler).'
        r=self.assertResult(m,'Observe Rain = true. Observe Sprinkler = true.','Set Rain = false.','Wet?','en','true')
        self.assertEqual(r['summary']['effect'],'invariant')

    def test_joint_intervention(self):
        m='Input Rain. Input Sprinkler. Rule Wet = (Rain or Sprinkler).'
        r=self.assertResult(m,'Observe Wet = true.','Set Rain = false. Set Sprinkler = false.','Wet?','en','false')
        self.assertTrue(r['summary']['necessaryChange'])

    def test_clamped_descendant_equation(self):
        m='Input Rain. Rule Wet = Rain. Rule Alarm = Wet.'
        r=self.assertResult(m,'Observe Rain = false.','Set Rain = true. Set Wet = false.','Alarm?','en','false')
        cert=r['certificate'];row=cert['worlds'][0]
        self.assertEqual(dict(zip(cert['variables'],row['counterfactual'])),{'Alarm':False,'Rain':True,'Wet':False})

    def test_observed_exogenous_context_retained(self):
        m='Input Rain. Input Switch. Rule Lamp = (Rain xor Switch).'
        r=self.assertResult(m,'Observe Switch = true. Observe Lamp = true.','Set Rain = true.','Lamp?','en','false')
        self.assertEqual(r['summary']['compatibleContexts'],1)
        self.assertEqual(r['certificate']['worlds'][0]['context'],[False,True])

    def test_observed_mediator_does_not_restrict_alternative(self):
        m='Input Rain. Rule Wet = Rain. Rule Alarm = Wet.'
        self.assertResult(m,'Observe Wet = true.','Set Rain = false.','Wet?','en','false')

    def test_query_boolean_group(self):
        m='Input Rain. Rule Wet = Rain. Rule Alarm = (not Wet).'
        self.assertResult(m,'Observe Rain = true.','Set Wet = false.','(Alarm and (not Wet))?','en','true')

    def test_constant_equation(self):
        m='Input Rain. Rule Wet = true. Rule Alarm = (not Wet).'
        self.assertResult(m,'','Set Wet = false.','Alarm?','en','true')

    def test_forward_declaration_and_order(self):
        m='Rule Alarm = Wet. Rule Wet = Rain. Input Rain.'
        p=compile_input(m,'','Set Rain = true.','Alarm?','en')
        self.assertEqual(p.order,('Wet','Alarm'))
        self.assertResult(m,'','Set Rain = true.','Alarm?','en','true')

    def test_albanian(self):
        m='Hyrje Rain. Rregull Wet = Rain. Rregull Alarm = (jo Wet).'
        self.assertResult(m,'Vëzhgo Wet = e vërtetë.','Vendos Rain = e pavërtetë.','Alarm?','sq','true')

    def test_french(self):
        m='Entrée Rain. Règle Wet = Rain. Règle Alarm = (non Wet).'
        self.assertResult(m,'Observer Wet = vrai.','Fixer Rain = faux.','Alarm?','fr','true')

    def test_mixed_neutral_query(self):
        m='Input Rain. Rregull Wet = Rain. Règle Alarm = (non Wet).'
        r=self.assertResult(m,'Observer Wet = vrai.','Vendos Rain = e pavërtetë.','Alarm?','auto','true')
        self.assertEqual(r['queryLanguage'],'neutral')
        self.assertEqual(r['modelLanguages'],['en','sq','fr'])
        self.assertEqual(r['observationLanguages'],['fr'])
        self.assertEqual(r['interventionLanguages'],['sq'])

    def test_mixed_explicit_query_language(self):
        m='Input Rain. Rregull Wet = Rain. Règle Alarm = (non Wet).'
        r=self.assertResult(m,'Observer Wet = vrai.','Vendos Rain = e pavërtetë.','(Alarm dhe (jo Wet))?','auto','true')
        self.assertEqual(r['queryLanguage'],'sq')

    def test_language_invariance(self):
        cases=[
         ('Input Rain. Rule Wet = Rain.','Observe Wet = true.','Set Rain = false.','(not Wet)?','en'),
         ('Hyrje Rain. Rregull Wet = Rain.','Vëzhgo Wet = e vërtetë.','Vendos Rain = e pavërtetë.','(jo Wet)?','sq'),
         ('Entrée Rain. Règle Wet = Rain.','Observer Wet = vrai.','Fixer Rain = faux.','(non Wet)?','fr')]
        cs=[self.assertResult(*args,'true')['certificate'] for args in cases]
        self.assertEqual(len({c['formalSha256'] for c in cs}),1)
        self.assertEqual(len({c['inputSha256'] for c in cs}),3)
        self.assertEqual(cs[0]['worlds'],cs[1]['worlds'])
        self.assertEqual(cs[1]['summary'],cs[2]['summary'])

    def test_declared_order_semantic_hash(self):
        m='Input Rain. Rule Wet = Rain.';m2='Rule Wet = Rain. Input Rain.'
        a=self.assertResult(m,'','Set Rain = true.','Wet?','en','true')['certificate']
        b=self.assertResult(m2,'','Set Rain = true.','Wet?','en','true')['certificate']
        self.assertEqual(a['formalSha256'],b['formalSha256'])
        self.assertNotEqual(a['inputSha256'],b['inputSha256'])
        self.assertFalse(verify(m2,'','Set Rain = true.','Wet?','en',a))

    def test_reject_controls(self):
        for l,m,o,d,q in REJECT:
            with self.subTest(l=l,m=m,o=o,d=d,q=q):
                self.assertEqual(reason(m,o,d,q,l)['decision'],'abstain')

    def base_cert(self):
        args=('Input Rain. Input Sprinkler. Rule Wet = (Rain or Sprinkler).','Observe Wet = true.','Set Rain = false.','Wet?','en')
        return args,self.assertResult(*args,'undetermined')['certificate']

    def test_missing_compatible_context_rejected(self):
        args,c=self.base_cert();c['worlds'].pop()
        self.assertFalse(verify(*args,c))

    def test_duplicate_context_rejected(self):
        args,c=self.base_cert();c['worlds'].append(copy.deepcopy(c['worlds'][0]))
        self.assertFalse(verify(*args,c))

    def test_reordered_contexts_rejected(self):
        args,c=self.base_cert();c['worlds'].reverse()
        self.assertFalse(verify(*args,c))

    def test_mutated_exogenous_context_rejected(self):
        args,c=self.base_cert();c['worlds'][0]['context'][0]=not c['worlds'][0]['context'][0]
        self.assertFalse(verify(*args,c))

    def test_tampered_factual_rejected(self):
        args,c=self.base_cert();c['worlds'][0]['factual'][0]=not c['worlds'][0]['factual'][0]
        self.assertFalse(verify(*args,c))

    def test_tampered_counterfactual_rejected(self):
        args,c=self.base_cert();c['worlds'][0]['counterfactual'][0]=not c['worlds'][0]['counterfactual'][0]
        self.assertFalse(verify(*args,c))

    def test_tampered_outcomes_rejected(self):
        args,c=self.base_cert()
        for field in ('factualOutcome','counterfactualOutcome','conditionCompatible'):
            bad=copy.deepcopy(c);bad['worlds'][0][field]=not bad['worlds'][0][field]
            self.assertFalse(verify(*args,bad))

    def test_tampered_summary_rejected(self):
        args,c=self.base_cert()
        for key,val in (('compatibleContexts',5),('compatibleContexts',True),('counterfactualLabel','true'),('effect','invariant'),('conditioningLabel','false'),('possibleChange',1)):
            bad=copy.deepcopy(c);bad['summary'][key]=val
            self.assertFalse(verify(*args,bad))

    def test_tampered_transition_rejected(self):
        args,c=self.base_cert();c['summary']['transitions']['10']+=1
        self.assertFalse(verify(*args,c))

    def test_bit_type_strict(self):
        args,c=self.base_cert();c['worlds'][0]['factual'][0]=int(c['worlds'][0]['factual'][0])
        self.assertFalse(verify(*args,c))

    def test_certificate_input_binding(self):
        args,c=self.base_cert();m,o,d,q,l=args
        for changed in ((m+' ',o,d,q,l),(m,'',d,q,l),(m,o,'Set Rain = true.',q,l),(m,o,d,'Rain?',l),(m,o,d,q,'auto')):
            self.assertFalse(verify(*changed,c))

    def test_bad_certificate(self):
        args,c=self.base_cert()
        for bad in (None,[],{'summary':c['summary']}):
            self.assertFalse(verify(*args,bad))

    def test_budget_abstains(self):
        m='Input Rain. Rule Wet = Rain.'
        args=(m,'','Set Rain = false.','Wet?','en')
        self.assertEqual(reason(*args,budget=0)['decision'],'abstain')
        self.assertEqual(reason(*args,verification_budget=0)['decision'],'abstain')

    def test_bad_budget(self):
        m='Input Rain. Rule Wet = Rain.'
        for budget in (True,-1,MAX_WORK+1,1.5):
            self.assertEqual(reason(m,'','','Wet?','en',budget=budget)['decision'],'abstain')

    def test_model_variable_bounds(self):
        m=' '.join('Input N'+chr(97+i//26)+chr(97+i%26)+'.' for i in range(13))
        self.assertEqual(reason(m,'','','Naa?','en')['decision'],'abstain')

    def test_depth_bounds(self):
        q='Rain'
        for _ in range(10):q='(not '+q+')'
        self.assertEqual(reason('Input Rain.','','',q+'?','en')['decision'],'abstain')

    def test_stress_all_4096_contexts(self):
        report=stress()
        self.assertEqual(report['compatibleContexts'],4096)
        self.assertEqual(report['transitions']['10'],4095)
        self.assertTrue(report['verification_passed'])

if __name__=='__main__':unittest.main()
