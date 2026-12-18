"""Finite mechanical fixtures separate from source training and evaluation."""
import copy,json,tempfile,unittest
from pathlib import Path
try:
    import numpy as np
    import scipy
    import sklearn
    SCIENTIFIC=True
except ModuleNotFoundError:
    SCIENTIFIC=False
if SCIENTIFIC:
    from multihop_data import graph,read_raw,DIR,FILES
    from multihop_model import Bank,bank_for,leaf_features,step_features,proof_variants,proof_eval,review_proof,fit,LEAF_DIM,STEP_DIM
    from multihop_study import lock
    from multilingual_semantic_model import INPUT,LATENT
    from scope_model import safe_save,safe_load,linear_shapes
@unittest.skipUnless(SCIENTIFIC,'Dedicated scientific CPU CI')
class MultihopTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        rnd=np.random.default_rng(831)
        cls.encoder=dict(components=rnd.normal(size=(LATENT,INPUT)).astype(np.float32),maps=np.stack([np.eye(LATENT,dtype=np.float32)]*3))
        cls.r=dict(id='fixture',group='fixture',split='train',question='What feeds a plant?',hypothesis='Plant A uses sunlight.',facts={'sent1':'Plant A is green.','sent2':'Green plants make food.','sent3':'Plants making food use sunlight.','sent4':'A stone is hard.','sent5':'The sky looks blue.','sent6':'A chair has legs.'},steps=[dict(premises=['sent1','sent2'],target='int1',claim='Plant A makes food.'),dict(premises=['int1','sent3'],target='hypothesis',claim='Plant A uses sunlight.')],leaves=['sent1','sent2','sent3'],depth=2)
        cls.bank=bank_for(cls.encoder,cls.r);cls.heads,_=fit(cls.encoder,[cls.r])
    def test_graph_depth_and_leaves(self):
        r=self.r;g=graph(r['facts'],r['steps'],r['hypothesis']);self.assertEqual(g['depth'],2);self.assertEqual(g['leaves'],r['leaves'])
    def test_cycle_rejected(self):
        r=self.r;s=copy.deepcopy(r['steps']);s[0]['premises'][0]='int1';self.assertIsNone(graph(r['facts'],s,r['hypothesis']))
    def test_missing_root_rejected(self):
        r=self.r;self.assertIsNone(graph(r['facts'],r['steps'][:-1],r['hypothesis']))
    def test_wrong_root_text_rejected(self):
        r=self.r;s=copy.deepcopy(r['steps']);s[-1]['claim']='A table is yellow.';self.assertIsNone(graph(r['facts'],s,r['hypothesis']))
    def test_unknown_premise_rejected(self):
        r=self.r;s=copy.deepcopy(r['steps']);s[0]['premises'][0]='sent99';self.assertIsNone(graph(r['facts'],s,r['hypothesis']))
    def test_repeat_premise_rejected(self):
        r=self.r;s=copy.deepcopy(r['steps']);s[0]['premises']=['sent1','sent1'];self.assertIsNone(graph(r['facts'],s,r['hypothesis']))
    def test_disconnected_rejected(self):
        r=self.r;s=copy.deepcopy(r['steps']);s[-1]['premises']=['sent2','sent3'];self.assertIsNone(graph(r['facts'],s,r['hypothesis']))
    def test_invalid_facts_rejected(self):
        r=self.r;self.assertIsNone(graph({'bad':'content'},r['steps'],r['hypothesis']))
    def test_train_guard(self):
        with self.assertRaises(ValueError):fit(self.encoder,[{**self.r,'split':'challenge'}])
    def test_leaf_feature_order(self):
        r=self.r;ts=list(r['facts'].values());a,_=leaf_features(self.bank,r['question'],r['hypothesis'],ts);b,_=leaf_features(self.bank,r['question'],r['hypothesis'],ts[::-1]);self.assertEqual(a.shape,(6,LEAF_DIM));np.testing.assert_allclose(a,b[::-1],atol=1e-6)
    def test_premise_permutation(self):
        p,c=graph(self.r['facts'],self.r['steps'],self.r['hypothesis'])['values'][0]
        a,_=step_features(self.bank,p,c);b,_=step_features(self.bank,p[::-1],c);self.assertEqual(a.shape,(STEP_DIM,));np.testing.assert_allclose(a,b,atol=1e-6)
    def test_proof_variants(self):
        a=proof_variants(self.bank,self.r);self.assertEqual(set(a),{'source','leaf-swap','bridge-swap','missing-premise','cycle','no-root'})
        self.assertNotEqual(a['leaf-swap'],a['source']);self.assertNotEqual(a['bridge-swap'],a['source'])
        self.assertEqual(self.r['steps'],a['source'])
    def test_external_candidate_unseen_claim(self):
        r=self.r;s=copy.deepcopy(r['steps']);s[0]['claim']='Plant A produces nourishment.'
        a=proof_eval(self.encoder,r['facts'],r['hypothesis'],s,self.heads['step']);self.assertTrue(a['structure']);self.assertTrue(0<=a['score']<=1)
    def test_abstain_without_authorization(self):
        r=self.r;a=review_proof(self.encoder,self.heads['step'],r['facts'],r['hypothesis'],r['steps'],1.01)
        self.assertEqual(a['decision'],'abstain');self.assertFalse(a['productionReady']);self.assertFalse(a['sourceTruthVerified']);self.assertIsNone(a['generatedAnswer'])
    def test_structural_abstention(self):
        r=self.r;a=review_proof(None,None,r['facts'],r['hypothesis'],r['steps'][:-1],.01);self.assertEqual(a['decision'],'abstain')
    def test_lock_guard(self):
        p=dict(score=.8,label=0,structure=True);a=dict(split='calibration',proofs=[p]);self.assertGreater(lock([a]),.8)
        with self.assertRaises(ValueError):lock([{**a,'split':'challenge'}])
    def test_pinned_inventory(self):
        m=json.loads((DIR/'provenance.json').read_text());self.assertEqual(m['officialCounts'],{k:v[0] for k,v in FILES.items()})
        self.assertEqual(m['selection']['challenge']['records'],151)
    def test_tampered_source(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);(p/'train.jsonl').write_text('{}')
            with self.assertRaises(ValueError):read_raw(p,'train')
    def test_checkpoint_roundtrip(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t)/'head.npz';m=safe_save(p,self.heads['step']);h=safe_load(p,m,linear_shapes(STEP_DIM));np.testing.assert_array_equal(h['coef'],self.heads['step']['coef']);p.write_bytes(p.read_bytes()+b'x')
            with self.assertRaises(ValueError):safe_load(p,m,linear_shapes(STEP_DIM))
if __name__=='__main__':unittest.main()
