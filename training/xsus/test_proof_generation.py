"""Mechanics independent of source benchmark, no model claims from fixtures."""
import copy,json,tempfile,unittest
from pathlib import Path
from proof_generation_model import (atom,parse_rule,compile_theory,solve,verify_proof,verify_saturation,verified_result,opposite,VAR,reason)
try:
    import numpy as np
    import scipy
    import sklearn
    SCIENTIFIC=True
except ModuleNotFoundError:
    SCIENTIFIC=False
if SCIENTIFIC:
    from proof_generation_study import fit_policy
    from proof_generation_data import DIR,FILES,read_raw,formal_atom
    from scope_model import safe_save,safe_load,linear_shapes
    from proof_generation_model import DIM
class LogicTests(unittest.TestCase):
    def setUp(self):
        self.text='The bald eagle is red. All red things are nice. If something is nice then it is green. If something is green then it is kind.'
        self.q='The bald eagle is kind.'
    def test_atom_two_word_subject(self):self.assertEqual(atom('The bald eagle is nice.',variable=False),('bald eagle','is','nice',True))
    def test_atom_two_word_object(self):self.assertEqual(atom('The cat does not see the bald eagle.',variable=False),('cat','sees','bald eagle',False))
    def test_variable_and_conjunction(self):
        b,h=parse_rule('If someone is big and not green then they are nice.')
        self.assertEqual(b,((VAR,'is','big',True),(VAR,'is','green',False)));self.assertEqual(h,(VAR,'is','nice',True))
    def test_comma_rule(self):
        b,h=parse_rule('All big, red people are not nice.')
        self.assertEqual(len(b),2);self.assertEqual(h,(VAR,'is','nice',False))
    def test_exact_three_hops(self):
        r=solve(self.text,self.q);self.assertEqual(r['label'],'true');self.assertEqual(r['depth'],3);self.assertTrue(verified_result(self.text,self.q,r))
    def test_explicit_false(self):
        q='The bald eagle is not kind.';r=solve(self.text,q);self.assertEqual(r['label'],'false');self.assertTrue(verified_result(self.text,q,r))
    def test_unknown_not_false(self):
        r=solve(self.text,'The bald eagle is blue.');self.assertEqual(r['label'],'unknown');self.assertTrue(verified_result(self.text,'The bald eagle is blue.',r))
    def test_incomplete_never_unknown(self):
        r=solve(self.text,self.q,1,'goal');self.assertEqual(r['label'],'incomplete');self.assertFalse(verified_result(self.text,self.q,r))
    def test_contradiction(self):
        t=self.text+' The bald eagle is not kind.';r=solve(t,self.q);self.assertEqual(r['label'],'conflict');self.assertEqual(set(r['proofs']),{'true','false'});self.assertTrue(verified_result(t,self.q,r))
    def test_cycle_terminates(self):
        r=solve('Bob is red. All red people are blue. All blue people are red.','Bob is green.');self.assertEqual(r['label'],'unknown');self.assertLessEqual(r['applications'],1)
    def test_missing_premise(self):
        r=solve('Bob is red. If someone is red and quiet then they are blue.','Bob is blue.');self.assertEqual(r['label'],'unknown')
    def test_relational_binding(self):
        t='The cat visits the cow. If someone visits the cow then they see the cow. If someone sees the cow then the cow is green.'
        r=solve(t,'The cow is green.');self.assertEqual(r['label'],'true');self.assertTrue(verified_result(t,'The cow is green.',r))
    def test_wrong_binding_rejected(self):
        r=solve(self.text,self.q);p=copy.deepcopy(r['proofs']['true']);p[-1]['binding']='cat';self.assertFalse(verify_proof(self.text,self.q,p,'true'))
    def test_changed_rule_rejected(self):
        p=copy.deepcopy(solve(self.text,self.q)['proofs']['true']);p[-1]['rule']='s1';self.assertFalse(verify_proof(self.text,self.q,p,'true'))
    def test_fabricated_fact_rejected(self):
        p=copy.deepcopy(solve(self.text,self.q)['proofs']['true']);p[0]['fact']='s9';self.assertFalse(verify_proof(self.text,self.q,p,'true'))
    def test_changed_polarity_rejected(self):
        p=copy.deepcopy(solve(self.text,self.q)['proofs']['true']);p[-1]['atom'][3]=False;self.assertFalse(verify_proof(self.text,self.q,p,'true'))
    def test_wrong_root_rejected(self):
        p=solve(self.text,self.q)['proofs']['true'];self.assertFalse(verify_proof(self.text,'The bald eagle is green.',p,'true'))
    def test_missing_step_rejected(self):
        p=solve(self.text,self.q)['proofs']['true'];self.assertFalse(verify_proof(self.text,self.q,p[1:],'true'))
    def test_disconnected_node_rejected(self):
        t=self.text+' Bob is cold.';p=copy.deepcopy(solve(t,self.q)['proofs']['true'])
        p.insert(0,dict(atom=['bob','is','cold',True],fact='s5',rule=None,binding=None,premises=[]));self.assertFalse(verify_proof(t,self.q,p,'true'))
    def test_incomplete_certificate_rejected(self):
        r=solve(self.text,self.q,1,'goal');self.assertFalse(verify_saturation(self.text,self.q,r['known'],'goal','unknown'))
    def test_unknown_certificate_mutation(self):
        q='The bald eagle is blue.';r=solve(self.text,q);self.assertTrue(verify_saturation(self.text,q,r['known'],'all','unknown'));self.assertFalse(verify_saturation(self.text,q,r['known'][:-1],'all','unknown'))
    def test_unsupported_text(self):
        with self.assertRaises(ValueError):solve('Bob might be green.','Bob is green.')
    def test_ungrounded_fact(self):
        with self.assertRaises(ValueError):compile_theory('Someone is green.')
    def test_unbound_consequent(self):
        with self.assertRaises(ValueError):parse_rule('If Bob is green then someone is nice.')
    def test_goal_cone_equivalent(self):
        a=solve(self.text,self.q);b=solve(self.text,self.q,12,'goal');self.assertEqual(a['label'],b['label']);self.assertTrue(verified_result(self.text,self.q,b))
    def test_public_conditional_result(self):
        a=reason(self.text,self.q);self.assertEqual(a['decision'],'verified-conditional');self.assertEqual(a['label'],'true');self.assertFalse(a['sourceTruthVerified']);self.assertFalse(a['productionReady'])
    def test_public_abstention(self):
        for a in [reason(self.text,self.q,1,'goal'),reason('invalid.',self.q),reason(self.text,self.q,-1)]:
            self.assertEqual(a['decision'],'abstain');self.assertIsNone(a['label'])
    def test_parser_refuses_malformed_logic(self):
        for v in ['','Bob is green','Bob is green..']:
            with self.assertRaises(ValueError):compile_theory(v)
