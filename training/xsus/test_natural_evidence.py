import copy,hashlib,json,tempfile,unittest
from pathlib import Path
from natural_evidence_data import (DIR,LANGS,MODES,eligible_link,safe,source_bytes,blob,candidate_groups,no_exact_overlap,describe)
try:
    import numpy as np
    import scipy
    import sklearn
    SCIENTIFIC=True
except ModuleNotFoundError:
    SCIENTIFIC=False

class SourceTest(unittest.TestCase):
    def test_pinned_manifest(self):
        m=json.loads((DIR/'provenance.json').read_text())
        self.assertTrue(m['testOnly']);self.assertEqual(m['selection']['records'],813)
        self.assertEqual(m['selection']['byLanguage'],{l:271 for l in LANGS})
        self.assertEqual(len(m['sources']),3)
    def test_allowlist(self):
        self.assertTrue(eligible_link('https://en.wikibooks.org/wiki/Plants'))
        for x in ('https://example.com/wiki/Plants','http://en.wikibooks.org/wiki/Plants','https://en.wikibooks.org/wiki/Unknown'):
            self.assertFalse(eligible_link(x))
    def test_safe_filter(self):
        self.assertTrue(safe('Plants grow in soil.'));self.assertFalse(safe('<script>'));self.assertFalse(safe('contact a@b.com'))
    def test_source_checks(self):
        with tempfile.TemporaryDirectory() as t:
            d=Path(t);b=b'example';f=d/'eng_Latn.jsonl';f.write_bytes(b)
            m=dict(path='data/eng_Latn.jsonl',local=f.name,bytes=len(b),blobSha=blob(b),sha256=hashlib.sha256(b).hexdigest())
            self.assertEqual(source_bytes(d,m),b);f.write_bytes(b'changed')
            with self.assertRaises(ValueError):source_bytes(d,m)
            with self.assertRaises(ValueError):source_bytes(d,{**m,'local':'../bad'})
    def test_no_benchmark_fit(self):
        with self.assertRaises(ValueError):candidate_groups([], 'benchmark')
        with self.assertRaises(ValueError):candidate_groups([{'split':'benchmark'}],'train')
    def test_exact_overlap(self):
        x=dict(language='en',question='Question?',passage='Source text.')
        with self.assertRaises(ValueError):no_exact_overlap([x],[{**x,'question':'Different?'}])
        with self.assertRaises(ValueError):no_exact_overlap([x],[{**x,'passage':'Different.'}])
        no_exact_overlap([x],[{**x,'language':'fr'}])
    def test_description(self):
        r=[dict(language=l,group='g',parallel='q') for l in LANGS]
        self.assertEqual(describe(r)['parallelQuestions'],1)

