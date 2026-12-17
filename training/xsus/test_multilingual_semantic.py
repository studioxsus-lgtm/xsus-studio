import copy,json,tempfile,unittest
from pathlib import Path
from multilingual_semantic_data import DIR,FILES,components,partition,split_check,safe,describe,checked
try:
    import numpy as np
    import scipy
    import sklearn
    SCIENTIFIC=True
except ModuleNotFoundError:
    SCIENTIFIC=False

class SourceTest(unittest.TestCase):
    def test_pinned_inventory(self):
        m=json.loads((DIR/'provenance.json').read_text())
        self.assertEqual(set(FILES),{f['file'] for f in m['files']})
        self.assertEqual(m['selection']['translation']['records'],6011)
        self.assertEqual(m['selection']['qasc']['records'],1417)
        self.assertFalse(any('belebele' in f['url'] or '/test-' in f['url'] for f in m['files']))
    def test_transitive_group_isolation(self):
        rs=[dict(id=str(i),keys=k) for i,k in enumerate([['a','b'],['b','c'],['c','d'],['e']])]
        components(rs,lambda r:r['keys'])
        self.assertEqual(len({r['group'] for r in rs[:3]}),1)
        self.assertNotEqual(rs[0]['group'],rs[3]['group'])
        a=partition(rs);split_check(a,lambda r:r['keys'])
    def test_official_validation_not_fit(self):
        rs=[dict(id='x',group='g',official='train'),dict(id='y',group='g',official='validation'),dict(id='z',group='h',official='train')]
        out=partition(rs,True);self.assertEqual({r['id'] for r in out},{'y','z'})
        self.assertEqual(out[0]['split'],'challenge')
    def test_leakage_rejected(self):
        rr=[dict(group='a',split='train',text='x'),dict(group='b',split='challenge',text='x')]
        with self.assertRaises(ValueError):split_check(rr,lambda r:[r['text']])
    def test_source_checksum_allowlist(self):
        m=json.loads((DIR/'provenance.json').read_text());m['files'][0]['url']='https://example.com/'
        with tempfile.TemporaryDirectory() as t:
            with self.assertRaises(ValueError):checked(Path(t),m)
    def test_safe(self):
        self.assertTrue(safe('A cat sleeps on a chair.'));self.assertFalse(safe('https://example.com/'));self.assertFalse(safe('hello@example.com'));self.assertFalse(safe('<script>'))
    def test_source_selection_digest(self):
        r=[dict(id='a',group='g',split='train',pair='en-sq')];self.assertEqual(describe(r),describe(copy.deepcopy(r)))
        self.assertNotEqual(describe(r)['sha256'],describe([{**r[0],'id':'b'}])['sha256'])

