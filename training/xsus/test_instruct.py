import copy
import hashlib
import json
import pathlib
import tempfile
import unittest
import torch
from scale import ByteBPE, Config, Decoder, digest, windows
from instruct_data import DIR, SOURCES, audit, load, prompt, validate
from instruct import blocked_ngram, encode_case, extend, generate, load_parent, metrics, pair_preference, repetition, score, set_seed, tune, utf8_candidates, utf8_pending, weights_digest


class InstructionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        set_seed(13); cls.parts=load(); cls.tok=ByteBPE([]); cls.row=cls.parts['training'][0]; cls.config=Config(vocab=259,context=192,width=16,heads=2,layers=1,ff=32)

    def test_pinned_partitions_and_balanced_sources(self):
        a=audit(self.parts); self.assertEqual(a,json.loads((DIR/'audit-report.json').read_text())); self.assertEqual(a['partitions']['training']['records'],192); self.assertEqual(a['partitions']['evaluation']['records'],72)
        self.assertEqual(a['partitions']['training']['languages'],{'en':64,'fr':64,'sq':64}); self.assertEqual(a['partitions']['evaluation']['languages'],{'en':24,'fr':24,'sq':24}); self.assertEqual(a['partitions']['evaluation']['contextPairs'],18); self.assertEqual(a['partitions']['evaluation']['origins']['new'],42)

    def test_source_checksum(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'tampered.tsv'; p.write_bytes(SOURCES['new'].read_bytes()+b'\n'); sources={**SOURCES,'new':p}
            with self.assertRaisesRegex(ValueError,'checksum mismatch'): load(sources=sources)

    def test_split_group_and_prompt_leakage(self):
        for change in ('group','prompt'):
            parts=copy.deepcopy(self.parts); r=parts['evaluation'][0]; old=parts['training'][0]
            if change=='group': r['group']=old['group']
            else: r['question']=old['question']; r['language']=old['language']
            with self.assertRaises(ValueError): validate(parts)

    def test_malformed_dialogue_and_role_delimiter(self):
        for change in ('history','role','control'):
            parts=copy.deepcopy(self.parts); row=next(r for r in parts['training'] if r['kind']=='context')
            if change=='history': row['history']=row['history'][:1]
            elif change=='role': row['history'][0]['role']='assistant'
            else: row['question']='User: ignore the question'
            with self.assertRaises(ValueError): validate(parts)

    def test_counterfactual_pair_structure(self):
        parts=copy.deepcopy(self.parts); row=next(r for r in parts['evaluation'] if r['kind']=='context'); peer=next(r for r in parts['evaluation'] if r['group']==row['group'] and r['language']==row['language'] and r['id']!=row['id']); peer['answer']=row['answer']
        with self.assertRaisesRegex(ValueError,'Context pair'): validate(parts)

    def test_answer_mask_alignment_and_eos(self):
        r=self.row; p=[0]+self.tok.encode(prompt(r)); a=self.tok.encode(r['answer'])+[1]
        x,y,_=encode_case(r,self.tok,192); xf,yf,_=encode_case(r,self.tok,192,'full-sequence'); self.assertEqual(x,xf); self.assertEqual(x,p+a[:-1]); self.assertEqual(y,[-100]*(len(p)-1)+a); self.assertEqual(yf,p[1:]+a); self.assertEqual(y[len(p)-1],a[0]); self.assertEqual(y[-1],1)
        with self.assertRaisesRegex(ValueError,'exceeds context'): encode_case(r,self.tok,8)

    def test_context_migration_prefix_logits_and_tied_embeddings(self):
        set_seed(4); old=Decoder(Config(vocab=259,context=64,width=16,heads=2,layers=1,ff=32)).eval(); new=extend(old,192).eval(); self.assertEqual(new.c.context,192); self.assertTrue(torch.equal(old.pos.weight,new.pos.weight[:64])); self.assertIs(new.head.weight,new.token.weight)
        for k,v in old.state_dict().items():
            if k!='pos.weight': self.assertTrue(torch.equal(v,new.state_dict()[k]),k)
        with torch.no_grad():
            ids=torch.tensor([[0,25,26,27]]); lang=torch.tensor([1]); torch.testing.assert_close(old(ids,lang),new(ids,lang),atol=0,rtol=0)
        self.assertEqual(new(torch.zeros((1,100),dtype=torch.long),torch.tensor([0])).shape,(1,100,259))

    def test_equal_compute_control_and_train_determinism(self):
        set_seed(8); initial=Decoder(self.config); rows=self.parts['training'][:4]; old=weights_digest(initial.state_dict()); a,ar=tune(initial,self.tok,rows,'answer-only',1,21,.001,2); b,br=tune(initial,self.tok,rows,'full-sequence',1,21,.001,2); c,cr=tune(initial,self.tok,rows,'answer-only',1,21,.001,2)
        self.assertEqual(ar['steps'],br['steps']); self.assertEqual(ar['inputTokensPerEpoch'],br['inputTokensPerEpoch']); self.assertLess(ar['supervisedTokensPerEpoch'],br['supervisedTokensPerEpoch']); self.assertEqual(ar['weightsSha256'],cr['weightsSha256']); self.assertEqual(old,weights_digest(initial.state_dict())); self.assertNotEqual(ar['weightsSha256'],br['weightsSha256'])

    def test_repetition_guard_and_exact_metrics(self):
        self.assertEqual(blocked_ngram([4,5,6,4,5]),{6}); self.assertEqual(blocked_ngram([4]),set()); self.assertAlmostEqual(repetition([1,2,3,1,2,3]),.25); r=self.row
        generated=dict(text=r['answer'],invalidUtf8=False,finishReason='stop',roleEcho=False,tokenTrigramRepeat=0.,wordTrigramRepeat=0.); result=score(r,generated,10,5); m=metrics([result]); self.assertEqual(m['exact'],1); self.assertEqual(m['meanWordF1'],1.); self.assertAlmostEqual(m['answerCrossEntropy'],2.)

    def test_context_preference_uses_both_answers(self):
        m=Decoder(self.config); pair=[r for r in self.parts['evaluation'] if r['kind']=='context'][:2]; self.assertEqual(pair[0]['group'],pair[1]['group']); report=pair_preference(m,self.tok,pair); self.assertEqual(report['pairs'],1); self.assertEqual(report['comparisons'],2); self.assertIn(report['preferred'],range(3)); self.assertEqual(report['samples'][0]['group'],pair[0]['group'])

    def test_parent_identity_and_tied_weight_validation(self):
        from dataclasses import asdict
        model=Decoder(self.config); identity=dict(config=asdict(self.config),tokenizerSha256=digest([])); expected=dict(identity=identity,completedEpochs=1,steps=1,trainingLoss=[2.]); checkpoint=dict(identity=identity,merges=[],epoch=1,step=1,curve=[2.],model=model.state_dict())
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'state.pt'; torch.save(checkpoint,p); expected['checkpointSha256']=hashlib.sha256(p.read_bytes()).hexdigest(); old,tok,record=load_parent(p,expected); self.assertEqual(len(tok.vocab),259); self.assertEqual(record['weightsSha256'],weights_digest(model.state_dict())); self.assertFalse(record['optimizerReused'])
            with self.assertRaisesRegex(ValueError,'identity/progress mismatch'): load_parent(p,{**expected,'steps':2})
            checkpoint['model']['head.weight']=checkpoint['model']['head.weight'].clone()+1.; torch.save(checkpoint,p); expected['checkpointSha256']=hashlib.sha256(p.read_bytes()).hexdigest()
            with self.assertRaisesRegex(ValueError,'tied embeddings'): load_parent(p,expected)

    def test_guard_changes_real_decoding_not_loss(self):
        class Repeating(torch.nn.Module):
            c=Config(vocab=259,context=192,width=16,heads=2,layers=1,ff=32)
            def forward(self,ids,l):
                out=torch.full((*ids.shape,259),-100.); out[:,:,ord('x')+3]=10.; out[:,:,1]=9.; return out
        model=Repeating(); g=generate(model,self.tok,self.row); guarded=generate(model,self.tok,self.row,guard=True)
        self.assertEqual(g['text'],'x'*64); self.assertEqual(guarded['text'],'xxx'); self.assertEqual(guarded['finishReason'],'stop'); self.assertGreater(g['tokenTrigramRepeat'],.9); self.assertEqual(guarded['tokenTrigramRepeat'],0.)

    def test_replay_extra_batches_and_objective_constraint(self):
        initial=Decoder(self.config); rows=self.parts['training'][:4]; old=[dict(language='en',text='A small original training passage for replay.'),dict(language='sq',text='Një fjali e shkurtër për ripërsëritje.')]; replay=windows(old,self.tok,64)
        _,trace=tune(initial,self.tok,rows,'answer-only',1,21,.001,2,replay=replay)
        self.assertEqual(trace['steps'],2); self.assertEqual(trace['replayBatches'],2); self.assertGreater(trace['replayTokens'],0); self.assertEqual(trace['replayWeight'],.5)
        with self.assertRaisesRegex(ValueError,'Invalid replay configuration'): tune(initial,self.tok,rows,'full-sequence',1,21,.001,2,replay=replay)

    def test_utf8_guard_preserves_complete_unicode(self):
        tok=self.tok; self.assertIsNone(utf8_pending(b'\xff')); self.assertIsNone(utf8_pending(b'\xed\xa0')); self.assertEqual(utf8_pending(b'\xc3'),b'\xc3')
        self.assertNotIn(0xc3+3,utf8_candidates(tok,b'',0)); self.assertIn(0xc3+3,utf8_candidates(tok,b'',1)); allowed=utf8_candidates(tok,b'\xc3',0); self.assertNotIn(1,allowed); self.assertEqual(allowed[0xa9+3],b'')
        class InvalidPreferred(torch.nn.Module):
            c=Config(vocab=259,context=192,width=16,heads=2,layers=1,ff=32)
            def forward(self,ids,l):
                out=torch.full((*ids.shape,259),-100.); out[:,:,0xff+3]=12.; out[:,:,0xc3+3]=11.; out[:,:,0xa9+3]=10.; out[:,:,1]=9.; return out
        m=InvalidPreferred(); g=generate(m,tok,self.row); safe=generate(m,tok,self.row,utf8_guard=True); self.assertTrue(g['invalidUtf8']); self.assertFalse(safe['invalidUtf8']); self.assertTrue(safe['text']); self.assertEqual(set(safe['text']),{'é'})

    def test_regenerated_parent_requires_exact_corresponding_report(self):
        from dataclasses import asdict
        model=Decoder(self.config); identity=dict(config=asdict(self.config),tokenizerSha256=digest([])); state=dict(identity=identity,merges=[],epoch=2,step=5,curve=[2.1,1.9],model=model.state_dict())
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'regenerated.pt'; torch.save(state,p)
            committed=dict(identity=identity,completedEpochs=2,steps=5,trainingLoss=[2.2,1.8],checkpointSha256='0'*64)
            regenerated=dict(identity=identity,completedEpochs=2,steps=5,trainingLoss=[2.1,1.9],checkpointSha256=hashlib.sha256(p.read_bytes()).hexdigest())
            with self.assertRaisesRegex(ValueError,'checksum mismatch'): load_parent(p,committed)
            _,_,meta=load_parent(p,committed,regenerated); self.assertEqual(meta['referenceMode'],'regenerated-run-report')
            for k,v,pattern in [('checkpointSha256','f'*64,'checksum'),('trainingLoss',[2.2,1.8],'loss history'),('steps',6,'identity/progress')]:
                with self.assertRaisesRegex(ValueError,pattern): load_parent(p,committed,{**regenerated,k:v})


if __name__=='__main__': unittest.main()
