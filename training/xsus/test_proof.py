import copy,json,tempfile,unittest
from pathlib import Path
from proof_data import DIR,FIELDS,LANGS,MODES,load,registry,scenarios,counts,sha,valid_value,safe_key
from proof_gate import freeze,verify,verify_rendered,open_registry
# Keep deterministic source proof tests in general CPU CI even when scientific
# dependencies are absent. Learned tests explicitly skip only there.
try:
    import numpy as np
    import scipy
    import sklearn
    SCIENTIFIC=True
except ModuleNotFoundError:
    SCIENTIFIC=False
if SCIENTIFIC:
    import proof_model as pm
    from proof_study import save,open_model,stress,rendering_stress
    from scope_study import calibrate
    from relation_cards import candidate_pairs

class SourceProofTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.groups,cls.manifest=load();cls.index=open_registry()
        cls.r=cls.groups['train'][0]['entities'][0]['facts']['name.en']
        cls.target=dict(entity=cls.r['entity'],field=cls.r['field']);cls.v=cls.r['value']
    def test_pinned_inventory(self):
        self.assertEqual(len(self.manifest['sources']),10)
        self.assertEqual(sum(v['entities'] for v in counts(self.groups).values()),220)
        self.assertEqual(len(self.index),880)
        self.assertEqual(sha(self.groups),self.manifest['pairsSha256'])
    def test_entity_group_isolation(self):
        for i,k in enumerate(MODES):
            for j in MODES[i+1:]:
                self.assertFalse({g['group'] for g in self.groups[k]}&{g['group'] for g in self.groups[j]})
                self.assertFalse({e['entity'] for g in self.groups[k] for e in g['entities']}&{e['entity'] for g in self.groups[j] for e in g['entities']})
    def test_verified_record_only(self):
        v=verify(self.index,self.target,[self.r],self.v)
        self.assertTrue(v['snapshotRecordVerified']);self.assertEqual(v['decision'],'review-only')
        self.assertFalse(v['sourceTruthVerified']);self.assertFalse(v['productionReady'])
        self.assertIsNone(v['generatedAnswer']);self.assertEqual(v['evidenceProof']['source'],self.r['source'])
    def test_source_record_cannot_be_mutated(self):
        original=registry(self.groups);k=(self.r['entity'],self.r['field']);local=copy.deepcopy(original);f=freeze(local)
        local[k]['value']='altered';local[k]['source']['blobSha']='bad'
        self.assertEqual(f[k]['value'],self.r['value']);self.assertEqual(f[k]['source']['blobSha'],self.r['source']['blobSha'])
        with self.assertRaises(TypeError):f[k]['source']['pointer']='bad'
    def test_unsupported_claim(self):
        r=verify(self.index,self.target,[self.r],self.v+'?');self.assertEqual(r['reason'],'candidate-mismatch')
        self.assertIsNone(r['evidenceProof'])
    def test_missing_target(self):
        e=self.groups['train'][0]['entities'][0];r=e['facts']['name.fr']
        self.assertEqual(verify(self.index,self.target,[r],r['value'])['reason'],'missing-target')
    def test_duplicate_and_conflict(self):
        self.assertEqual(verify(self.index,self.target,[self.r,self.r],self.v)['reason'],'duplicate-record')
        self.assertEqual(verify(self.index,self.target,[self.r,{**self.r,'value':self.v+'?'}],self.v)['reason'],'conflicting-record')
    def test_forged_source_values(self):
        r={**self.r,'value':self.v+'?'}
        self.assertEqual(verify(self.index,self.target,[r],r['value'])['reason'],'snapshot-value-mismatch')
        for k in ('revision','path','blobSha','pointer','selector'):
            bad={**self.r,'source':{**self.r['source'],k:'wrong'}}
            self.assertEqual(verify(self.index,self.target,[bad],self.v)['reason'],'source-mismatch')
    def test_unrelated_forgery_blocks_entire_evidence(self):
        r=self.groups['train'][0]['entities'][1]['facts']['name.en']
        r={**r,'source':{**r['source'],'blobSha':'0'*40}}
        self.assertEqual(verify(self.index,self.target,[self.r,r],self.v)['reason'],'source-mismatch')
    def test_bad_inputs_fail_closed(self):
        for t,rs,c in [(None,[self.r],self.v),(dict(entity=self.r['entity'],field=[]),[self.r],self.v),(self.target,{},self.v),(self.target,[],self.v),(self.target,[None],self.v),(self.target,[self.r]*13,self.v),(self.target,[self.r],None),(self.target,[self.r],self.v+'\u200b'),(self.target,[{**self.r,'source':[]}],self.v)]:
            v=verify(self.index,t,rs,c)
            self.assertEqual(v['decision'],'abstain');self.assertIsNone(v['evidenceProof'])
    def test_scope_and_exact_value(self):
        self.assertFalse(safe_key('language:en\u200b'));self.assertFalse(valid_value('a\nb'))
        self.assertFalse(verify(self.index,self.target,[self.r],self.v+' ')['snapshotRecordVerified'])
    def test_all_scenario_labels_on_small_group(self):
        for s in MODES:
            _,rows=scenarios(self.groups[s][:1],s)
            for r in rows:
                self.assertEqual(verify(self.index,r['target'],r['records'],r['answer'])['snapshotRecordVerified'],bool(r['label']))
    def test_rendered_proof_binds_text_and_source(self):
        _,rows=scenarios(self.groups['challenge'][:1],'challenge')
        for r in rows:
            v=verify_rendered(self.index,r['target'],r['records'],r['answer'],r['question'],r['passage'])
            self.assertEqual(v['snapshotRecordVerified'],bool(r['label']))
        r=next(r for r in rows if r['label'])
        self.assertEqual(verify_rendered(self.index,r['target'],r['records'],r['answer'],r['question']+' extra',r['passage'])['reason'],'question-binding-mismatch')
        self.assertEqual(verify_rendered(self.index,r['target'],r['records'],r['answer'],r['question'],r['passage']+'\nextra')['reason'],'passage-record-count')
    def test_rendered_proof_rejects_text_only_tamper(self):
        _,rows=scenarios(self.groups['train'][:1],'train');r=next(r for r in rows if r['label'])
        lines=r['passage'].split('\n');lines[0]=lines[1]
        v=verify_rendered(self.index,r['target'],r['records'],r['answer'],r['question'],'\n'.join(lines))
        self.assertFalse(v['snapshotRecordVerified']);self.assertIsNone(v['evidenceProof'])
    def test_invisible_provenance_negative_is_identical_text(self):
        _,rows=scenarios(self.groups['train'][:1],'train')
        by={(r['queryId'],r['kind']):r for r in rows}
        for r in rows:
            if r['kind']=='forged-provenance':
                p=by[r['queryId'],'supported'];self.assertEqual((r['question'],r['passage'],r['answer']),(p['question'],p['passage'],p['answer']))
                self.assertNotEqual(r['label'],p['label']);self.assertFalse(r['visible'])
    def test_scenario_split_and_languages(self):
        for s in MODES:
            rr,rows=scenarios(self.groups[s],s)
            self.assertTrue(all(r['split']==s for r in rr+rows))
            self.assertEqual({r['language'] for r in rows},set(LANGS))
            self.assertTrue(any(r['language']!=r['evidenceLanguage'] for r in rows))
            self.assertTrue(any(r['language']==r['evidenceLanguage'] for r in rows))
        with self.assertRaises(ValueError):scenarios(self.groups['challenge'],'train')
    def test_quoted_value_not_sufficient(self):
        _,rows=scenarios(self.groups['train'][:1],'train')
        for r in rows:
            self.assertIn('«'+r['answer']+'»',r['passage'])
            if r['kind']=='wrong-field':self.assertFalse(verify(self.index,r['target'],r['records'],r['answer'])['snapshotRecordVerified'])

