import tempfile,pathlib,unittest
try:
 import numpy as np
 import scipy
 import sklearn
except ModuleNotFoundError as e:
 raise unittest.SkipTest('Optional contrast CPU dependencies; dedicated CI requires them') from e
from contrast_data import load,describe,question_rows,pairs,prior_keys
from contrast_model import DIM,ContrastBank,sparse_matrix,sparse_fit,sparse_score,sparse_shapes,fit_contrast_mlp,contrast_score,initialise,pairwise_loss_grad,mlp_shapes
from contrast_study import strict_lock,rank_metrics,predict
from alignment_data import group_folds
from alignment_model import train_ranker
from scope_model import safe_save,safe_load

def toy():
    out=[]
    for i,city in enumerate(('Paris','Lyon','Rome')):
        text=f'{city} is a city. The museum has 12 rooms.'
        out.append(dict(id=f'q:{i}',source='squad',language='en',group=f'test:{i}',split='train',passage=text,qas=[
            dict(id=f'yes:{i}',question='Which city is described?',impossible=False,answers=[dict(text=city,start=0)],plausible=[]),
            dict(id=f'no:{i}',question='Which river is described?',impossible=True,answers=[],plausible=[dict(text=city,start=0)])]))
    return out

class ContrastTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
    cls.parts=load();cls.desc=describe(cls.parts);cls.ranker=train_ranker(toy())[0];cls.bank=ContrastBank(cls.ranker)
 def test_pinned_counts(self):
    self.assertEqual(sum(r['questions'] for r in self.desc.values()),5242)
    self.assertEqual(sum(r['groups'] for r in self.desc.values()),126)
    self.assertEqual([self.desc[k]['humanImpossible'] for k in ('train','calibration','challenge')],[1563,515,543])
    self.assertEqual([self.desc[k]['paragraphs'] for k in ('train','calibration','challenge')],[525,175,182])
 def test_every_paragraph_has_both_human_classes_and_exact_offsets(self):
    for rs in self.parts.values():
        for p in rs:
            y=[q['impossible'] for q in p['qas']]
            self.assertEqual(sum(y),len(y)-sum(y))
            for q in p['qas']:
                self.assertEqual(bool(q['answers']),not q['impossible'])
                for s in q['answers']+q['plausible']:self.assertEqual(p['passage'][s['start']:s['start']+len(s['text'])],s['text'])
 def test_article_isolation(self):
    groups=[{p['group'] for p in v} for v in self.parts.values()]
    self.assertFalse(groups[0]&groups[1] or groups[1]&groups[2] or groups[0]&groups[2])
    ids=[{q['id'] for p in v for q in p['qas']} for v in self.parts.values()]
    self.assertFalse(ids[0]&ids[1] or ids[1]&ids[2] or ids[0]&ids[2])
    _,_,old=prior_keys();self.assertFalse(old&set.union(*ids))
 def test_actual_human_pairs(self):
    r=question_rows(self.parts['train']);pp=pairs(r)
    self.assertEqual(len(pp),4665)
    self.assertTrue(all(r[a]['paragraph']==r[b]['paragraph'] and r[a]['label']==1 and r[b]['label']==0 and 0<=s<=1 for a,b,s in pp))
    self.assertTrue(all('answer' not in x and 'plausible' not in x for x in r))
 def test_oof_group_isolation(self):
    f=group_folds(self.parts['train'])
    self.assertEqual(sum(map(len,f)),525)
    for i,a in enumerate(f):
        for b in f[i+1:]:self.assertFalse({x['group'] for x in a}&{x['group'] for x in b})
    with self.assertRaises(ValueError):group_folds(self.parts['challenge'])
 def test_metadata_invariance(self):
    a=dict(question='Which city?',passage='Paris is a city.',label=1,answer='Paris',group='first')
    b={**a,'label':0,'answer':'London','group':'other','source':'wrong'}
    x,t=self.bank.batch([a,b])
    self.assertEqual(x.shape,(2,DIM));np.testing.assert_array_equal(x[0],x[1]);self.assertEqual(t[0],t[1])
 def test_sparse_dimensions(self):
    r=question_rows(toy());x,t=self.bank.batch(r)
    for c in (False,True):self.assertEqual(sparse_matrix(t,c).shape,(len(r),sparse_shapes(c)['coef'][0]))
 def test_sparse_contrast_fits(self):
    r=question_rows(toy());x,t=self.bank.batch(r);xx=sparse_matrix(t,True);m=sparse_fit(xx,[z['label'] for z in r],pairs(r));p=sparse_score(m,xx)
    self.assertEqual(len(p),len(r));self.assertTrue(np.isfinite(p).all())
    self.assertGreater(rank_metrics(r,p)['all']['accuracy'],.5)
 def test_gradient(self):
    rng=np.random.default_rng(42);x=rng.normal(size=(8,DIM)).astype(np.float32);y=np.array([1,0]*4,np.float32);pp=[(i,i+1,.5) for i in range(0,8,2)]
    m=initialise(x,825);loss,_,g=pairwise_loss_grad(m,x,y,pp);eps=.001
    for k,i in [('w1',(1,2)),('w2',(3,)),('b1',(1,)),('b2',(0,))]:
        old=float(m[k][i]);m[k][i]=old+eps;a=pairwise_loss_grad(m,x,y,pp)[0];m[k][i]=old-eps;b=pairwise_loss_grad(m,x,y,pp)[0];m[k][i]=old
        self.assertAlmostEqual((a-b)/(2*eps),float(g[k][i]),delta=.004)
 def test_training_and_save_checksum(self):
    rng=np.random.default_rng(43);x=rng.normal(size=(32,DIM)).astype(np.float32);y=np.array([1,0]*16,np.float32);x[:,0]=2*y-1;pp=[(i,i+1,.2) for i in range(0,32,2)]
    m,tr=fit_contrast_mlp(x,y,pp,epochs=25)
    self.assertLess(tr['last']['total'],tr['initial']['total'])
    self.assertEqual(tr['steps'],25)
    with tempfile.TemporaryDirectory() as d:
        f=pathlib.Path(d)/'m.npz';meta=safe_save(f,m);r=safe_load(f,meta,mlp_shapes());np.testing.assert_array_equal(contrast_score(r,x),contrast_score(m,x))
        with self.assertRaises(ValueError):safe_load(f,{**meta,'sha256':'0'*64},mlp_shapes())
 def test_invalid_pair_rejected(self):
    x=np.zeros((4,DIM),np.float32)
    with self.assertRaises(ValueError):fit_contrast_mlp(x,[1,0,1,0],[(1,0,.2)],epochs=1)
 def test_calibration_margin_and_refuse_challenge(self):
    rows=[dict(split='calibration',label=1,group='a'),dict(split='calibration',label=0,group='b')]
    l=strict_lock(rows,[.98,.93],[True,True]);self.assertGreaterEqual(l['clusterConservative'],l['strict']);self.assertGreaterEqual(l['clusterConservative'],.945-1e-8)
    with self.assertRaises(ValueError):strict_lock([{**r,'split':'challenge'} for r in rows],[.98,.93],[True,True])
 def test_language_guard(self):
    p=predict((None,None,None),'Cili qytet?','Parisi është qytet.','sq')
    self.assertIsNone(p['score']);self.assertEqual(p['decision'],'abstain');self.assertFalse(p['productionReady'])
    self.assertIsNone(predict((None,None,None),'Quelle ville?','Paris est une ville.','fr')['generatedAnswer'])
 def test_pair_metric_ties(self):
    r=[dict(paragraph='a',question='Which city?',label=1),dict(paragraph='a',question='Which city?',label=0)]
    m=rank_metrics(r,np.array([.5,.5]));self.assertEqual(m['all']['accuracy'],.5);self.assertEqual(m['hard']['pairs'],1)
if __name__=='__main__':unittest.main()