@unittest.skipUnless(SCIENTIFIC,'Dedicated scientific CPU CI')
class LearnedTests(unittest.TestCase):
    def fixture(self):
        return dict(id='fixture',split='train',theory='Bob is red. All red people are blue. All red people are quiet. All blue people are green. All quiet people are green.',questions=[dict(id='q',question='Bob is green.')])
    def test_fit_split_guard(self):
        with self.assertRaises(ValueError):fit_policy([{**self.fixture(),'split':'challenge'}])
    def test_fit_and_reload(self):
        r=self.fixture();h,t=fit_policy([r]);self.assertGreater(t['ruleCandidates'],0)
        with tempfile.TemporaryDirectory() as d:
            f=Path(d)/'p.npz';m=safe_save(f,h);p=safe_load(f,m,linear_shapes(DIM))
            a=solve(r['theory'],r['questions'][0]['question'],12,'learned',p);self.assertTrue(verified_result(r['theory'],r['questions'][0]['question'],a))
            f.write_bytes(f.read_bytes()+b'x')
            with self.assertRaises(ValueError):safe_load(f,m,linear_shapes(DIM))
    def test_owa_formal_negative_body(self):
        self.assertEqual(formal_atom('("someone" "is" "red" "~")'),(VAR,'is','red',False))
    def test_pinned_inventory(self):
        m=json.loads((DIR/'provenance.json').read_text());self.assertEqual(m['selection']['challenge']['theories'],400);self.assertEqual(set(m['sourceFiles']),set(FILES))
    def test_source_tamper(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'train.parquet').write_bytes(b'wrong')
            with self.assertRaises(ValueError):read_raw(p,'train')
if __name__=='__main__':unittest.main()
