import json
import pathlib
import tempfile
import unittest
try:
 import numpy as np
 import scipy
 import sklearn
except ModuleNotFoundError as e:
 raise unittest.SkipTest('Optional contextual CPU dependencies; dedicated CI requires them') from e
from contextual_data import DIR,LANGS,parallel,evidence,audit,norm
from contextual_encoder import init,tokenize,tensor,forward,backward,contrast,train_parallel,train_evidence,save,load,SHAPES,DIM,LENGTH,SUB
from contextual_eval import Similarity,translation,proposed,calibrate,fit_retrieval,fit_pair,pair_rows,pair_features,fit_binary,binary_predict,save_binary,load_binary,metrics,selective
from contextual_predict import predict

class ContextualTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.p,_=parallel();cls.e=evidence();cls.a=audit()
 def test_audit_and_namespace_isolation(self):
  self.assertEqual(self.a,json.loads((DIR/'audit.json').read_text()))
  self.assertEqual(sum(map(len,self.p.values())),1636)
  sections=[{r['section'] for r in v} for v in self.p.values()]
  for i,s in enumerate(sections):
   for t in sections[i+1:]:self.assertFalse(s&t)
  for l in LANGS:
   s=[{norm(r[l]) for r in v} for v in self.p.values()]
   for i,a in enumerate(s):
    for b in s[i+1:]:self.assertFalse(a&b)
 def test_licensed_sources_and_split(self):
  p=json.loads((DIR/'provenance.json').read_text());self.assertEqual({x['license'] for x in p['sources']},{'Apache-2.0'})
  for x in p['sources']:
   self.assertTrue((DIR/x['licenseFile']).is_file());self.assertEqual(len(x['commit']),40)
  sets=[{t['id'] for t in v} for v in self.e.values()]
  self.assertEqual(list(map(len,sets)),[40,14,6,10])
  for i,a in enumerate(sets):
   for b in sets[i+1:]:self.assertFalse(a&b)
 def test_tokenizer_and_padding(self):
  a=tokenize('Përshëndetje, Camille !');b=tokenize('Përshëndetje, Camille !')
  np.testing.assert_array_equal(a,b);self.assertEqual(a.shape,(LENGTH,SUB));self.assertTrue(np.all(a[-1]==0));self.assertGreater(int(a.max()),0)
  for x in ('',' '*3,'x'*5001):
   with self.assertRaises(ValueError):tokenize(x)
 def test_context_order_and_unit_vectors(self):
  m=init(17);z=forward(m,tensor(['Alice helps Robert','Robert helps Alice']))
  np.testing.assert_allclose(np.linalg.norm(z,axis=1),1,atol=1e-6);self.assertFalse(np.allclose(z[0],z[1]))
 def test_encoder_gradient_finite_difference(self):
  m=init(17);t=tensor(['Bonjour à tous','Mirëmëngjes shokë']);z,c=forward(m,t,True);rng=np.random.default_rng(42);dz=rng.normal(size=z.shape).astype(np.float32);g=backward(m,c,dz);eps=.001
  for k,index in [('context',(0,0)),('bias',(1,)),('attention',(3,)),('embedding',(int(t[0,0,0]),2))]:
   old=float(m[k][index]);m[k][index]=old+eps;a=float((forward(m,t)*dz).sum());m[k][index]=old-eps;b=float((forward(m,t)*dz).sum());m[k][index]=old
   self.assertAlmostEqual((a-b)/(2*eps),float(g[k][index]),delta=.008)
 def test_contrastive_gradient(self):
  rng=np.random.default_rng(7);a=rng.normal(size=(3,5)).astype(np.float32)/4;b=rng.normal(size=(3,5)).astype(np.float32)/4;l,g,h=contrast(a,b);self.assertTrue(np.isfinite(l));eps=.001
  for x,y,i in [(a,g,(0,1)),(b,h,(2,3))]:
   v=float(x[i]);x[i]=v+eps;s=contrast(a,b)[0];x[i]=v-eps;t=contrast(a,b)[0];x[i]=v;self.assertAlmostEqual((s-t)/(2*eps),float(y[i]),delta=.003)
 def test_real_fit_and_split_guards(self):
  m=init(17);old=m['embedding'].copy();r=[{**x,'split':'parallelTrain'} for x in self.p['parallelTrain'][:8]]
  s=train_parallel(m,r,17,epochs=2,batch=4);self.assertTrue(np.isfinite(s['lastLoss']));self.assertFalse(np.array_equal(old,m['embedding']))
  with self.assertRaises(ValueError):train_parallel(m,self.p['parallelChallenge'][:4],17,epochs=1)
  with self.assertRaises(ValueError):train_evidence(m,self.e['evidenceChallenge'][:4],17,epochs=1)
  t=train_evidence(m,[{**x,'fitSplit':'evidenceTrain'} for x in self.e['evidenceTrain'][:4]],17,epochs=1,batch=4);self.assertEqual(t['topics'],4)
 def test_checkpoint_roundtrip_and_tamper(self):
  m=init(17)
  with tempfile.TemporaryDirectory() as d:
   f=pathlib.Path(d)/'m.npz';meta=save(f,m);r=load(f,meta);np.testing.assert_array_equal(m['context'],r['context'])
   with self.assertRaises(ValueError):load(f,{**meta,'sha256':'0'*64})
 def test_retrieval_missing_and_calibration_guards(self):
  eng=Similarity();r=proposed(self.e['evidenceChallenge'],eng);self.assertEqual(len(r),270);self.assertEqual(sum(x['target'] is None for x in r),90)
  self.assertTrue(all(not x['correct'] for x in r if x['kind']=='missing'))
  with self.assertRaises(ValueError):fit_retrieval(self.e['evidenceChallenge'],eng)
  with self.assertRaises(ValueError):fit_pair(self.e['evidenceChallenge'],eng)
  with self.assertRaises(ValueError):calibrate(self.e['evidenceChallenge'],eng,None)
 def test_pair_features_no_label_leakage(self):
  eng=Similarity([init(17)],'parallel');r=pair_rows(self.e['evidenceChallenge'][:2])[:6];a=pair_features(r,eng);b=pair_features([{**x,'label':1-x['label']} for x in r],eng);np.testing.assert_array_equal(a,b)
 def test_verifier_serialization_and_abstention(self):
  m=fit_binary([[0.],[1.],[.1],[.9]],[0,1,0,1]);self.assertGreater(binary_predict(m,[[1.]])[0],binary_predict(m,[[0.]])[0])
  with tempfile.TemporaryDirectory() as d:
   f=pathlib.Path(d)/'verifier.npz';meta=save_binary(f,m);r=load_binary(f,meta);np.testing.assert_array_equal(m['coef'],r['coef'])
   with self.assertRaises(ValueError):load_binary(f,{**meta,'sha256':'0'*64})
  docs=[dict(id='x',language='en',text='The coordinator is Mira Reed.'),dict(id='y',language='en',text='The sky is blue.')]
  vm=dict(mean=np.zeros(9,np.float32),scale=np.ones(9,np.float32),coef=np.zeros(9,np.float32),bias=np.zeros(1,np.float32));o=predict(Similarity(),vm,dict(threshold=1.01,margin=.25),'Who coordinates the event?','en',docs)
  self.assertIsNone(o['candidateEvidence']);self.assertIsNone(o['generatedAnswer']);self.assertFalse(o['sourceTruthVerified'])
  with self.assertRaises(ValueError):predict(Similarity(),vm,dict(threshold=.5,margin=.1),'q','en',[docs[0],docs[0]])
 def test_risk_counts_groups_not_views(self):
  r=[dict(group='a',target=0,correct=True,verification=.99,margin=.5) for i in range(100)];x=metrics(selective(r,dict(threshold=.5,margin=.2)));self.assertEqual(x['acceptedTopics'],1);self.assertAlmostEqual(x['diagnosticUpper95'],.95)
 def test_translation_retrieval_reports_all_directions(self):
  x=translation(self.p['parallelChallenge'][:8],Similarity());self.assertEqual(x['total']['records'],48);self.assertEqual(len(x['pairs']),6)
if __name__=='__main__':unittest.main()