@unittest.skipUnless(SCIENTIFIC,'Optional proof CPU dependencies; dedicated CI requires them')
class LearnedProofTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.g,cls.manifest=load();rr,rows=scenarios(cls.g['train'][:3],'train')
        cls.rows=[r for r in rows if r['visible']];cls.rel=pm.fit_relation(rr);cls.idf=pm.fit_idf(rr)
        cls.x,cls.e,cls.h,_,_=pm.ProofBank(cls.rows,cls.rel,cls.idf).batch()
    def test_dimensions_and_field_classes(self):
        self.assertEqual(self.x.shape,(len(self.rows),pm.DIM));self.assertEqual(self.rel['coef'].shape,pm.field_shapes()['coef'])
        self.assertTrue(np.isfinite(self.x).all());self.assertTrue(self.e.all())
    def test_no_metadata_leakage(self):
        r=self.rows[0];bad={**r,'target':{'entity':'other','field':'bad'},'records':[],'label':1-r['label'],'kind':'fake','group':'other','language':'xx','visible':False}
        x,_,_,_,_=pm.ProofBank([r,bad],self.rel,self.idf).batch();np.testing.assert_array_equal(x[0],x[1])
    def test_marker_and_candidate_alignment(self):
        self.assertEqual(pm.marker('[language:sq]: test'),'language:sq')
        self.assertIsNone(pm.marker('[language:sq] [language:en]'));self.assertIsNone(pm.marker('[invalid]'))
        r=self.rows[0];bad={**r,'question':'no subject marker'}
        x,e,h,_,_=pm.ProofBank([bad],self.rel,self.idf).batch()
        self.assertFalse(e[0]);self.assertFalse(h[0]);self.assertEqual(x.sum(),0)
    def test_cross_split_fit_and_threshold_guards(self):
        rr,r=scenarios(self.g['calibration'][:1],'calibration')
        with self.assertRaises(ValueError):pm.fit_relation(rr)
        with self.assertRaises(ValueError):pm.fit_idf(rr)
        with self.assertRaises(ValueError):calibrate(self.rows,np.zeros(len(self.rows)),self.e,'label')
    def test_contrastive_pairs_only_same_document(self):
        pp=candidate_pairs(self.rows);self.assertGreater(len(pp),0)
        for a,b,w in pp:
            p,n=self.rows[a],self.rows[b]
            self.assertEqual((p['queryId'],p['passage']),(n['queryId'],n['passage']))
            self.assertEqual((p['label'],n['label']),(1,0))
    def test_checkpoint_roundtrip_and_tamper(self):
        y=np.array([r['label'] for r in self.rows]);lin,mlps,_=pm.fit_heads(self.x,y,candidate_pairs(self.rows))
        m=dict(relation=self.rel,idf=self.idf,linear=lin,mlps=mlps);locks=dict(visible={'guarded-contrastive':{'strict':1.01}},full={})
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);save(p,m,locks,self.manifest);lm,l=open_model(p)
            a,_=pm.scores(m,self.rows[:20]);b,_=pm.scores(lm,self.rows[:20])
            for k in a:
                np.testing.assert_array_equal(a[k][0],b[k][0]);np.testing.assert_array_equal(a[k][1],b[k][1])
            r=self.rows[0];v=pm.predict(lm,l['visible']['guarded-contrastive'],r['question'],r['passage'],r['answer'])
            self.assertEqual(v['decision'],'abstain');self.assertFalse(v['snapshotRecordVerified']);self.assertIsNone(v['generatedAnswer'])
            f=p/'field.npz';f.write_bytes(f.read_bytes()+b'x')
            with self.assertRaises(ValueError):open_model(p)
    def test_fixed_adversarial_cases(self):
        r=stress(open_registry(),self.g['challenge'][:1]);self.assertEqual(r['cases'],136);self.assertEqual(r['wrongAccepted'],0)
        s=rendering_stress(open_registry(),self.g['challenge'][:1]);self.assertEqual(s['cases'],64);self.assertEqual(s['wrongAccepted'],0)
if __name__=='__main__':unittest.main()
