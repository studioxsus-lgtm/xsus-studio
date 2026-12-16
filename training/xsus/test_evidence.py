import json
import pathlib
import tempfile
import unittest
try:
 import numpy as np
 import scipy
 import sklearn
except ModuleNotFoundError as e:
 raise unittest.SkipTest('Optional evidence dependencies; dedicated CPU CI requires them') from e
from evidence_data import DIR,build
from evidence import enhanced,prepare,rank,fit_verifier,save_verifier,load_verifier,verifier_scores,decide,calibrate,risk,score,summarize
from grounding import train
from evidence_predict import predict

class EvidenceTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.parts,cls.audit=build()
 def test_audit_and_groups(self):
  self.assertEqual(self.audit,json.loads((DIR/'audit.json').read_text()))
  self.assertEqual(len(self.parts['calibration']),108)
  self.assertEqual(len(self.parts['challenge']),216)
  groups=[{r['group'] for r in rows} for rows in self.parts.values()]
  for i,a in enumerate(groups):
   for b in groups[i+1:]:self.assertFalse(a&b)
 def test_source_offsets_and_views(self):
  for r in self.parts['challenge']:
   if r['answer'] is not None:self.assertEqual(r['passage'][r['start']:r['end']],r['answer'])
   else:self.assertEqual((r['start'],r['end']),(None,None))
  self.assertEqual({r['task'] for r in self.parts['challenge']},{'direct','paraphrase','distractor-shift','missing','removed','contradiction'})
 def test_no_gold_features(self):
  r=self.parts['challenge'][0];a,b=prepare([r,{**r,'start':None,'end':None,'answer':None}])
  np.testing.assert_array_equal(a['x'],b['x']);np.testing.assert_array_equal(a['conflicts'],b['conflicts'])
 def test_candidate_conflict_detector(self):
  p='The coordinator of this event is Mira Reed. The coordinator of this event is Paul Dale.'
  c,x,h,conf=enhanced(p,'Who is the coordinator of this event?')
  self.assertEqual(x.shape,(len(c),129))
  self.assertTrue(all(conf[i] for i,r in enumerate(c) if r['answer'] in ('Mira Reed','Paul Dale')))
  c,x,h,conf=enhanced('The coordinator of this event is Mira Reed. Paul Dale enjoys cycling.','Who is the coordinator of this event?')
  self.assertFalse(any(conf[i] for i,r in enumerate(c) if r['answer']=='Mira Reed'))
 def test_fit_and_calibrate_guards(self):
  with self.assertRaises(ValueError):prepare(self.parts['challenge'][:1],True)
  with self.assertRaises(ValueError):fit_verifier(self.parts['rankTrain'][:1],[])
  with self.assertRaises(ValueError):calibrate(self.parts['challenge'][:1],[],'verified')
 def test_verifier_save_and_tamper(self):
  with tempfile.TemporaryDirectory() as d:
   r=[dict(id=str(i),split='verifyTrain',answer=('good' if i%2 else None),start=(0 if i%2 else None),end=(4 if i%2 else None)) for i in range(10)]
   p=[dict(id=str(i),answer='good',start=0,end=4,feature=np.array([i%2,i/10],dtype=np.float32)) for i in range(10)]
   m,t=fit_verifier(r,p);self.assertEqual(t['positive'],5)
   f=pathlib.Path(d)/'verifier.npz';meta=save_verifier(f,m,t);m2=load_verifier(f,meta);np.testing.assert_array_equal(m['coef'],m2['coef'])
   s=verifier_scores(m2,p);self.assertGreater(s[1],s[0])
   with self.assertRaises(ValueError):load_verifier(f,{**meta,'sha256':'0'*64})
 def test_guard_and_weak_verifier(self):
  r=dict(id='x',answer='Mira',start=0,end=4,sentence=0,confidence=.99,margin=.9,agreement=True,structuralConflict=True,verification=.99,feature=np.zeros(2))
  pol=dict(support=.5,margin=.2,verification=.5)
  self.assertEqual(decide([r],pol,'verified')[0]['reason'],'structural-rival')
  self.assertEqual(decide([{**r,'structuralConflict':False,'verification':.1}],pol,'verified')[0]['reason'],'verifier-below-policy')
  a=decide([{**r,'structuralConflict':False}],pol,'verified')[0];self.assertEqual(a['answer'],'Mira');self.assertNotIn('feature',a)
 def test_topic_risk_not_row_count(self):
  r=[dict(id=str(i),group='one',answer='Mira',start=0,end=4) for i in range(100)]
  p=[dict(id=str(i),answer='Mira',start=0,end=4) for i in range(100)]
  s=risk(r,p);self.assertEqual(s['acceptedTopics'],1);self.assertAlmostEqual(s['upper95'],.95)
  p[0]['start']=1;s=risk(r,p);self.assertEqual(s['errorTopics'],1);self.assertEqual(score(r,p)['wrongAnswers'],1)
 def test_zero_wrong_policy(self):
  rows=self.parts['calibration'][:18];p=[dict(id=r['id'],answer='wrong',start=0,end=4,sentence=0,confidence=.99,margin=.8,agreement=True,structuralConflict=False,verification=.99,feature=np.zeros(2)) for r in rows]
  pol,_=calibrate(rows,p,'verified');self.assertEqual(score(rows,decide(p,pol,'verified'))['wrongAnswers'],0)
 def test_real_rank_tiny_fit(self):
  tr=prepare(self.parts['rankTrain'][:18],True);m,t=train(tr,'mlp',17,2);self.assertTrue(np.isfinite(t['lastEpochLoss']))
  r=prepare(self.parts['verifyTrain'][:2]);p=rank([m],r);self.assertEqual(len(p),2);self.assertEqual(len(p[0]['feature']),137)
  vm=dict(mean=np.zeros(137,np.float32),scale=np.ones(137,np.float32),coef=np.zeros(137,np.float32),bias=np.zeros(1,np.float32))
  o=predict([m],vm,dict(support=1.01,margin=.5,verification=1.01),'The coordinator is Mira Reed.','Who is the coordinator?')
  self.assertIsNone(o['answer']);self.assertIsNone(o['evidence']);self.assertFalse(o['sourceTruthVerified'])
 def test_answer_candidate_coverage(self):
  for r,p in zip(self.parts['challenge'],prepare(self.parts['challenge'])):
   self.assertGreaterEqual(p['target'],0,r['id'])
   self.assertEqual(p['candidates'][p['target']]['answer'],r['answer'])
 def test_paired_not_shared_abstention(self):
  r=self.parts['calibration'];p=[dict(id=x['id'],answer=None,start=None,end=None) for x in r]
  self.assertEqual(summarize(r,p)['paired'],{'pairs':18,'directAndParaphrase':0,'allThree':0})
if __name__=='__main__':unittest.main()
