import json,tempfile,pathlib,unittest
try:
 import numpy as np
 import scipy
 import sklearn
except ModuleNotFoundError as e:
 raise unittest.SkipTest('Optional alignment CPU dependencies; dedicated CI requires them') from e
from alignment_data import fresh,group_folds,make_rows,splits,audit
from alignment_model import SENT_DIM,Q_DIM,CLAIM_DIM,segments,local_features,fit_idf,localisation_examples,train_ranker,FeatureBank,fit_head,score,save_head,load_head
from alignment_study import fit_pair,pair_accuracy,predict
from scope_data import whole
from scope_study import calibrate

def simple():
    out=[]
    for i,city in enumerate(('Paris','Lyon','Rome')):
        text=f'{city} is a city. The museum has 12 rooms.'
        out.append(dict(id=f'q:{i}',source='squad',language='en',group=f'test:{i}',split='train',passage=text,qas=[
            dict(id=f'yes:{i}',question='Which city is described?',impossible=False,answers=[dict(text=city,start=0)],plausible=[]),
            dict(id=f'no:{i}',question='Which river is described?',impossible=True,answers=[],plausible=[dict(text=city,start=0)])]))
    return out

class AlignmentTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
    cls.parts=splits();cls.ranker,cls.info=train_ranker(simple());cls.bank=FeatureBank(cls.ranker)
 def test_fresh_counts_and_groups(self):
    f=self.parts['freshChallenge'];self.assertEqual(len(f),120)
    self.assertEqual(len({r['group'] for r in f}),30)
    qs=[q for p in f for q in p['qas']]
    self.assertEqual(len(qs),629);self.assertEqual(sum(q['impossible'] for q in qs),172)
    self.assertFalse({p['group'] for p in f}&{p['group'] for k in ('train','calibration','challenge') for p in self.parts[k]})
 def test_fresh_paragraphs_and_ids_are_disjoint(self):
    f=self.parts['freshChallenge'];ids={p['id'] for p in f};qids={p['source']+':'+q['id'] for p in f for q in p['qas']}
    for k in ('train','calibration','challenge'):
        self.assertFalse(ids&{p['id'] for p in self.parts[k]})
        self.assertFalse(qids&{p['source']+':'+q['id'] for p in self.parts[k] for q in p['qas']})
    self.assertFalse(audit(self.parts)['productionReady'])
 def test_oof_groups(self):
    records=self.parts['train'];f=group_folds(records)
    self.assertEqual(sum(map(len,f)),len(records))
    for i,a in enumerate(f):
        for b in f[i+1:]:self.assertFalse({p['group'] for p in a}&{p['group'] for p in b})
    self.assertEqual(group_folds(records),f)
    with self.assertRaises(ValueError):group_folds(self.parts['calibration'])
 def test_answerability_separate_ground_truth(self):
    q,c=make_rows(self.parts['freshChallenge'],'freshChallenge')
    self.assertEqual(sum(x['kind']=='human-answerable' for x in q),457)
    self.assertEqual(sum(x['kind']=='human-impossible' for x in q),172)
    self.assertTrue(all('answer' not in x for x in q))
    self.assertTrue(all(not x['label'] for x in q if x['kind']=='constructed-wrong-document'))
    self.assertTrue(all(not whole(x['answer'],x['passage']) for x in c if x['kind']=='wrong-document'))
    self.assertEqual(sum(x['kind']=='human-impossible' for x in c),172)
 def test_train_idf_and_sentence_supervision(self):
    rs=simple();idf=fit_idf(rs)
    self.assertIn('city',idf);self.assertNotIn('river',idf)
    x,y,k=localisation_examples(rs,idf)
    self.assertEqual(x.shape[1],SENT_DIM);self.assertEqual(int(y.sum()),3)
    self.assertEqual(k['human-impossible-sentence'],6)
    with self.assertRaises(ValueError):fit_idf([{**rs[0],'split':'challenge'}])
 def test_offsets_and_whole_candidate(self):
    text='Paris is a city. The museum has 12 rooms.'
    ss=segments(text)
    self.assertEqual(len(ss),2)
    self.assertTrue(all(text[a:b]==s for a,b,s in ss))
    self.assertTrue(self.bank.candidate('Which city?',text,'Paris')[1])
    self.assertFalse(self.bank.candidate('Which city?',text,'Par')[1])
    self.assertFalse(self.bank.candidate('Which city?',text,'Berlin')[1])
 def test_feature_dimensions_and_label_invariance(self):
    r=dict(question='Which city?',passage='Paris is a city.',answer='Paris',label=1,source='test')
    changed={**r,'label':0,'source':'other','group':'other','split':'challenge'}
    q=self.bank.qfeatures([r,changed]);x,m=self.bank.cfeatures([r,changed])
    self.assertEqual(q.shape,(2,Q_DIM));self.assertEqual(x.shape,(2,CLAIM_DIM))
    np.testing.assert_array_equal(q[0],q[1]);np.testing.assert_array_equal(x[0],x[1]);self.assertEqual(m.tolist(),[True,True])
    self.assertTrue(np.isfinite(x).all())
 def test_train_head_and_checksum(self):
    rng=np.random.default_rng(42);x=rng.normal(size=(60,Q_DIM)).astype(np.float32);y=(x[:,0]>0).astype(np.int32)
    m=fit_head(x,y);p=score(m,x);self.assertGreater(float(((p>=.5)==y).mean()),.7)
    with tempfile.TemporaryDirectory() as d:
        path=pathlib.Path(d);meta=save_head(path,'qa',m);loaded=load_head(path,'qa',meta,Q_DIM)
        np.testing.assert_array_equal(score(loaded,x),p)
        with self.assertRaises(ValueError):load_head(path,'qa',{**meta,'sha256':'0'*64},Q_DIM)
 def test_contrastive_pairs(self):
    rows=[dict(question='What?',passage='There are 1 and 2.',kind='human-supported',answer='1',label=1),dict(question='What?',passage='There are 1 and 2.',kind='annotated-other-answer',answer='2',label=0)]
    x=np.zeros((2,CLAIM_DIM),np.float32);x[0,0]=1;x[1,0]=-1
    m,n=fit_pair(rows,x);self.assertEqual(n,1);self.assertEqual(pair_accuracy(rows,score(m,x))['accuracy'],1.)
 def test_predict_question_independent_of_candidate_and_fail_closed(self):
    def h(n):return dict(mean=np.zeros(n,np.float32),scale=np.ones(n,np.float32),coef=np.zeros(n,np.float32),bias=np.zeros(1,np.float32))
    st=(dict(ranker=self.ranker,qa=h(Q_DIM),alignment=h(CLAIM_DIM),pair=h(CLAIM_DIM)),dict(qa={'answerability':dict(strict=1.01)},claim={'joint-answerability':dict(strict=1.01)}))
    a=predict(st,'Which city?','Paris is a city.','Paris');b=predict(st,'Which city?','Paris is a city.','London')
    self.assertEqual(a['answerability'],b['answerability'])
    self.assertIsNone(a['claim']['supportedCandidateForReview']);self.assertFalse(b['claim']['exactSentenceSpan'])
    self.assertIsNone(a['generatedAnswer']);self.assertFalse(a['sourceTruthVerified'])
 def test_calibration_only(self):
    rows=[dict(split='calibration',label=1,group='a'),dict(split='calibration',label=0,group='b')]
    lock=calibrate(rows,[.7,.99],[True,True],'label')
    self.assertGreater(lock['strict'],.99)
    with self.assertRaises(ValueError):calibrate([{**r,'split':'freshChallenge'} for r in rows],[.7,.99],[True,True],'label')
if __name__=='__main__':unittest.main()
