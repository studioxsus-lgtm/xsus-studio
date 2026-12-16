import json
import unittest
try:
 import numpy as np
 import scipy
 import sklearn
except ModuleNotFoundError as e:
 raise unittest.SkipTest('Optional evidence dependencies; dedicated CPU CI requires them') from e
from evidence_followup import corpus,cond_prepared,force_rank,replay,decide_cond,calibrate_cond
from evidence import DIR,score
from evidence_followup_predict import predict
from grounding import train

class ConditionalTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.parts,cls.fresh,cls.audit=corpus()
 def test_audit_and_fresh_groups(self):
  self.assertEqual(self.audit,json.loads((DIR/'followup-audit.json').read_text()))
  self.assertEqual(len(self.fresh),144);self.assertEqual(sum(r['answer'] is not None for r in self.fresh),72)
  g={r['group'] for r in self.fresh}
  self.assertEqual(len(g),8)
  for x in self.parts.values():self.assertFalse(g&{r['group'] for r in x})
 def test_conditional_removes_null_and_guard(self):
  rows=[r for r in self.parts['rankTrain'] if r['answer'] is not None][:4];p=cond_prepared(rows,True)
  self.assertTrue(all(c['answer'] is not None for r in p for c in r['candidates']))
  self.assertTrue(all(r['target']>=0 for r in p))
  for rows in [self.fresh[:1],self.parts['verifyTrain'][:1],[r for r in self.parts['rankTrain'] if r['answer'] is None][:1]]:
   with self.assertRaises(ValueError):cond_prepared(rows,True)
 def test_conditional_ranks_and_replay(self):
  tr=cond_prepared([r for r in self.parts['rankTrain'] if r['answer'] is not None][:8],True);m,t=train(tr,'mlp',17,2)
  rows=self.fresh[:2];p=force_rank([m],cond_prepared(rows));self.assertTrue(all(r['answer'] is not None for r in p));replay([m],rows,p);self.assertTrue(all(isinstance(r['replayStable'],bool) for r in p))
  vm=dict(mean=np.zeros(137,np.float32),scale=np.ones(137,np.float32),coef=np.zeros(137,np.float32),bias=np.zeros(1,np.float32))
  r=predict([m],vm,dict(support=1.01,margin=.5,verification=1.01),'Mira Reed is the coordinator.','Who is the coordinator?')
  self.assertIsNone(r['answer']);self.assertIsNone(r['evidence']);self.assertFalse(r['productionReady'])
 def test_strict_verification_replay_and_rival(self):
  p=dict(id='a',answer='Mira',start=0,end=4,sentence=0,confidence=.99,margin=.8,agreement=True,structuralConflict=False,replayStable=False,verification=.99,feature=np.zeros(137));pol=dict(support=.5,margin=.2,verification=.5)
  self.assertEqual(decide_cond([p],pol,'conditionalVerified')[0]['reason'],'evidence-replay-changed-answer')
  self.assertEqual(decide_cond([{**p,'replayStable':True,'structuralConflict':True}],pol,'conditionalVerified')[0]['reason'],'structural-rival')
 def test_calibration_restricted_and_budget(self):
  with self.assertRaises(ValueError):calibrate_cond(self.fresh[:1],[],'conditionalRank')
  rows=self.parts['calibration'][:18];p=[dict(id=r['id'],answer='wrong',start=0,end=4,sentence=0,confidence=.99,margin=.8,agreement=True,verification=.99,replayStable=True,structuralConflict=False,feature=np.zeros(137)) for r in rows]
  locks,_=calibrate_cond(rows,p,'conditionalVerified')
  for budget,pol in locks.items():self.assertLessEqual(score(rows,decide_cond(p,pol,'conditionalVerified'))['wrongAnswers'],int(budget))
 def test_candidate_coverage_fresh(self):
  for r,p in zip(self.fresh,cond_prepared(self.fresh)):
   if r['answer'] is not None:self.assertGreaterEqual(p['target'],0,r['id'])
if __name__=='__main__':unittest.main()
