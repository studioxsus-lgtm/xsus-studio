import json
import pathlib
import tempfile
import unittest
try:
 import numpy as np
 import scipy
 import sklearn
except ModuleNotFoundError as e:
 raise unittest.SkipTest('Optional domain CPU dependencies; dedicated CI requires them') from e
from contextual_encoder import init
from contextual_eval import fit_binary
from contextual_data import LANGS,norm
from domain_data import DIR,SPLITS,source_rows,splits,audit,Pools,facts,factid,question,passage,evaluation_cases
from domain_fit import grouped_contrast,train_domain,train_relation,relation_proba,save_relation,load_relation,REL_CLASSES
from domain_eval import Bank,partition_verifier,calibrate,calibrate_pair,retrieval_metrics,proposals,retrieval_rows,sentence_scores,pair_bank,pair_features,fit_ranker,pair_metrics,VARIANTS
from domain_extract import gitblob
from domain_predict import predict

class DomainEvidenceTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.rows=source_rows();cls.parts=splits();cls.audit=audit()
  cls.model=init(17)
  cls.relation,cls.nt=train_relation(cls.parts['train'])
  cls.models={k:[cls.model] for k in ('parent','ordinary','hard')}
 def test_pinned_audit_and_source_records(self):
  self.assertEqual(self.audit,json.loads((DIR/'audit.json').read_text()));self.assertEqual(len(self.rows),891)
  self.assertEqual(self.audit['unassignedCityAliases'],6);self.assertEqual([len(self.parts[k]) for k in SPLITS],[414,103,66,104,198])
  m=json.loads((DIR/'provenance.json').read_text());self.assertEqual({s['repo'] for s in m['sources']},{'unicode-org/cldr-json','nvkelso/natural-earth-vector'})
  self.assertEqual(sum(len(s['paths']) for s in m['sources']),17);self.assertTrue(all(len(p['blobSha'])==40 for s in m['sources'] for p in s['paths']))
  self.assertEqual(gitblob(b''),'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
 def test_entity_group_and_source_disjoint(self):
  for i,s in enumerate(SPLITS):
   for t in SPLITS[i+1:]:
    for k in ('id','group'):self.assertFalse({x[k] for x in self.parts[s]}&{x[k] for x in self.parts[t]})
  self.assertTrue(all(x['source']=='natural-earth' and x['domain']=='city' for x in self.parts['sourceChallenge']))
  self.assertTrue(all(x['source']=='cldr' for k in SPLITS[:4] for x in self.parts[k]))
  self.assertFalse({norm(n) for t in self.rows if t['source']=='cldr' for n in t['names'].values()} & {norm(n) for t in self.parts['sourceChallenge'] for n in t['names'].values()})
 def test_independent_ranker_and_verifier_groups(self):
  a,b=partition_verifier(self.parts['verifier']);self.assertEqual((len(a),len(b)),(54,49))
  self.assertFalse({x['group'] for x in a}&{x['group'] for x in b})
  with self.assertRaises(ValueError):partition_verifier(self.parts['challenge'])
 def test_three_genuine_hard_negatives(self):
  for mode in ('train','challenge','sourceChallenge'):
   rs=self.parts[mode];pool=Pools(rs)
   for t,r in facts(rs):
    pos=factid(t,r);ds=pool.distractors(t,r,'guard:'+pos)
    self.assertEqual(len({factid(*d) for d in ds}),3);self.assertNotIn(pos,{factid(*d) for d in ds})
    self.assertEqual(ds[0][0]['id'],t['id']);self.assertNotEqual(ds[0][1],r)
    self.assertEqual(ds[1][1],r);self.assertNotEqual(ds[1][0]['id'],t['id'])
 def test_positive_never_in_missing_context(self):
  for mode in ('challenge','sourceChallenge'):
   pool=Pools(self.parts[mode])
   for t,r in facts(self.parts[mode]):
    c=pool.case(t,r,'sq','fr',2);target=factid(t,r);d=c['candidates'][c['target']]
    self.assertEqual(d['id'],target);self.assertIn(d['primary'],d['sentences'])
    self.assertEqual(len(c['candidates']),4)
    for i,x in enumerate(c['candidates']):
     self.assertNotEqual(x['otherId'],target)
     self.assertEqual(len(set(x['sentences'])),2)
     if i!=c['target']:self.assertNotIn(d['primary'],x['sentences'])
 def test_directions_and_template_isolation(self):
  cases=list(evaluation_cases(self.parts['challenge'][:2],'challenge'))
  self.assertEqual({(x['ql'],x['dl']) for x in cases},{(a,b) for a in LANGS for b in LANGS})
  self.assertTrue(all(x['view'] in (2,3) for x in cases))
  t=self.parts['challenge'][0];r=next(iter(t['facts']))
  self.assertTrue(all(question(t,r,l,a)!=question(t,r,l,b) and passage(t,r,l,a)!=passage(t,r,l,b) for l in LANGS for a in (0,1) for b in (2,3)))
  with self.assertRaises(ValueError):list(evaluation_cases(self.parts['challenge'],'verifier'))
 def test_grouped_contrast_gradient(self):
  rng=np.random.default_rng(42);q=rng.normal(size=(3,5)).astype(np.float32)/4;d=rng.normal(size=(3,4,5)).astype(np.float32)/4
  loss,g,h=grouped_contrast(q,d);self.assertTrue(np.isfinite(loss));eps=.001
  for x,y,index in ((q,g,(0,1)),(d,h,(1,2,3))):
   old=float(x[index]);x[index]=old+eps;a=grouped_contrast(q,d)[0];x[index]=old-eps;b=grouped_contrast(q,d)[0];x[index]=old
   self.assertAlmostEqual((a-b)/(2*eps),float(y[index]),delta=.003)
 def test_actual_hard_fit_and_split_guards(self):
  m=init(17);before=m['embedding'].copy();rs=self.parts['train'][:12];s=train_domain(m,rs,17,True,epochs=1,batch=8)
  self.assertGreater(s['steps'],0);self.assertEqual(s['distractorsPerGroup'],3);self.assertFalse(np.array_equal(before,m['embedding']))
  with self.assertRaises(ValueError):train_domain(m,self.parts['challenge'][:12],17,True,epochs=1)
  with self.assertRaises(ValueError):train_relation(self.parts['challenge'])
 def test_relation_model_and_tamper(self):
  self.assertEqual(self.relation['coef'].shape[0],len(REL_CLASSES));p=relation_proba(self.relation,['Quelle est la monnaie de ce territoire ?','Cili është kodi i gjuhës?'])
  np.testing.assert_allclose(p.sum(axis=1),1,atol=1e-6)
  with tempfile.TemporaryDirectory() as d:
   f=pathlib.Path(d)/'r.npz';meta=save_relation(f,self.relation);loaded=load_relation(f,meta);np.testing.assert_array_equal(loaded['coef'],self.relation['coef'])
   with self.assertRaises(ValueError):load_relation(f,{**meta,'sha256':'0'*64})
 def test_whole_word_claim_matching(self):
  b=Bank(['en','The English language is listed.','The language code is en.'],self.models,self.relation)
  self.assertEqual(b.exact([0,0],[1,2]).tolist(),[0.,1.])
 def test_candidate_features_only_depend_on_text(self):
  b=Bank(['Which language code?','The language code is de.'],self.models,self.relation)
  x=b.similarities([0],[1]);y=b.similarities([0],[1]);np.testing.assert_array_equal(x,y);self.assertEqual(x.shape,(1,10))
  self.assertTrue(np.isfinite(x).all())
 def test_retrieval_and_pair_shapes(self):
  rs=self.parts['verifier'];pool=Pools(rs);cases=[pool.case(t,r,'sq','en',0) for t,r in facts(rs[:2])]
  b,q,s,fs=pair_bank(cases,self.models,self.relation);self.assertEqual(fs.shape,(len(cases),4,2,10))
  rk=fit_ranker(cases,fs);ss=sentence_scores(fs,'hybrid',rk);rows=retrieval_rows(cases,fs,ss)
  self.assertEqual(len(rows),2*len(cases));self.assertTrue(all(not r['correct'] and r['target'] is None for r in rows if r['missing']))
  meta,x=pair_features(cases,b,s,fs,ss);self.assertEqual(len(meta),len(x));self.assertEqual(x.shape[1],45)
  self.assertTrue(any(r['kind']=='rivalInContext' and r['label']==0 for r in meta))
  with self.assertRaises(ValueError):fit_ranker([{**c,'split':'challenge'} for c in cases],fs)
 def test_calibration_restricted_and_reject_all(self):
  vm=fit_binary([[0.],[1.],[.2],[.8]],[0,1,0,1])
  rows=[dict(split='calibration',features=[.5],correct=c,margin=.1) for c in (True,False)]
  p,grid=calibrate(rows,vm);self.assertTrue(any(g['wrong']==0 for g in grid));self.assertEqual(p['threshold'],1.01)
  with self.assertRaises(ValueError):calibrate([{**r,'split':'challenge'} for r in rows],vm)
  with self.assertRaises(ValueError):calibrate_pair([dict(split='challenge',label=1)],[[.5]],vm)
 def test_group_uncertainty_not_views(self):
  rr=[dict(group='a',missing=False,correct=True,rank=1,accepted=True) for i in range(90)]
  m=retrieval_metrics(rr);self.assertEqual(m['acceptedGroups'],1);self.assertAlmostEqual(m['diagnosticUpper95'],.95)
 def test_runtime_shape_and_abstention(self):
  model=lambda n:dict(mean=np.zeros(n,np.float32),scale=np.ones(n,np.float32),coef=np.zeros(n,np.float32),bias=np.zeros(1,np.float32))
  study=(self.models,self.relation,model(10),model(16),model(45),dict(threshold=1.01,margin=.25),1.01,'hybrid')
  docs=[dict(id=str(i),language='en',sentences=['A source document.','Another statement.']) for i in range(3)]
  r=predict(study,'What is the code?','en',docs,'AB');self.assertIsNone(r['candidateEvidence']);self.assertIsNone(r['generatedAnswer']);self.assertFalse(r['sourceTruthVerified']);self.assertFalse(r['productionReady'])
  with self.assertRaises(ValueError):predict(study,'x','en',docs[:2])
  with self.assertRaises(ValueError):predict(study,'x','en',[docs[0],docs[0],docs[2]])
  with self.assertRaises(ValueError):predict(study,'x','en',[{**docs[0],'target':True},docs[1],docs[2]])
if __name__=='__main__':unittest.main()