@unittest.skipUnless(SCIENTIFIC,'Dedicated scientific CPU CI')
class ModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from multilingual_semantic_model import fit_semantic,fit_qa
        # Synthetic fixtures test mechanics, are never included in reported
        # real training or evaluation.
        cls.links=[]
        for i in range(100):
            for l,r,x,y in [('en','sq','book on shelf','libër në raft'),('en','fr','bird in garden','oiseau au jardin')]:
                cls.links.append(dict(id=f'{i}:{r}',group=f'{i}',split='train',leftLanguage=l,rightLanguage=r,left=x+f' {i}',right=y+f' {i}',pair=l+'-'+r))
        cls.qa=[dict(id=f'q{i}',group=f'g{i}',split='train',language='en',question=f'Which item is on shelf {i}?',passage=f'A yellow book is on shelf {i}. A red bowl is on the table.',options=['yellow book','red bowl','green leaf','blue chair'],gold=0) for i in range(25)]
        cls.m,_=fit_semantic(cls.links,cls.qa);cls.h,_=fit_qa(cls.m,cls.qa)
    def test_encoder_shapes(self):
        from multilingual_semantic_model import sem_shapes
        self.assertEqual({k:v.shape for k,v in self.m.items()},sem_shapes())
    def test_semantic_train_guard(self):
        from multilingual_semantic_model import fit_semantic,fit_qa
        with self.assertRaises(ValueError):fit_semantic([{**self.links[0],'split':'challenge'}],self.qa)
        with self.assertRaises(ValueError):fit_qa(self.m,[{**self.qa[0],'split':'calibration'}])
    def test_encoder_language_dims(self):
        from multilingual_semantic_model import encode,LATENT
        z=encode(self.m,['book','livre','libër'],['en','fr','sq'])
        self.assertEqual(z.shape,(3,LATENT));self.assertTrue(np.isfinite(z).all())
    def test_retrieval_pool(self):
        from multilingual_semantic_model import translation_queries,translation_scores
        rs=[{**r,'split':'challenge'} for r in self.links];qs=translation_queries(rs,'challenge');self.assertEqual(len(qs),len(rs)*2)
        self.assertTrue(all(len(set(r['options']))==10 for r in qs))
        s=translation_scores(self.m,qs[:10]);self.assertEqual(set(s),{'lexical','latent','aligned'});self.assertTrue(all(v.shape==(10,10) for v in s.values()))
        with self.assertRaises(ValueError):translation_queries(rs,'train')
    def test_qa_feature_metadata_independence(self):
        from multilingual_semantic_model import qa_features
        r=self.qa[0];l,x,h,e=qa_features(self.m,[r,{**r,'id':'changed','gold':2,'split':'challenge','source':'fake'}])
        np.testing.assert_allclose(x[:4],x[4:],atol=1e-6);np.testing.assert_allclose(l[:4],l[4:],atol=1e-6)
    def test_qa_permutation_evidence(self):
        from multilingual_semantic_model import qa_features
        r=self.qa[0];ix=[3,0,2,1];a,x,h,e=qa_features(self.m,[r]);b,y,j,f=qa_features(self.m,[{**r,'options':[r['options'][i] for i in ix]}])
        np.testing.assert_allclose(x[ix],y,atol=1e-6);np.testing.assert_allclose(a[ix],b,atol=1e-6)
        self.assertEqual([e[0][i] for i in ix],f[0]);self.assertTrue(all(0<=v['start']<v['end']<=len(r['passage']) for v in e[0]))
    def test_eight_options(self):
        from multilingual_semantic_model import qa_scores
        r={**self.qa[0],'options':['red','blue','green','yellow','white','pink','brown','orange']};p,e=qa_scores(self.m,self.h,[r])
        self.assertTrue(all(v.shape==(8,) for v in p.values()));self.assertEqual(len(e[0]),8)
    def test_calibration_guard(self):
        from multilingual_semantic_study import locks
        with self.assertRaises(ValueError):locks(self.qa[:1],{'x':np.array([.5,.4,.3,.2])})
    def test_blank_and_bad_options(self):
        from multilingual_semantic_model import predict,valid
        r=self.qa[0];z=predict(None,None,None,r['question'],'',r['options'],'en')
        self.assertEqual(z['decision'],'abstain');self.assertIsNone(z['score']);self.assertFalse(z['productionReady'])
        self.assertFalse(valid(r['question'],r['passage'],['same']*4,'en'))
        self.assertFalse(valid(r['question'],r['passage'],r['options'],'xx'))
    def test_checkpoint_roundtrip_and_tamper(self):
        from multilingual_semantic_study import save,open_model,QV,TV
        from multilingual_semantic_model import qa_scores,predict
        pol=dict(qa={v:dict(strict=1.01,diagnostic=.9) for v in QV},translation={v:dict(strict=1.01,diagnostic=.9) for v in TV})
        with tempfile.TemporaryDirectory() as t:
            d=Path(t);save(d,self.m,self.h,pol,{},{});m,h,p=open_model(d)
            a,_=qa_scores(self.m,self.h,self.qa[:2]);b,_=qa_scores(m,h,self.qa[:2])
            for v in QV:np.testing.assert_allclose(a[v],b[v],atol=1e-6)
            r=self.qa[0];z=predict(m,h,p['qa']['ensemble'],r['question'],r['passage'],r['options'],'en')
            self.assertEqual(z['decision'],'abstain');self.assertIsNone(z['generatedAnswer']);self.assertFalse(z['sourceTruthVerified'])
            f=d/'encoder.npz';f.write_bytes(f.read_bytes()+b'x')
            with self.assertRaises(ValueError):open_model(d)
    def test_cross_source_check(self):
        from multilingual_semantic_study import compare_sources
        r=self.qa[0]
        with self.assertRaises(ValueError):compare_sources([r],[r])
if __name__=='__main__':unittest.main()
