import json,pathlib,tempfile,unittest
try:
 import numpy as np
 import scipy
 import sklearn
except ModuleNotFoundError as e:
 raise unittest.SkipTest('Optional scope CPU dependencies; dedicated CI requires them') from e
from contextual_encoder import init
from domain_data import source_rows as old_rows
from domain_fit import REL_CLASSES,RFEATURES
from scope_data import DIR,PARTS,natural,natural_splits,sq_rows,fresh_known,datasets,audit,whole,span
from scope_model import (POLICIES,LEX_DIM,FEATURE_DIM,mlp_shapes,gate_shapes,linear_shapes,windows,gate_matrix,
                         fit_gate,gate_predict,claim_features,mlp_init,mlp_loss_grad,fit_mlp,mlp_predict,safe_save,safe_load)
from scope_study import calibrate,metrics,decisions,GATES,CLAIMS
from scope_predict import predict

class ScopeEvidenceTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.np,cls.sc,cls.cl=datasets();cls.a=json.loads((DIR/'audit.json').read_text())
  cls.enc={'parent':[init(17)],'hard':[init(41)]}
  cls.rel=dict(coef=np.zeros((len(REL_CLASSES),RFEATURES),np.float32),bias=np.zeros(len(REL_CLASSES),np.float32))
 def test_audit_and_source_counts(self):
  self.assertEqual(audit(),self.a)
  self.assertEqual(sum(len(x) for k,x in self.np.items() if k!='sqChallenge'),442)
  self.assertEqual(sum(len(p['qas']) for k,v in self.np.items() if k!='sqChallenge' for p in v),2425)
  self.assertEqual(len(self.np['sqChallenge']),35)
  self.assertEqual(len(fresh_known()),199)
 def test_article_disjoint_and_sq_source_only(self):
  for i,s in enumerate(PARTS):
   for t in PARTS[i+1:]:
    self.assertFalse({x['group'] for x in self.np[s]}&{x['group'] for x in self.np[t]})
    self.assertFalse({x['id'] for x in self.np[s]}&{x['id'] for x in self.np[t]})
  self.assertTrue(all(x['source']=='ud-sq' for x in self.np['sqChallenge']))
  self.assertTrue(all(x['source'] in ('squad','piaf') for k in PARTS[:3] for x in self.np[k]))
 def test_original_human_answer_offsets_and_impossible(self):
  r=natural();q=[(p,a) for p in r for a in p['qas']]
  self.assertEqual(sum(x['impossible'] for _,x in q),675)
  self.assertTrue(all(span(a,p['passage']) for p,x in q for a in x['answers']+x['plausible']))
  self.assertTrue(all(not x['answers'] for _,x in q if x['impossible']))
 def test_sq_source_integrity_and_authored_labels(self):
  self.assertEqual(len(sq_rows()),35)
  self.assertEqual({x['kind'] for x in self.cl['sqChallenge']},{'authored-supported','authored-rival','authored-missing','wrong-document'})
  self.assertEqual(sum(x['label'] for x in self.cl['sqChallenge']),35)
 def test_fresh_catalog_entity_alias_isolation(self):
  old=old_rows();fresh=fresh_known()
  self.assertFalse({x['id'] for x in old}&{x['id'] for x in fresh})
  self.assertTrue(any('sq' in x['fallbackLanguages'] for x in fresh))
  ids={x['id'] for x in fresh}
  self.assertFalse(ids & {':'.join(r['id'].split(':')[1:3]) for r in self.sc['train'] if r['kind']=='catalog'})
  self.assertEqual(sum(x['known'] for x in self.sc['freshKnown']),1791)
 def test_scope_and_claim_counts(self):
  self.assertEqual(len(self.sc['train']),7476);self.assertEqual(len(self.cl['train']),3548)
  self.assertEqual(len(self.cl['calibration']),1188);self.assertEqual(len(self.cl['challenge']),1188)
  for k in ('train','calibration','challenge'):
   self.assertTrue(all(x['split']==k for x in self.sc[k]+self.cl[k]))
 def test_wrong_document_absent_and_human_impossible_present(self):
  for k,rs in self.cl.items():
   for r in rs:
    if r['kind']=='wrong-document':self.assertFalse(whole(r['answer'],r['passage']))
    if r['kind']=='human-impossible':self.assertTrue(whole(r['answer'],r['passage']) or r['answer'] in r['passage'])
 def test_window_and_whole_word(self):
  self.assertTrue(whole('en','language code en.'));self.assertFalse(whole('en','English text'))
  s=' '.join('word'+str(i) for i in range(90))
  w=windows(s);self.assertGreater(len(w),1);self.assertTrue(all(len(x.split())<=26 for x in w))
  with self.assertRaises(ValueError):windows(' ')
 def test_gate_features_not_metadata(self):
  r=self.sc['train'][:3]
  x,p=gate_matrix(r,self.rel,True)
  changed=[{**a,'known':1-a['known'],'kind':'arbitrary','group':'unrelated'} for a in r]
  y,q=gate_matrix(changed,self.rel,True)
  self.assertEqual(x.shape[1],gate_shapes(True)['coef'][0]);self.assertEqual((x!=y).nnz,0);np.testing.assert_array_equal(p,q)
 def test_claim_features_not_gold_metadata(self):
  r=[self.cl['train'][0],self.cl['train'][1]]
  a,s=claim_features(r,self.enc)
  b,t=claim_features([{**x,'label':1-x['label'],'kind':'unrelated','group':'changed'} for x in r],self.enc)
  self.assertEqual(a.shape,(2,FEATURE_DIM));np.testing.assert_array_equal(a,b);np.testing.assert_array_equal(s,t)
 def test_mlp_gradient(self):
  rng=np.random.default_rng(42);x=rng.normal(size=(8,FEATURE_DIM)).astype(np.float32);y=np.array([0,1]*4,np.float32);w=np.ones(8,np.float32)
  m=mlp_init(x,823);loss,g=mlp_loss_grad(m,x,y,w);self.assertTrue(np.isfinite(loss));eps=.001
  for k,i in [('w1',(1,2)),('w2',(3,)),('b1',(1,)),('b2',(0,))]:
   old=float(m[k][i]);m[k][i]=old+eps;a=mlp_loss_grad(m,x,y,w)[0];m[k][i]=old-eps;b=mlp_loss_grad(m,x,y,w)[0];m[k][i]=old;self.assertAlmostEqual((a-b)/(2*eps),float(g[k][i]),delta=.003)
 def test_mlp_training_and_checksum(self):
  rng=np.random.default_rng(10);x=rng.normal(size=(48,FEATURE_DIM)).astype(np.float32);y=(x[:,0]>0).astype(np.int32)
  m,tr=fit_mlp(x,y,seed=823,epochs=15,batch=12);self.assertEqual(tr['steps'],60);self.assertLess(tr['lastLoss'],tr['initialLoss'])
  with tempfile.TemporaryDirectory() as d:
   f=pathlib.Path(d)/'m.npz';meta=safe_save(f,m);r=safe_load(f,meta,mlp_shapes());np.testing.assert_array_equal(m['w1'],r['w1'])
   with self.assertRaises(ValueError):safe_load(f,{**meta,'sha256':'0'*64},mlp_shapes())
 def test_gate_training_and_dimensions(self):
  rs=[self.sc['train'][0],self.sc['train'][3],self.sc['train'][4],self.sc['train'][7]]
  x,_=gate_matrix(rs,self.rel,True);m=fit_gate(x,[r['known'] for r in rs]);self.assertEqual(m['coef'].shape,gate_shapes(True)['coef']);p=gate_predict(m,x);self.assertTrue(np.isfinite(p).all())
 def test_locked_calibration_guards(self):
  r=[dict(split='calibration',known=y,group=str(i)) for i,y in enumerate([1,0,1,0])]
  lock=calibrate(r,[.8,.99,.7,.6],[True]*4,'known');self.assertEqual(lock['strict'],1.01)
  with self.assertRaises(ValueError):calibrate([{**x,'split':'challenge'} for x in r],[.8,.99,.7,.6],[True]*4,'known')
 def test_exact_span_gate_and_group_metrics(self):
  r=[dict(group='same',label=1) for i in range(30)]+[dict(group='diff',label=0)]
  m=metrics(r,[.99]*31,[True]*30+[False],'label',dict(strict=.95,diagnostic=.9))
  self.assertEqual(m['strict']['acceptedGroups'],1);self.assertEqual(m['strict']['wrongAccepted'],0);self.assertAlmostEqual(m['strict']['diagnosticUpper95'],.95)
 def test_runtime_shape_no_generated_answer(self):
  gate=lambda n:dict(coef=np.zeros(n,np.float32),bias=np.zeros(1,np.float32))
  lin=lambda n:dict(coef=np.zeros(n,np.float32),bias=np.zeros(1,np.float32),mean=np.zeros(n,np.float32),scale=np.ones(n,np.float32))
  ms=mlp_init(np.zeros((3,FEATURE_DIM),np.float32),823)
  st=(self.rel,self.enc,{'text-gate':gate(gate_shapes(False)['coef'][0]),'hybrid-gate':gate(gate_shapes(True)['coef'][0])},{'lexical-logistic':lin(LEX_DIM),'hybrid-logistic':lin(FEATURE_DIM),'hybrid-mlp':[ms,ms]},{'gate':{v:dict(strict=1.01,diagnostic=1.01) for v in GATES},'claim':{v:dict(strict=1.01,diagnostic=1.01) for v in CLAIMS}})
  r=predict(st,'What is given?','en','The value is 42.','en','42')
  self.assertFalse(r['catalogGate']['catalogEligibleForReview']);self.assertIsNone(r['claim']['supportedCandidateForReview']);self.assertIsNone(r['generatedAnswer']);self.assertFalse(r['sourceTruthVerified'])
  with self.assertRaises(ValueError):predict(st,' ','en','text','en')
  with self.assertRaises(ValueError):predict(st,'q','de','text','en')
if __name__=='__main__':unittest.main()
