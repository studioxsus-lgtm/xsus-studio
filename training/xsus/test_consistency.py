import json
import pathlib
import tempfile
import unittest
try:
    import numpy as np
    import scipy
    import sklearn
except ModuleNotFoundError as e:
    raise unittest.SkipTest("Optional semantic study dependencies are not installed; dedicated CI requires them") from e
from scipy.sparse import csr_matrix
from consistency_data import build,DIR,COUNTS,validate
from consistency_gate import assess
from consistency import CLASSES,CI,PAIR_WEIGHT,decode,fit,training_matrix,loss_gradient,prepare,predict,save,load,calibrate,paired_calibration

class ConsistencyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parts,cls.audit=build()
        cls.small=[r for r in cls.parts['train'] if r['group'].endswith('-00')]
    def test_pinned_audit(self):self.assertEqual(self.audit,json.loads((DIR/'audit.json').read_text()))
    def test_groups_and_supervision(self):
        self.assertEqual({k:len(v) for k,v in self.parts.items()},COUNTS);self.assertEqual(len({r['group'] for r in self.parts['train']}),1080);self.assertEqual({r['style'] for r in self.parts['challenge']},{11,12})
        self.assertTrue(all('labels' not in r and 'factIds' not in r for r in self.parts['challenge']))
        self.assertTrue(any(r['subtask']=='link-conflict' for r in self.parts['challenge']))
        self.assertTrue(any(r['subtask']=='link-missing' for r in self.parts['challenge']))
    def test_aligned_training_edges(self):
        x,m,t,e,ew,n=training_matrix(self.small);self.assertGreater(len(e),0);self.assertAlmostEqual(float(ew.sum()),1.);self.assertTrue(np.all(m[e[:,0]]==m[e[:,1]]))
    def test_loss_gradient_finite_difference(self):
        x=csr_matrix([[1.,0.4],[.2,1.],[.5,.1]]);mask=np.ones((3,2),dtype=bool);targets=np.array([[.2,0],[.3,0],[0,.5]]);edges=np.array([[0,1]]);ew=np.ones(1);w=np.array([[.04,-.03],[.02,.08]]);b=np.array([.01,-.02]);eps=1e-6
        _,dw,db,_,_=loss_gradient(x,mask,targets,edges,ew,w,b,.1)
        for i,j in [(0,0),(1,1)]:
            v=w.copy();v[i,j]+=eps;l1=loss_gradient(x,mask,targets,edges,ew,v,b,.1)[0];v[i,j]-=2*eps;l2=loss_gradient(x,mask,targets,edges,ew,v,b,.1)[0];self.assertAlmostEqual((l1-l2)/(2*eps),dw[i,j],places=6)
        c=b.copy();c[0]+=eps;l1=loss_gradient(x,mask,targets,edges,ew,w,c,.1)[0];c[0]-=2*eps;l2=loss_gradient(x,mask,targets,edges,ew,w,c,.1)[0];self.assertAlmostEqual((l1-l2)/(2*eps),db[0],places=6)
    def test_training_rejects_challenge(self):
        with self.assertRaises(ValueError):fit(self.parts['challenge'],'paired',17,steps=1)
        with self.assertRaises(ValueError):calibrate(self.parts['challenge'],[])
    def fake(self,passage,question,labels):
        txt=passage.split(' ');sent=passage.split('. ');sent=[s if s.endswith('.') else s+'.' for s in sent]
        lo=np.zeros((len(labels),len(CLASSES)));hi=lo.copy()
        for i,probs in enumerate(labels):
            for k,v in probs.items():lo[i,CI[k]]=v;hi[i,CI[k]]=v
        return dict(id='sample',passage=passage,question=question,sentences=sent,low=lo,high=hi,mean=lo.copy())
    def test_irrelevant_uncertain_facts_do_not_block(self):
        p=self.fake('Xabcdefgh has R123456. Xijklmnop has V123456.','Which access code for Xabcdefgh?',[{'key':.99},{'key':.34,'box':.33,'ignore':.33},{'qkey':.99}])
        r=decode(p,dict(support=.9,ambiguity=.2));self.assertEqual(r['answer'],'R123456');self.assertEqual(p['passage'][r['start']:r['end']],r['answer'])
    def test_plausible_conflict_requires_abstention(self):
        p=self.fake('Xabcdefgh has R123456. Xabcdefgh has V123456.','Which access code for Xabcdefgh?',[{'key':.99},{'key':.25,'box':.75},{'qkey':.99}])
        self.assertIsNone(decode(p,dict(support=.9,ambiguity=.2))['answer'])
    def test_negative_distractor(self):
        p=self.fake('Xabcdefgh has R123456. Xabcdefgh has not V123456.','Which access code for Xabcdefgh?',[{'key':.99},{'key':.01,'ignore':.99},{'qkey':.99}])
        self.assertEqual(decode(p,dict(support=.9,ambiguity=.2))['answer'],'R123456')
    def test_bridge_and_conflicting_links(self):
        p=self.fake('Xijklmnop serves Xabcdefgh. Xijklmnop marked R123456.','Which station label for Xabcdefgh?',[{'assignr':.98},{'label':.97},{'qbridge':.99}])
        self.assertEqual(decode(p,dict(support=.9,ambiguity=.2))['evidence'],[0,1])
        p=self.fake('Xijklmnop serves Xabcdefgh. Xabcdefgh uses Xqrstuvwx. Xijklmnop marked R123456.','Which station label for Xabcdefgh?',[{'assignr':.98},{'assignf':.8},{'label':.97},{'qbridge':.99}])
        self.assertEqual(decode(p,dict(support=.9,ambiguity=.2))['reason'],'missing-or-conflicting-link')
    def test_question_rival_abstains(self):
        p=self.fake('Xabcdefgh has R123456.','Which code for Xabcdefgh?',[{'key':.99},{'qkey':.91,'qbox':.09}]);p['high'][-1,CI['qbox']]=.25
        self.assertEqual(decode(p,dict(support=.9,ambiguity=.2))['reason'],'ambiguous-intent')
    def test_unsupported_relevant_text_abstains(self):
        p=self.fake('Xabcdefgh has R123456. Xabcdefgh possibly uses two codes R345678 V123456.','Which access code for Xabcdefgh?',[{'key':.99},{},{'qkey':.99}])
        self.assertEqual(decode(p,dict(support=.9,ambiguity=.2))['reason'],'unsupported-relevant-shape')
    def test_counterfactual_span(self):
        p=self.fake('Xabcdefgh has R123456.','Which access code for Xabcdefgh?',[{'key':.99},{'qkey':.99}])
        a=decode(p,dict(support=.9,ambiguity=.2));p['passage']=p['passage'].replace('R123456','V123456');p['sentences']=[p['passage']];b=decode(p,dict(support=.9,ambiguity=.2));self.assertEqual((a['answer'],b['answer']),('R123456','V123456'))
    def test_fit_roundtrip(self):
        m=fit(self.small,'paired',17,steps=4);self.assertEqual(m['pairWeight'],PAIR_WEIGHT['paired']);self.assertTrue(np.isfinite(m['loss']))
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'paired-17.npz';meta=save(p,m);other=load(p,meta);np.testing.assert_array_equal(m['coef'],other['coef'])
            with self.assertRaises(ValueError):load(p,{**meta,'sha256':'0'*64})
            prepared=prepare([other],self.parts['challenge'][:4]);out=predict(prepared,dict(support=1.01,ambiguity=.1));self.assertTrue(all(p['answer'] is None for p in out))
    def test_reorder_and_cross_language_pairs(self):
        for a,b,c in zip(self.parts['challenge'],self.parts['reordered'],self.parts['crossQuestion']):
            self.assertEqual(a['group'],b['group']);self.assertEqual(sorted(a['sentences']),sorted(b['sentences']));self.assertEqual(a['answer'],b['answer']);self.assertEqual(a['question'],b['question']);self.assertNotEqual(a['questionLanguage'],c['questionLanguage'])
    def test_regression_gate_is_not_promotion(self):
        import copy
        def variant(correct,both):
            return dict(calibration={'records':720,'wrongAnswers':0},results={k:{'total':{'records':self.audit['splits'][k]['records'],'answerable':self.audit['splits'][k]['answerable'],'wrongAnswers':0,'correctAnswers':correct}} for k in ('challenge','paraphrase','counterfactual','reordered','crossQuestion')},pairs={'paraphrase':{'answerablePairs':360,'bothCorrectAnswered':both}})
        r=dict(schema=1,experimental=True,productionReady=False,classes=CLASSES,audit=self.audit,variants={'frozenV817':variant(181,128),'independent':variant(282,209),'paired':variant(315,271)})
        a=assess(r,self.audit);self.assertTrue(a['passed']);self.assertFalse(a['productionReady']);bad=copy.deepcopy(r);bad['variants']['paired']['results']['challenge']['total']['wrongAnswers']=1;self.assertFalse(assess(bad,self.audit)['passed']);bad=copy.deepcopy(r);bad['variants']['paired']['pairs']['paraphrase']['bothCorrectAnswered']=0;self.assertFalse(assess(bad,self.audit)['passed'])
    def test_pairs_do_not_count_null_as_answer(self):
        rows=[dict(id='a',group='a',answer=None),dict(id='a-pair',group='a',answer=None),dict(id='b',group='b',answer='R123456'),dict(id='b-pair',group='b',answer='R123456')]
        pred=[dict(id=r['id'],answer=None) for r in rows];p=paired_calibration(rows,pred);self.assertEqual(p['bothCorrectAnswered'],0);self.assertEqual(p['bothCorrectAbstained'],1)
if __name__=='__main__':unittest.main()
