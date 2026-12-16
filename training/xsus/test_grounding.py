import json
import pathlib
import tempfile
import unittest
try:
    import numpy as np
    import scipy
    import sklearn
except ModuleNotFoundError as e:
    raise unittest.SkipTest("Optional semantic dependencies; dedicated CI requires them") from e
from grounding_data import DIR,build
from grounding import candidates,prepare,train,save,load,apply,metrics,calibrate,factual_pairs,paired,proposal
from grounding_transfer import build as transfer,calibrate as transfer_calibrate
from grounding_predict import predict

class GroundingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parts,cls.audit=build()
        _,cls.new,cls.transfer_audit=transfer()
    def test_pinned_audits(self):
        self.assertEqual(self.audit,json.loads((DIR/'audit.json').read_text()))
        self.assertEqual(self.transfer_audit,json.loads((DIR/'transfer-audit.json').read_text()))
    def test_heldout_groups(self):
        groups=[{r['group'] for r in self.parts[k]} for k in ('train','calibration','challenge','factual')]
        for i,a in enumerate(groups):
            for b in groups[i+1:]:self.assertFalse(a&b)
        groups=[{r['group'] for r in rows} for rows in self.new.values()]
        for i,a in enumerate(groups):
            for b in groups[i+1:]:self.assertFalse(a&b)
        self.assertEqual([len(g) for g in groups],[6,4,5])
    def test_answer_offsets_and_missing(self):
        for rows in list(self.parts.values())+list(self.new.values()):
            for r in rows:
                if r['answer'] is None:self.assertEqual((r['start'],r['end']),(None,None))
                else:self.assertEqual(r['passage'][r['start']:r['end']],r['answer'])
    def test_plain_span_candidates(self):
        p='The opening is on 12 May 2032. The coordinator is Mira Blue Reed.'
        c,x,h=candidates(p,'Who is the coordinator?')
        self.assertIsNone(c[0]['answer'])
        self.assertIn('Mira Blue Reed',[r['answer'] for r in c])
        self.assertIn('12 May 2032',[r['answer'] for r in c])
        self.assertTrue(all(p[r['start']:r['end']]==r['answer'] for r in c[1:]))
        self.assertEqual(x.shape,(len(c),105));self.assertTrue(np.isfinite(x).all())
    def test_no_gold_features(self):
        r=self.parts['challenge'][0];r2={**r,'start':None,'end':None,'answer':None}
        a,b=prepare([r,r2]);np.testing.assert_array_equal(a['x'],b['x']);self.assertEqual(a['candidates'],b['candidates'])
    def test_training_split_guard(self):
        with self.assertRaises(ValueError):prepare(self.parts['challenge'][:1],True)
        with self.assertRaises(ValueError):prepare(self.new['sourceCalibration'][:1],True)
        with self.assertRaises(ValueError):train(prepare(self.parts['train'][:1]),'linear',17,1)
    def test_calibration_split_guard(self):
        with self.assertRaises(ValueError):calibrate(self.parts['challenge'][:1],[])
        with self.assertRaises(ValueError):transfer_calibrate(self.new['sourceChallenge'][:1],[])
    def test_input_bounds(self):
        for p,q in [('', 'a'),('a',''),('a'*5001,'b'),('a','b'*701),('...','q')]:
            with self.assertRaises(ValueError):candidates(p,q)
    def test_policy_blocks_disagreement_and_low_support(self):
        p=dict(id='p',answer='Mira',start=1,end=5,sentence=0,confidence=.99,margin=.9,agreement=False)
        self.assertIsNone(apply([p],dict(support=.5,margin=.1))[0]['answer'])
        self.assertIsNone(apply([{**p,'agreement':True,'margin':.01}],dict(support=.5,margin=.1))[0]['start'])
    def test_calibration_error_budget(self):
        rows=self.parts['calibration'][:12];p=[dict(id=r['id'],answer='wrong',start=0,end=5,sentence=0,confidence=.99,margin=.8,agreement=True) for r in rows]
        pol,_=calibrate(rows,p)
        self.assertLessEqual(metrics(rows,apply(p,pol))['wrongAnswers'],2)
    def test_real_fit_save_and_inference(self):
        tr=prepare(self.parts['train'][:12],True);self.assertEqual(len(tr),12)
        for variant in ('linear','mlp'):
            m,t=train(tr,variant,17,2);self.assertTrue(np.isfinite(t['lastEpochLoss']))
            with tempfile.TemporaryDirectory() as d:
                p=pathlib.Path(d)/f'{variant}-17.npz';meta=save(p,m,t);m2=load(p,meta)
                np.testing.assert_array_equal(m['w'],m2['w'])
                with self.assertRaises(ValueError):load(p,{**meta,'sha256':'0'*64})
                r=predict([m2],dict(support=1.01,margin=.5),'Mira is the coordinator.','Who is the coordinator?')
                self.assertIsNone(r['answer']);self.assertFalse(r['productionReady'])
    def test_pairs_do_not_count_shared_abstentions(self):
        rows=self.new['sourceChallenge'];p=[dict(id=r['id'],answer=None) for r in rows]
        self.assertEqual(factual_pairs(rows,p),dict(pairs=15,bothCorrectAnswered=0))
        c=self.parts['challenge'];other=self.parts['paraphrase']
        self.assertEqual(paired(c,[dict(answer=None) for r in c],other,[dict(answer=None) for r in other])['bothCorrectAnswered'],0)
    def test_source_answer_candidate_coverage(self):
        for rows in [self.parts['factual'],self.new['sourceChallenge']]:
            for r,x in zip(rows,prepare(rows)):
                self.assertGreaterEqual(x['target'],0,r['id'])
                self.assertEqual(x['candidates'][x['target']]['answer'],r['answer'])
if __name__=='__main__':unittest.main()