@unittest.skipUnless(SCIENTIFIC,'Dedicated scientific CPU CI')
class ModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from natural_evidence_data import prior_records
        from alignment_model import train_ranker
        from natural_evidence_model import batch,fit_heads
        cls.parts=prior_records();cls.rows={k:candidate_groups(v,k) for k,v in cls.parts.items()}
        cls.rank,_=train_ranker(cls.parts['train'][:50])
        cls.sample=cls.rows['train'][:32];x,_,_=batch(cls.sample,cls.rank)
        cls.m,_=fit_heads(x,cls.sample);cls.m['ranker']=cls.rank
    def test_inventory(self):
        self.assertEqual([len(self.rows[k]) for k in MODES],[4101,1360,1443])
        for rr in self.rows.values():
            self.assertTrue(all(len(set(r['options']))==4 and -1<=r['gold']<4 for r in rr))
            self.assertTrue(all(r['kind']=='authored-role' for r in rr if r['language']=='sq'))
    def test_train_groups(self):
        from natural_evidence_study import folds
        a=folds(self.parts['train'])
        self.assertEqual(sum(map(len,a)),len(self.parts['train']))
        for i,k in enumerate(MODES):
            for j in MODES[i+1:]:self.assertFalse({r['group'] for r in self.rows[k]}&{r['group'] for r in self.rows[j]})
    def test_candidate_permutation_and_offsets(self):
        from natural_evidence_model import candidates
        r=self.sample[0];args=(r['question'],r['passage']);x,ev,h=candidates(*args,r['options'],r['language'],self.rank);ix=[2,0,3,1]
        z,ee,j=candidates(*args,[r['options'][i] for i in ix],r['language'],self.rank)
        np.testing.assert_allclose(z,x[ix],atol=1e-6);np.testing.assert_allclose(j,h[ix],atol=1e-6)
        for e in ev:self.assertEqual(r['passage'][e['start']:e['end']],e['text'])
        self.assertEqual(ee,[ev[i] for i in ix])
    def test_gold_and_meta_not_features(self):
        from natural_evidence_model import batch
        r=self.sample[0];z={**r,'gold':-1,'id':'changed','source':'changed','split':'benchmark','group':'changed'}
        x,_,_=batch([r,z],self.rank);np.testing.assert_array_equal(x[:4],x[4:])
    def test_runtime_missing(self):
        from natural_evidence_model import predict
        r=self.sample[0]
        for p in ('',' ','x'*2001):
            o=predict(None,{'strict':.5},r['question'],p,r['options'],r['language'])
            self.assertEqual(o['decision'],'abstain');self.assertIsNone(o['score']);self.assertIsNone(o['generatedAnswer'])
    def test_invalid_options(self):
        from natural_evidence_model import valid
        r=self.sample[0]
        for opts in ([],['same']*4,[1,2,3,4],None):
            self.assertFalse(valid(r['question'],r['passage'],opts,r['language']))
    def test_rank_margin(self):
        from natural_evidence_model import top_score
        self.assertEqual(top_score(np.array([.5,.5,.5,.5]))[2],0)
        self.assertEqual(top_score(np.array([.2,.9,.4,.1]))[0],1)
    def test_training_calibration_guards(self):
        from natural_evidence_model import fit_heads,DIM
        from natural_evidence_study import folds
        from scope_study import calibrate
        with self.assertRaises(ValueError):fit_heads(np.zeros((4,DIM)),self.rows['challenge'][:1])
        with self.assertRaises(ValueError):folds(self.parts['calibration'])
        with self.assertRaises(ValueError):calibrate([{'split':'benchmark','label':0}],np.zeros(1),np.ones(1,bool),'label')
    def test_runtime_and_reload(self):
        from natural_evidence_study import save,open_model,VARIANTS
        from natural_evidence_model import predict,scores
        locks={v:dict(strict=1.01,diagnostic=.9) for v in VARIANTS}
        with tempfile.TemporaryDirectory() as t:
            d=Path(t);save(d,self.m,{},locks,{});m,pol=open_model(d)
            p,_=scores(self.m,self.sample[:2]);q,_=scores(m,self.sample[:2])
            for v in VARIANTS:np.testing.assert_allclose(p[v],q[v],atol=1e-7)
            r=self.sample[0];z=predict(m,pol['ensemble'],r['question'],r['passage'],r['options'],r['language'])
            self.assertEqual(z['decision'],'abstain');self.assertFalse(z['productionReady']);self.assertFalse(z['sourceTruthVerified'])
            f=d/'idf.json';f.write_bytes(f.read_bytes()+b' ')
            with self.assertRaises(ValueError):open_model(d)
    def test_shuffled_different_groups(self):
        from natural_evidence_study import shuffled
        rs=[dict(id=str(i),group=str(i),language=l,passage=str(i)) for l in LANGS for i in range(3)]
        rs=[{**r,'id':r['id']+r['language']} for r in rs]
        for a,b in zip(rs,shuffled(rs)):self.assertNotEqual(a['passage'],b['passage'])
    def test_parallel(self):
        from natural_evidence_study import parallel
        rr=[dict(parallel='a',language=l,choice=0,label=1) for l in LANGS]
        self.assertEqual(parallel(rr),dict(questions=1,sameChoice=1,allCorrect=1))
        rr[-1]['choice']=1;rr[-1]['label']=0;self.assertEqual(parallel(rr)['allCorrect'],0)
if __name__=='__main__':unittest.main()
