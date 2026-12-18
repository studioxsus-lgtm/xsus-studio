import copy
import unittest
from compositional_model import compile_input, reason, verify, MAX_WORK
from compositional_study import REJECT, truth_table, stress
from formalization_model import reason as previous_reason

class CompositionalTests(unittest.TestCase):
    def assertLabel(self,t,q,l,label,**kw):
        r=reason(t,q,l,**kw)
        self.assertEqual(r.get('label'),label,r)
        self.assertTrue(verify(t,q,l,r['certificate']))
        self.assertFalse(r['productionReady'])
        self.assertFalse(r['sourceTruthVerified'])
        return r

    def test_four_variable_chain(self):
        t='Arta knows Besa. Besa knows Drita. Drita knows Elira. If X knows Y and Y knows Z and Z knows W then X helps W.'
        r=self.assertLabel(t,'Arta helps Elira?','en','true')
        self.assertEqual(r['stats']['maxBindingArity'],4)
        self.assertEqual(r['certificate']['proofDag'][-1]['binding'],{'?x':'Arta','?y':'Besa','?z':'Drita','?w':'Elira'})

    def test_repeated_variables_diamond(self):
        t='Arta knows Besa. Arta sees Drita. Besa helps Elira. Drita follows Elira. If X knows Y and X sees Z and Y helps W and Z follows W then X trusts W.'
        self.assertLabel(t,'Arta trusts Elira?','en','true')
        self.assertLabel(t.replace('Drita follows Elira.','Drita follows Arta.'),'Arta trusts Elira?','en','unknown')

    def test_reversed_negative_relation(self):
        t='Besa nuk njeh Arta. Besa sheh Drita. Elira nuk ndjek Drita. Nëse Y nuk njeh X dhe Y sheh Z dhe W nuk ndjek Z atëherë X ndihmon W.'
        self.assertLabel(t,'Arta ndihmon Elira?','sq','true')

    def test_native_french_four_variables(self):
        t='Arta connaît Besa. Besa voit Drita. Drita suit Elira. Si X connaît Y et Y voit Z et Z suit W alors X aide W.'
        self.assertLabel(t,'Arta aide Elira?','fr','true')

    def test_query_translation_invariance(self):
        triples=[
            ('Arta knows Besa. Besa sees Drita. Drita follows Elira. Elira is calm. If X knows Y and Y sees Z and Z follows W then X helps W.','(Arta helps Elira and Elira is calm)?','en'),
            ('Arta njeh Besa. Besa sheh Drita. Drita ndjek Elira. Elira është e qetë. Nëse X njeh Y dhe Y sheh Z dhe Z ndjek W atëherë X ndihmon W.','(Arta ndihmon Elira dhe Elira është e qetë)?','sq'),
            ('Arta connaît Besa. Besa voit Drita. Drita suit Elira. Elira est calme. Si X connaît Y et Y voit Z et Z suit W alors X aide W.','(Arta aide Elira et Elira est calme)?','fr')]
        cs=[self.assertLabel(t,q,l,'true')['certificate'] for t,q,l in triples]
        self.assertEqual(len({c['formalSha256'] for c in cs}),1)
        self.assertEqual(len({c['inputSha256'] for c in cs}),3)
        self.assertEqual(cs[0]['proofDag'],cs[1]['proofDag'])
        self.assertEqual(cs[0]['queryEvidence'],cs[2]['queryEvidence'])

    def test_mixed_theory(self):
        t='Arta knows Besa. Besa sheh Drita. Drita suit Elira. Si X connaît Y et Y voit Z et Z suit W alors X aide W. Elira është e qetë.'
        r=self.assertLabel(t,'(Arta ndihmon Elira dhe Elira është e qetë)?','auto','true')
        self.assertEqual(r['sourceLanguages'],[['s1','en'],['s2','sq'],['s3','fr'],['s4','fr'],['s5','sq']])
        self.assertEqual(r['queryLanguage'],'sq')

    def test_disconnected_join(self):
        t='Arta knows Besa. Drita sees Elira. Besa is ready. Drita is calm. If X knows Y and Z sees W and Y is ready and Z is calm then X helps W.'
        self.assertLabel(t,'Arta helps Elira?','en','true')

    def test_constant_pivot_and_distinct_binding(self):
        t='Arta knows Besa. Besa sees Drita. Drita follows Elira. Elira is ready. If X knows Besa and Besa sees Y and Y follows Z and Z is ready then X helps Z.'
        self.assertLabel(t,'Arta helps Elira?','en','true')
        self.assertLabel(t,'Elira helps Arta?','en','unknown')

    def test_derived_rounds(self):
        t='Arta knows Besa. Besa knows Drita. Drita knows Elira. If X knows Y and Y knows Z and Z knows W then X helps W. If X helps Y then X is kind. If X is kind then X is calm.'
        r=self.assertLabel(t,'(Arta helps Elira and Arta is calm)?','en','true')
        self.assertEqual(r['stats']['rounds'],3)

    def test_transitive_cycle(self):
        t='Arta knows Besa. Besa knows Drita. Drita knows Arta. If X knows Y and Y knows Z then X knows Z.'
        r=self.assertLabel(t,'(Arta knows Arta and Besa knows Besa)?','en','true')
        self.assertEqual(r['stats']['closureAtoms'],9)

    def test_cycle_without_seed(self):
        t='Arta is calm. If X is ready then X is active. If X is active then X is ready.'
        self.assertLabel(t,'(Arta is ready or Arta is active)?','en','unknown')

    def test_and_false_even_when_other_unknown(self):
        self.assertLabel('Arta is not calm.','(Arta is calm and Besa is active)?','en','false')

    def test_or_true_even_when_other_unknown(self):
        self.assertLabel('Arta is calm.','(Arta is calm or Besa is active)?','en','true')

    def test_and_conflict_with_truth(self):
        self.assertLabel('Arta is calm. Arta is not calm. Besa is active.','(Arta is calm and Besa is active)?','en','conflict')

    def test_or_conflict_with_falsehood(self):
        self.assertLabel('Arta is calm. Arta is not calm. Besa is not active.','(Arta is calm or Besa is active)?','en','conflict')

    def test_nested_scope(self):
        t='Arta is calm. Besa is not active. Drita is not ready.'
        self.assertLabel(t,'((Arta is calm or Besa is active) and Drita is ready)?','en','false')
        self.assertLabel(t,'(Arta is calm or (Besa is active and Drita is ready))?','en','true')

    def test_negated_literal_in_composite(self):
        self.assertLabel('Arta is not calm. Besa is active.','(Arta is not calm and Besa is active)?','en','true')

    def test_conflict_does_not_explode(self):
        self.assertLabel('Arta is calm. Arta is not calm.','(Besa is ready or Drita is active)?','en','unknown')

    def test_truth_table_full(self):
        self.assertEqual(truth_table(),{'total':96,'passed':96})

    def test_nary_connectives(self):
        t='Arta is calm. Besa is active. Drita is ready.'
        self.assertLabel(t,'(Arta is calm and Besa is active and Drita is ready)?','en','true')
        self.assertLabel(t,'(Arta is calm or Besa is not active or Drita is not ready)?','en','true')

    def test_rejection_controls(self):
        for l,t,q in REJECT:
            with self.subTest(l=l,t=t,q=q):self.assertEqual(reason(t,q,l)['decision'],'abstain')

    def test_tampered_derived_binding(self):
        t='Arta knows Besa. Besa knows Drita. Drita knows Elira. If X knows Y and Y knows Z and Z knows W then X helps W.'
        q='Arta helps Elira?';c=self.assertLabel(t,q,'en','true')['certificate']
        bad=copy.deepcopy(c);bad['proofDag'][-1]['binding']['?z']='Besa'
        self.assertFalse(verify(t,q,'en',bad))
        bad=copy.deepcopy(c);bad['proofDag'][-1]['binding'].pop('?z')
        self.assertFalse(verify(t,q,'en',bad))

    def test_tampered_premise_order(self):
        t='Arta is calm. Arta is active. If X is calm and X is active then X is ready.'
        q='Arta is ready?';c=self.assertLabel(t,q,'en','true')['certificate']
        c['proofDag'][-1]['premises'].reverse()
        self.assertFalse(verify(t,q,'en',c))

    def test_missing_derived_node_rejected_even_when_query_unknown(self):
        t='Arta is calm. If X is calm then X is active.'
        q='Besa is ready?';c=self.assertLabel(t,q,'en','unknown')['certificate']
        c['proofDag'].pop()
        self.assertFalse(verify(t,q,'en',c))

    def test_injected_unjustified_fact_rejected(self):
        t='Arta is calm.';q='Arta is ready?'
        c=self.assertLabel(t,q,'en','unknown')['certificate']
        c['proofDag'].append(dict(atom=['Arta','ready',None,True],source='s1',binding={},premises=[]))
        self.assertFalse(verify(t,q,'en',c))

    def test_missing_source_rejected(self):
        t='Arta is calm. Besa is active.';q='Arta is calm?'
        c=self.assertLabel(t,q,'en','true')['certificate'];c['proofDag'].pop()
        self.assertFalse(verify(t,q,'en',c))

    def test_tampered_evidence_operator_and_leaf(self):
        t='Arta is calm. Besa is active.';q='(Arta is calm and Besa is active)?'
        c=self.assertLabel(t,q,'en','true')['certificate']
        for field,value in [('kind','or'),('positive',False),('children',[])]:
            bad=copy.deepcopy(c);bad['queryEvidence'][field]=value
            self.assertFalse(verify(t,q,'en',bad))
        bad=copy.deepcopy(c);bad['queryEvidence']['children'][0]['atom'][3]=1
        self.assertFalse(verify(t,q,'en',bad))

    def test_certificate_identity(self):
        t='Arta is calm.';q='Arta is calm?'
        c=self.assertLabel(t,q,'en','true')['certificate']
        for tt,qq,ll in ((t+' ',q,'en'),(t,'Arta is not calm?','en'),(t,q,'auto')):
            self.assertFalse(verify(tt,qq,ll,c))

    def test_bad_certificate_types(self):
        for c in (None,[],{'label':'true'}):
            self.assertFalse(verify('Arta is calm.','Arta is calm?','en',c))

    def test_cycle_forgery_not_a_proof(self):
        t='Arta is calm. If X is ready then X is active. If X is active then X is ready.'
        q='Arta is ready?';c=self.assertLabel(t,q,'en','unknown')['certificate']
        c['proofDag']+=[
          dict(atom=['Arta','ready',None,True],source='s3',binding={'?x':'Arta'},premises=[['Arta','active',None,True]]),
          dict(atom=['Arta','active',None,True],source='s2',binding={'?x':'Arta'},premises=[['Arta','ready',None,True]])]
        self.assertFalse(verify(t,q,'en',c))

    def test_budget_fail_closed(self):
        t='Arta is calm. If X is calm then X is ready.'
        q='Arta is ready?'
        self.assertEqual(reason(t,q,'en',budget=0)['decision'],'abstain')
        self.assertEqual(reason(t,q,'en',verification_budget=0)['decision'],'abstain')
        self.assertLabel(t,q,'en','true')

    def test_budget_invalid_types(self):
        for b in (-1,True,MAX_WORK+1,1.5):
            self.assertEqual(reason('Arta is calm.','Arta is calm?','en',budget=b)['decision'],'abstain')

    def test_no_rules_zero_budget(self):
        self.assertLabel('Arta is calm.','Arta is calm?','en','true',budget=0,verification_budget=0)

    def test_domain_and_query_bounds(self):
        names=['N'+chr(97+i//26)+chr(97+i%26) for i in range(49)]
        t=' '.join(x+' is calm.' for x in names)
        self.assertEqual(reason(t,names[0]+' is calm?','en')['decision'],'abstain')
        q='Arta is calm'
        for _ in range(10):q='('+q+' and Arta is calm)'
        self.assertEqual(reason('Arta is calm.',q+'?','en')['decision'],'abstain')

    def test_v33_contract_remains_two_variable(self):
        t='Arta knows Besa. Besa knows Drita. Drita knows Elira. If X knows Y and Y knows Z and Z knows W then X helps W.'
        self.assertEqual(previous_reason(t,'Arta helps Elira?','en')['decision'],'abstain')
        self.assertLabel(t,'Arta helps Elira?','en','true')

    def test_large_sparse_stress(self):
        report=stress()
        self.assertEqual(report['derived_paths'],37)
        self.assertEqual(report['cartesian_binding_candidates'],2_560_000)
        self.assertLess(report['solver_join_work_units'],report['cartesian_binding_candidates'])
        self.assertTrue(report['inference_budget_abstained'])
        self.assertTrue(report['verification_budget_abstained'])

if __name__=='__main__':unittest.main()
