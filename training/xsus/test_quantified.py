import copy
import unittest
from quantified_model import reason, verify, compile_input, MAX_EVAL_NODES
from quantified_study import REJECT, stress

class QuantifiedTests(unittest.TestCase):
    def assertLabel(self,t,q,d,l,label,**kwargs):
        r=reason(t,q,d,l,**kwargs)
        self.assertEqual(r.get('label'),label,r)
        self.assertTrue(verify(t,q,d,l,r['certificate']))
        self.assertTrue(r['finiteDomainOnly'])
        self.assertFalse(r['sourceTruthVerified'])
        self.assertFalse(r['productionReady'])
        return r['certificate']

    def test_universal_positive(self):
        self.assertLabel('Arta is calm. Besa is calm.','(Every X: X is calm)?',['Arta','Besa'],'en','true')

    def test_universal_counterexample(self):
        self.assertLabel('Arta is calm. Besa is not calm.','(Every X: X is calm)?',['Arta','Besa'],'en','false')

    def test_universal_unknown_member(self):
        self.assertLabel('Arta is calm.','(Every X: X is calm)?',['Arta','Besa'],'en','unknown')

    def test_universal_conflict(self):
        self.assertLabel('Arta is calm. Besa is calm. Besa is not calm.','(Every X: X is calm)?',['Arta','Besa'],'en','conflict')

    def test_existential_witness_and_unknown(self):
        self.assertLabel('Arta is calm.','(Exists X: X is calm)?',['Arta','Besa'],'en','true')
        self.assertLabel('Arta is not calm.','(Exists X: X is calm)?',['Arta','Besa'],'en','unknown')

    def test_existential_explicit_false(self):
        self.assertLabel('Arta is not calm. Besa is not calm.','(Exists X: X is calm)?',['Arta','Besa'],'en','false')

    def test_existential_conflict(self):
        self.assertLabel('Arta is calm. Arta is not calm. Besa is not calm.','(Exists X: X is calm)?',['Arta','Besa'],'en','conflict')

    def test_at_least_boundary(self):
        d=['Arta','Besa','Drita'];t='Arta is calm. Besa is calm. Drita is not calm.'
        self.assertLabel(t,'(At least 0 X: X is calm)?',d,'en','true')
        self.assertLabel(t,'(At least 2 X: X is calm)?',d,'en','true')
        self.assertLabel(t,'(At least 3 X: X is calm)?',d,'en','false')
        self.assertLabel(t,'(At least 4 X: X is calm)?',d,'en','false')

    def test_at_most_boundary(self):
        d=['Arta','Besa','Drita'];t='Arta is calm. Besa is calm. Drita is not calm.'
        self.assertLabel(t,'(At most 1 X: X is calm)?',d,'en','false')
        self.assertLabel(t,'(At most 2 X: X is calm)?',d,'en','true')
        self.assertLabel(t,'(At most 4 X: X is calm)?',d,'en','true')

    def test_exact_cardinality(self):
        t='Arta is calm. Besa is calm. Drita is not calm.';d=['Arta','Besa','Drita']
        self.assertLabel(t,'(Exactly 2 X: X is calm)?',d,'en','true')
        self.assertLabel(t,'(Exactly 1 X: X is calm)?',d,'en','false')
        self.assertLabel(t,'(Exactly 4 X: X is calm)?',d,'en','false')

    def test_exactly_zero(self):
        t='Arta is not calm. Besa is not calm.';d=['Arta','Besa']
        self.assertLabel(t,'(Exactly 0 X: X is calm)?',d,'en','true')

    def test_count_unknown_not_false(self):
        t='Arta is calm.';d=['Arta','Besa']
        self.assertLabel(t,'(Exactly 1 X: X is calm)?',d,'en','unknown')
        self.assertLabel(t,'(At most 1 X: X is calm)?',d,'en','unknown')
        self.assertLabel(t,'(At least 2 X: X is calm)?',d,'en','unknown')

    def test_conflicting_cardinality(self):
        t='Arta is calm. Arta is not calm.';d=['Arta']
        for q in ('(At least 1 X: X is calm)?','(At most 0 X: X is calm)?','(Exactly 1 X: X is calm)?','(Exactly 0 X: X is calm)?'):
            self.assertLabel(t,q,d,'en','conflict')

    def test_counts_explicit_witness_support(self):
        t='Arta is calm. Arta is not calm. Besa is calm.';d=['Arta','Besa','Drita']
        c=self.assertLabel(t,'(At least 2 X: X is calm)?',d,'en','true')
        self.assertEqual(c['queryEvidence']['counts'],{'domain':3,'positive':2,'negative':1,'conflict':1,'unknown':1})

    def test_signed_query(self):
        self.assertLabel('Arta is not calm. Besa is not calm.','(Every X: X is not calm)?',['Arta','Besa'],'en','true')

    def test_albanian_counts(self):
        t='Arta është e qetë. Besa nuk është e qetë.';d=['Arta','Besa']
        self.assertLabel(t,'(Pikërisht 1 X: X është e qetë)?',d,'sq','true')
        self.assertLabel(t,'(Të paktën 2 X: X është e qetë)?',d,'sq','false')
        self.assertLabel(t,'(Jo më shumë se 1 X: X është e qetë)?',d,'sq','true')

    def test_french_counts(self):
        t='Arta est calme. Besa n’est pas calme.';d=['Arta','Besa']
        for q,label in [('(Exactement 1 X: X est calme)?','true'),('(Au moins 2 X: X est calme)?','false'),('(Au plus 1 X: X est calme)?','true')]:
            self.assertLabel(t,q,d,'fr',label)

    def test_mixed_source(self):
        t='Arta is calm. Besa është e qetë. Drita n’est pas calme.'
        self.assertLabel(t,'(Pikërisht 2 X: X është e qetë)?',['Arta','Besa','Drita'],'auto','true')

    def test_three_language_invariance(self):
        d=['Arta','Besa']
        triples=[('Arta is calm. Besa is not calm.','(Exactly 1 X: X is calm)?','en'),
                 ('Arta është e qetë. Besa nuk është e qetë.','(Pikërisht 1 X: X është e qetë)?','sq'),
                 ('Arta est calme. Besa n’est pas calme.','(Exactement 1 X: X est calme)?','fr')]
        cs=[self.assertLabel(t,q,d,l,'true') for t,q,l in triples]
        self.assertEqual(len({c['formalSha256'] for c in cs}),1)
        self.assertEqual(len({c['inputSha256'] for c in cs}),3)
        self.assertEqual(cs[0]['queryEvidence'],cs[1]['queryEvidence'])
        self.assertEqual(cs[0]['queryEvidence'],cs[2]['queryEvidence'])

    def test_scope_order_changes_answer(self):
        t='Arta knows Besa. Besa knows Arta. Arta does not know Arta. Besa does not know Besa.'
        d=['Arta','Besa']
        self.assertLabel(t,'(Every X: (Exists Y: X knows Y))?',d,'en','true')
        self.assertLabel(t,'(Exists Y: (Every X: X knows Y))?',d,'en','false')

    def test_symbolic_equality(self):
        t='Arta is calm.';d=['Arta','Besa']
        self.assertLabel(t,'(Every X: (Exists Y: X equals Y))?',d,'en','true')
        self.assertLabel(t,'(Exactly 1 X: X equals Arta)?',d,'en','true')
        self.assertLabel(t,'(Every X: X differs from Arta)?',d,'en','false')

    def test_distinct_constraint(self):
        t='Arta is calm.'
        self.assertLabel(t,'(Exists X: (Exists Y: X differs from Y))?',['Arta'],'en','false')
        self.assertLabel(t,'(Exists X: (Exists Y: X differs from Y))?',['Arta','Besa'],'en','true')

    def test_equality_albanian_french(self):
        self.assertLabel('Arta është e qetë.','(Ekziston X: (Ekziston Y: X është i ndryshëm nga Y))?',['Arta','Besa'],'sq','true')
        self.assertLabel('Arta est calme.','(Il existe X: (Il existe Y: X est différent de Y))?',['Arta','Besa'],'fr','true')

    def test_count_distinct_relation_witnesses(self):
        t='Arta knows Arta. Arta knows Besa. Arta knows Drita.'
        q='(At least 2 Y: (Arta knows Y and Arta differs from Y))?'
        self.assertLabel(t,q,['Arta','Besa','Drita'],'en','true')

    def test_nested_count(self):
        t='Arta knows Besa. Arta knows Drita. Besa knows Arta. Besa knows Drita. Drita knows Arta. Drita knows Besa.'
        q='(Every X: (At least 2 Y: (X knows Y and X differs from Y)))?'
        self.assertLabel(t,q,['Arta','Besa','Drita'],'en','true')

    def test_four_binder_query(self):
        t='Arta knows Besa. Besa knows Drita. Drita knows Elira.'
        q='(Exists X: (Exists Y: (Exists Z: (Exists W: (X knows Y and Y knows Z and Z knows W and X differs from W)))))?'
        self.assertLabel(t,q,['Arta','Besa','Drita','Elira'],'en','true')

    def test_horn_closure_under_quantifiers(self):
        t='Arta is calm. Besa is calm. If X is calm then X is ready.'
        c=self.assertLabel(t,'(Every X: X is ready)?',['Arta','Besa'],'en','true')
        self.assertEqual(len(c['sourceCertificate']['proofDag']),4)

    def test_rule_constant_outside_domain(self):
        t='Arta is calm. If X is calm then Besa is active.'
        self.assertEqual(reason(t,'(Exists X: X is calm)?',['Arta'],'en')['decision'],'abstain')

    def test_domain_expansion_requires_new_evidence(self):
        t='Arta is calm.';q='(Every X: X is calm)?'
        c=self.assertLabel(t,q,['Arta'],'en','true')
        self.assertLabel(t,q,['Arta','Besa'],'en','unknown')
        self.assertFalse(verify(t,q,['Arta','Besa'],'en',c))

    def test_domain_order_formal_hash_input_binding(self):
        t='Arta is calm.';q='(Exists X: X is calm)?'
        c1=self.assertLabel(t,q,['Arta','Besa'],'en','true')
        c2=self.assertLabel(t,q,['Besa','Arta'],'en','true')
        self.assertEqual(c1['formalSha256'],c2['formalSha256'])
        self.assertNotEqual(c1['inputSha256'],c2['inputSha256'])
        self.assertFalse(verify(t,q,['Besa','Arta'],'en',c1))

    def test_nfc_identity_without_aliasing(self):
        t='Léa est calme.';q='(Pour tout X: X est calme)?'
        self.assertLabel(t,q,['Le\u0301a'],'fr','true')
        self.assertLabel(t,q,['Léa','Lea'],'fr','unknown')

    def test_reject_controls(self):
        for l,t,q,d in REJECT:
            with self.subTest(l=l,t=t,q=q,d=d):self.assertEqual(reason(t,q,d,l)['decision'],'abstain')

    def test_tampered_count_fields(self):
        t='Arta is calm.';q='(Exists X: X is calm)?';d=['Arta','Besa']
        c=self.assertLabel(t,q,d,'en','true')
        for change in (True,2,-1):
            bad=copy.deepcopy(c);bad['queryEvidence']['counts']['positive']=change
            self.assertFalse(verify(t,q,d,'en',bad))

    def test_duplicate_or_missing_branch(self):
        t='Arta is calm.';q='(Exists X: X is calm)?';d=['Arta','Besa']
        c=self.assertLabel(t,q,d,'en','true')
        for how in ('missing','duplicate','wrong_order'):
            bad=copy.deepcopy(c);branches=bad['queryEvidence']['branches']
            if how=='missing':branches.pop()
            elif how=='duplicate':branches[1]=copy.deepcopy(branches[0])
            else:branches.reverse()
            self.assertFalse(verify(t,q,d,'en',bad))

    def test_tampered_branch_atom_and_sign(self):
        t='Arta is calm.';q='(Exists X: X is calm)?';d=['Arta','Besa']
        c=self.assertLabel(t,q,d,'en','true')
        for kind in ('entity','polarity_type','evidence'):
            bad=copy.deepcopy(c);e=bad['queryEvidence']['branches'][0]['evidence']
            if kind=='entity':e['atom'][0]='Besa'
            elif kind=='polarity_type':e['atom'][3]=1
            else:e['positive']=False
            self.assertFalse(verify(t,q,d,'en',bad))

    def test_tampered_threshold(self):
        t='Arta is calm.';q='(At least 1 X: X is calm)?';d=['Arta']
        c=self.assertLabel(t,q,d,'en','true')
        for v in (True,0,2):
            bad=copy.deepcopy(c);bad['queryEvidence']['threshold']=v
            self.assertFalse(verify(t,q,d,'en',bad))

    def test_tampered_source_dag(self):
        t='Arta is calm. If X is calm then X is ready.';q='(Exists X: X is ready)?';d=['Arta']
        c=self.assertLabel(t,q,d,'en','true');c['sourceCertificate']['proofDag'].pop()
        self.assertFalse(verify(t,q,d,'en',c))

    def test_tampered_symbolic_equality(self):
        t='Arta is calm.';q='(Every X: X equals X)?';d=['Arta','Besa']
        c=self.assertLabel(t,q,d,'en','true');c['queryEvidence']['branches'][0]['evidence']['right']='Besa'
        self.assertFalse(verify(t,q,d,'en',c))

    def test_verifier_budget_fail_closed(self):
        t='Arta is calm.';q='(Exists X: X is calm)?';d=['Arta','Besa']
        self.assertEqual(reason(t,q,d,'en',query_budget=1)['decision'],'abstain')
        self.assertEqual(reason(t,q,d,'en',query_verification_budget=1)['decision'],'abstain')

    def test_source_budget_fail_closed(self):
        t='Arta is calm. If X is calm then X is ready.';q='(Exists X: X is ready)?';d=['Arta']
        self.assertEqual(reason(t,q,d,'en',source_budget=0)['decision'],'abstain')
        self.assertEqual(reason(t,q,d,'en',source_verification_budget=0)['decision'],'abstain')

    def test_bad_budget_types(self):
        for budget in (True,-1,MAX_EVAL_NODES+1,1.5):
            self.assertEqual(reason('Arta is calm.','(Exists X: X is calm)?',['Arta'],'en',query_budget=budget)['decision'],'abstain')

    def test_stress_population_and_nested_limit(self):
        s=stress()
        self.assertEqual(s['domain'],48)
        self.assertEqual(s['verified_evidence_nodes'],2353)
        self.assertTrue(s['larger_nested_query_abstained'])

    def test_query_depth_limit(self):
        q='Arta is calm'
        for _ in range(10):q='('+q+' and Arta is calm)'
        self.assertEqual(reason('Arta is calm.',q+'?',['Arta'],'en')['decision'],'abstain')

    def test_malformed_certificate(self):
        for c in (None,[],{'label':'true'}):
            self.assertFalse(verify('Arta is calm.','(Exists X: X is calm)?',['Arta'],'en',c))

if __name__=='__main__':unittest.main()
