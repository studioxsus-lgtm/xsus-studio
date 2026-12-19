import copy
import unittest
from probabilistic_model import compile_input, reason, verify, MAX_WEIGHT_WORK
from probabilistic_study import REJECT, stress

class ProbabilisticTests(unittest.TestCase):
    def assertProbability(self,m,p,o,d,q,l,lo,hi=None,**kw):
        r=reason(m,p,o,d,q,l,**kw)
        self.assertEqual(r.get('probability'),{'lower':lo,'upper':lo if hi is None else hi},r)
        self.assertEqual(r['decision'],'verified-conditional-probability')
        self.assertTrue(verify(m,p,o,d,q,l,r['certificate']))
        self.assertFalse(r['productionReady'])
        self.assertFalse(r['sourceTruthVerified'])
        self.assertTrue(r['independentPriorsAssumed'])
        self.assertTrue(r['exactRational'])
        self.assertFalse(r['empiricalCalibration'])
        return r

    def test_exact_prior(self):
        self.assertProbability('Input Rain.','Probability Rain = 1/3.','','','Rain?','en','1/3')

    def test_interval_prior(self):
        self.assertProbability('Input Rain.','Probability Rain = [1/4, 3/4].','','','Rain?','en','1/4','3/4')

    def test_probability_zero_and_one(self):
        for p in ('0','1'):
            self.assertProbability('Input Rain.','Probability Rain = '+p+'.','','','Rain?','en',p)

    def test_probability_reduced_fraction(self):
        self.assertProbability('Input Rain.','Probability Rain = 5000/10000.','','','Rain?','en','1/2')

    def test_independent_and(self):
        m='Input Rain. Input Wind. Rule Alarm = (Rain and Wind).'
        self.assertProbability(m,'Probability Rain = 1/3. Probability Wind = 2/5.','','','Alarm?','en','2/15')

    def test_independent_or(self):
        m='Input Rain. Input Wind. Rule Alarm = (Rain or Wind).'
        self.assertProbability(m,'Probability Rain = 1/4. Probability Wind = 1/2.','','','Alarm?','en','5/8')

    def test_independent_xor(self):
        m='Input Rain. Input Wind. Rule Alarm = (Rain xor Wind).'
        self.assertProbability(m,'Probability Rain = 1/4. Probability Wind = 1/2.','','','Alarm?','en','1/2')

    def test_not_probability(self):
        self.assertProbability('Input Rain.','Probability Rain = 2/3.','','','(not Rain)?','en','1/3')

    def test_bayesian_update(self):
        m='Input Rain. Input Sprinkler. Rule Wet = (Rain or Sprinkler).'
        r=self.assertProbability(m,'Probability Rain = 1/4. Probability Sprinkler = 1/2.','Observe Wet = true.','','Rain?','en','2/5')
        self.assertEqual(r['summary']['evidenceProbability'],{'lower':'5/8','upper':'5/8'})

    def test_counterfactual_conditioned_probability(self):
        m='Input Rain. Input Sprinkler. Rule Wet = (Rain or Sprinkler).'
        r=self.assertProbability(m,'Probability Rain = 1/4. Probability Sprinkler = 1/2.','Observe Wet = true.','Set Rain = false.','Wet?','en','4/5')
        self.assertEqual(r['summary']['factualProbability'],{'lower':'1','upper':'1'})
        self.assertEqual(r['summary']['riskDifference'],{'lower':'-1/5','upper':'-1/5'})
        self.assertEqual(r['summary']['changeProbability'],{'lower':'1/5','upper':'1/5'})
        self.assertEqual(r['summary']['conditioningProbability'],{'lower':'1','upper':'1'})

    def test_interval_conditional_ratio(self):
        m='Input Rain. Input Sprinkler. Rule Wet = (Rain or Sprinkler).'
        r=self.assertProbability(m,'Probability Rain = 1/4. Probability Sprinkler = [1/4, 3/4].','Observe Wet = true.','Set Rain = false.','Wet?','en','4/7','12/13')
        self.assertEqual(r['summary']['riskDifference'],{'lower':'-3/7','upper':'-1/13'})
        self.assertEqual(r['summary']['changeProbability'],{'lower':'1/13','upper':'3/7'})

    def test_evidence_zero_at_corner(self):
        r=self.assertProbability('Input Rain.','Probability Rain = [0, 1].','Observe Rain = true.','','Rain?','en','1')
        self.assertEqual(r['summary']['evidenceDefinedCorners'],1)
        self.assertTrue(r['summary']['evidenceMayBeImpossible'])
        self.assertEqual(r['summary']['evidenceProbability'],{'lower':'0','upper':'1'})

    def test_zero_evidence_everywhere(self):
        r=reason('Input Rain.','Probability Rain = 0.','Observe Rain = true.','','Rain?','en')
        self.assertEqual(r['decision'],'abstain')
        self.assertEqual(r['reason'],'zero-evidence-probability')
        self.assertIsNone(r['probability'])

    def test_structural_incompatibility_distinct(self):
        r=reason('Input Rain. Rule Wet = Rain.','Probability Rain = 1/2.','Observe Rain = true. Observe Wet = false.','','Wet?','en')
        self.assertEqual(r['decision'],'abstain')
        self.assertEqual(r['reason'],'incompatible-structural-observations')

    def test_conditioning_impossible_do_valid(self):
        m='Input Rain. Rule Wet = Rain.'
        r=self.assertProbability(m,'Probability Rain = 0.','','Set Rain = true.','Wet?','en','1')
        self.assertIsNone(r['summary']['conditioningProbability'])
        self.assertTrue(r['summary']['conditioningMayBeImpossible'])
        self.assertEqual(r['summary']['riskDifference'],{'lower':'1','upper':'1'})

    def test_conditioning_vs_intervention_common_cause(self):
        m='Input Rain. Rule Wet = Rain. Rule Umbrella = Rain.'
        r=self.assertProbability(m,'Probability Rain = 1/3.','','Set Umbrella = true.','Wet?','en','1/3')
        self.assertEqual(r['summary']['conditioningProbability'],{'lower':'1','upper':'1'})
        self.assertEqual(r['summary']['riskDifference'],{'lower':'0','upper':'0'})

    def test_fixed_context_counterfactual(self):
        m='Input Rain. Input Wind. Rule Wet = (Rain xor Wind).'
        r=self.assertProbability(m,'Probability Rain = 1/3. Probability Wind = 1/3.','Observe Wet = true.','Set Rain = true.','Wet?','en','1/2')
        self.assertEqual(r['summary']['changeProbability'],{'lower':'1/2','upper':'1/2'})

    def test_mixed_direction_zero_average(self):
        m='Input Rain. Input Wind. Rule Wet = (Rain xor Wind).'
        r=self.assertProbability(m,'Probability Rain = 1/2. Probability Wind = 1/2.','','Set Rain = true.','Wet?','en','1/2')
        self.assertEqual(r['summary']['riskDifference'],{'lower':'0','upper':'0'})
        self.assertEqual(r['summary']['changeProbability'],{'lower':'1/2','upper':'1/2'})
        self.assertEqual(r['summary']['transitionProbabilities']['01'],{'lower':'1/4','upper':'1/4'})
        self.assertEqual(r['summary']['transitionProbabilities']['10'],{'lower':'1/4','upper':'1/4'})

    def test_joint_intervention(self):
        m='Input Rain. Input Wind. Rule Wet = (Rain or Wind).'
        self.assertProbability(m,'Probability Rain = 1/3. Probability Wind = 1/3.','','Set Rain = false. Set Wind = false.','Wet?','en','0')

    def test_multiple_interval_corner_count(self):
        m='Input Rain. Input Wind. Rule Wet = (Rain and Wind).'
        r=self.assertProbability(m,'Probability Rain = [1/4, 3/4]. Probability Wind = [1/4, 3/4].','','','Wet?','en','1/16','9/16')
        self.assertEqual(r['summary']['corners'],4)

    def test_degenerate_interval_as_point(self):
        r=self.assertProbability('Input Rain.','Probability Rain = [1/2, 1/2].','','','Rain?','en','1/2')
        self.assertEqual(r['summary']['corners'],1)

    def test_zero_condition_corner_valid_range(self):
        r=self.assertProbability('Input Rain.','Probability Rain = [0, 1].','','Set Rain = true.','Rain?','en','1')
        self.assertEqual(r['summary']['conditioningDefinedCorners'],1)
        self.assertTrue(r['summary']['conditioningMayBeImpossible'])
        self.assertEqual(r['summary']['conditioningProbability'],{'lower':'1','upper':'1'})

    def test_albanian(self):
        self.assertProbability('Hyrje Rain. Rregull Wet = Rain.','Probabilitet Rain = [1/3, 2/3].','','','Wet?','sq','1/3','2/3')

    def test_french(self):
        self.assertProbability('Entrée Rain. Règle Wet = Rain.','Probabilité Rain = 2/3.','','Fixer Rain = faux.','Wet?','fr','0')

    def test_mixed(self):
        m='Input Rain. Hyrje Wind. Règle Wet = (Rain et Wind).'
        r=self.assertProbability(m,'Probabilité Rain = 1/3. Probabilitet Wind = 1/2.','','','Wet?','auto','1/6')
        self.assertEqual(r['priorLanguages'],['fr','sq'])

    def test_translation_invariance(self):
        triples=[
          ('Input Rain. Rule Wet = Rain.','Probability Rain = [1/4, 3/4].','','Set Rain = false.','Wet?','en'),
          ('Hyrje Rain. Rregull Wet = Rain.','Probabilitet Rain = [1/4, 3/4].','','Vendos Rain = e pavërtetë.','Wet?','sq'),
          ('Entrée Rain. Règle Wet = Rain.','Probabilité Rain = [1/4, 3/4].','','Fixer Rain = faux.','Wet?','fr')]
        cs=[self.assertProbability(*args,'0')['certificate'] for args in triples]
        self.assertEqual(len({c['formalSha256'] for c in cs}),1)
        self.assertEqual(len({c['inputSha256'] for c in cs}),3)
        self.assertEqual(cs[0]['corners'],cs[1]['corners'])
        self.assertEqual(cs[0]['summary'],cs[2]['summary'])

    def test_prior_order_and_canonical_value(self):
        m='Input Rain. Input Wind. Rule Wet = (Rain and Wind).'
        a=self.assertProbability(m,'Probability Rain = 1/2. Probability Wind = 1/2.','','','Wet?','en','1/4')['certificate']
        b=self.assertProbability(m,'Probability Wind = 2/4. Probability Rain = [1/2, 1/2].','','','Wet?','en','1/4')['certificate']
        self.assertEqual(a['formalSha256'],b['formalSha256'])
        self.assertNotEqual(a['inputSha256'],b['inputSha256'])

    def test_reject_controls(self):
        for l,m,p,o,d,q in REJECT:
            with self.subTest(l=l,m=m,p=p):
                self.assertEqual(reason(m,p,o,d,q,l)['decision'],'abstain')

    def base_cert(self):
        args=('Input Rain. Input Wind. Rule Wet = (Rain or Wind).','Probability Rain = [1/4, 3/4]. Probability Wind = 1/2.',
              'Observe Wet = true.','Set Rain = false.','Wet?','en')
        return args,self.assertProbability(*args,'4/7','4/5')['certificate']

    def test_missing_corner_rejected(self):
        args,c=self.base_cert();c['corners'].pop()
        self.assertFalse(verify(*args,c))

    def test_duplicate_or_reordered_corner_rejected(self):
        args,c=self.base_cert()
        for how in ('duplicate','reverse'):
            bad=copy.deepcopy(c)
            if how=='duplicate':bad['corners'][1]=copy.deepcopy(bad['corners'][0])
            else:bad['corners'].reverse()
            self.assertFalse(verify(*args,bad))

    def test_tampered_prior_rejected(self):
        args,c=self.base_cert();c['priors'][0][1]='1/3'
        self.assertFalse(verify(*args,c))

    def test_tampered_corner_masses(self):
        args,c=self.base_cert()
        for field in ('evidenceMass','conditioningMass','conditioningTrueMass'):
            bad=copy.deepcopy(c);bad['corners'][0][field]='2';self.assertFalse(verify(*args,bad))
        c['corners'][0]['transitionMass']['00']='1'
        self.assertFalse(verify(*args,c))

    def test_tampered_corner_parameter(self):
        args,c=self.base_cert();c['corners'][0]['parameters'][0]='1/2'
        self.assertFalse(verify(*args,c))

    def test_tampered_summary(self):
        args,c=self.base_cert()
        for key,val in (('evidenceDefinedCorners',True),('corners',7),('riskDifference',{'lower':'0','upper':'0'}),('evidenceMayBeImpossible',True)):
            bad=copy.deepcopy(c);bad['summary'][key]=val;self.assertFalse(verify(*args,bad))
        c['summary']['counterfactualProbability']['upper']='1'
        self.assertFalse(verify(*args,c))

    def test_tampered_structural_world(self):
        args,c=self.base_cert();c['structuralCertificate']['worlds'].pop()
        self.assertFalse(verify(*args,c))

    def test_input_binding(self):
        args,c=self.base_cert()
        for i in range(5):
            wrong=list(args);wrong[i]+=' '
            self.assertFalse(verify(*wrong,c))

    def test_bad_certificate(self):
        args,c=self.base_cert()
        for bad in (None,[],{'summary':c['summary']}):
            self.assertFalse(verify(*args,bad))

    def test_budget_abstention(self):
        args=('Input Rain. Rule Wet = Rain.','Probability Rain = 1/2.','','','Wet?','en')
        for field in ('source_budget','weight_budget','source_verification_budget','weight_verification_budget'):
            self.assertEqual(reason(*args,**{field:0})['decision'],'abstain')

    def test_invalid_budget(self):
        args=('Input Rain.','Probability Rain = 1/2.','','','Rain?','en')
        for b in (-1,True,MAX_WEIGHT_WORK+1,1.5):
            self.assertEqual(reason(*args,weight_budget=b)['decision'],'abstain')

    def test_interval_dimension_bound(self):
        names=['N'+chr(97+i//26)+chr(97+i%26) for i in range(9)]
        m=' '.join('Input '+n+'.' for n in names)
        p=' '.join('Probability '+n+' = [0, 1].' for n in names)
        self.assertEqual(reason(m,p,'','',names[0]+'?','en')['decision'],'abstain')

    def test_stress(self):
        s=stress()
        self.assertEqual(s['fixedPriorContexts'],4096)
        self.assertEqual(s['intervalCorners'],64)
        self.assertTrue(s['intervalVerified'])

if __name__=='__main__':unittest.main()
