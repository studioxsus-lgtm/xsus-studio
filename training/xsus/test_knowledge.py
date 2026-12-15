import copy
import json
import pathlib
import tempfile
import unittest
import torch
from knowledge_data import DIR, build, parse, qa_prompt
from scale import ByteBPE, Decoder, load_dataset
from scale_knowledge import WideConfig, append_recall, candidate_row, fit, generate, probe_metrics, prompt, preflight_context, recall_training_rows, tune_recall, set_seed, token_stats
from weighted_bpe import WeightedBPE


class KnowledgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        set_seed(13,2); cls.data,cls.cards,cls.audit=build(); cls.narrow=WeightedBPE.train(cls.data['training'],355); cls.tiny=WeightedBPE([]); cls.cfg=WideConfig(vocab=259,width=16,heads=2,layers=1,ff=32,context=288)

    def test_pinned_partitions_and_language_balance(self):
        self.assertEqual(self.audit,json.loads((DIR/'audit-report.json').read_text())); self.assertEqual(self.audit['training']['records'],306); self.assertEqual(self.audit['evaluation']['records'],63); self.assertEqual(self.audit['training']['languages'],{'en':102,'fr':102,'sq':102}); self.assertEqual(self.audit['knowledgeProbes'],{'train':108,'eval':36})
        self.assertEqual(self.audit['fictionalProbes'],{'train':27,'eval':15}); self.assertEqual(self.audit['topics'],{'train':36,'eval':12}); self.assertFalse(self.audit['productionReady'])

    def test_probes_not_in_training_and_heldout_groups(self):
        text='\n'.join(r['text'].casefold() for r in self.data['training']); ids={r['id'] for r in self.data['training']}; groups={r.get('group') for r in self.data['training']}-{None}
        self.assertTrue(all(c['probe'].casefold() not in text for c in self.cards)); self.assertTrue(all(c['id'] not in ids for c in self.cards if c['split']=='eval')); self.assertFalse(groups & ({r.get('group') for r in self.data['evaluation']}-{None})); self.assertTrue(all(qa_prompt(c['question'])+c['answer'] in next(r['text'] for r in self.data['training'] if r['id']==c['id']) for c in self.cards if c['split']=='train'))

    def test_source_hash(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'tampered.tsv'; p.write_bytes((DIR/'cards.tsv').read_bytes()+b'\n')
            with self.assertRaisesRegex(ValueError,'checksum mismatch'): build(cards_path=p)

    def test_topic_and_probe_validation(self):
        raw=(DIR/'cards.tsv').read_text(); lines=raw.splitlines(); cells=lines[1].split('\t'); cells[0]='eval'; altered=lines[:]; altered[1]='\t'.join(cells)
        with self.assertRaisesRegex(ValueError,'topic crosses split'): parse('\n'.join(altered).encode())
        cells=lines[1].split('\t'); cells[7]=cells[5]; altered[1]='\t'.join(cells)
        with self.assertRaisesRegex(ValueError,'Identical question'): parse('\n'.join(altered).encode())
        cells=lines[1].split('\t'); cells[8]=cells[6]; altered[1]='\t'.join(cells)
        with self.assertRaisesRegex(ValueError,'Identical question'): parse('\n'.join(altered).encode())

    def test_weighted_bpe_matches_legacy_and_unicode(self):
        rs=load_dataset(DIR.parents[0]/'xsus-progressive-corpus.json')['training']; a=ByteBPE.train(rs,355); b=WeightedBPE.train(rs,355); self.assertEqual(a.merges,b.merges)
        for s in ('Një çështje','français, élève','hello!  \n\t','日本語','👩‍🔬','e\u0301','shkolla shkolla'):
            self.assertEqual(a.encode(s),b.encode(s)); self.assertEqual(b.decode(b.encode(s)),s)
        self.assertEqual(WeightedBPE(b.merges).encode('école'),b.encode('école'))

    def test_training_counts_weights_and_limits(self):
        rs=[dict(text='aa '*10+'zz '*2),dict(text='aa aa')]; tok=WeightedBPE.train(rs,260); self.assertEqual(tok.vocab[-1],b'aa'); self.assertEqual(tok.decode(tok.encode('aa zz')),'aa zz')
        with self.assertRaises(ValueError): WeightedBPE([[999,3]])
        with self.assertRaises(ValueError): WeightedBPE.train(rs,4097)
        with self.assertRaises(ValueError): WeightedBPE.train([],1024)
        with self.assertRaises(ValueError): tok.decode([1])

    def test_wide_training_only_fit_and_compression(self):
        # A compact but diverse synthetic fixture suffices to exceed the old 512 limit.
        rs=[dict(text=' '.join(('abcd'+str(i)+'efgh')*3 for i in range(500)))]; tok=WeightedBPE.train(rs,600); self.assertEqual(len(tok.vocab),600); self.assertEqual(tok.decode(tok.encode(rs[0]['text'])),rs[0]['text'])
        stats=token_stats(self.narrow,self.data['training']); self.assertEqual(stats['vocab'],355); self.assertEqual(stats['tokens'],sum(r['tokens'] for r in stats['languages'].values()))

    def test_context_and_no_truncation(self):
        preflight_context(self.data,self.cards,self.narrow,288)
        with self.assertRaisesRegex(ValueError,'exceeds context'): preflight_context(self.data,self.cards,self.narrow,64)
        model=Decoder(WideConfig(vocab=355,width=16,heads=2,layers=1,ff=32));
        for card in self.cards:
            for ground in (False,True) if card['split']=='eval' else (False,):
                x,y,_=candidate_row(model,self.narrow,card,card['answer'],ground); self.assertEqual(len(x),len(y)); self.assertEqual(y[-1],1); self.assertLessEqual(len(x),288); self.assertLessEqual(1+len(self.narrow.encode(prompt(card,ground)))+32,288)
        card=self.cards[0]; small=Decoder(WideConfig(vocab=355,context=8,width=16,heads=2,layers=1,ff=32))
        with self.assertRaisesRegex(ValueError,'exceeds context'): candidate_row(small,self.narrow,card,card['answer'],False)

    def test_capacity_limits_and_causal_prefix(self):
        with self.assertRaises(ValueError): WideConfig(vocab=4097)
        with self.assertRaises(ValueError): WideConfig(width=65,heads=4)
        model=Decoder(self.cfg).eval(); l=torch.tensor([0]); a=torch.tensor([[0,40,41]]); b=torch.tensor([[0,40,41,42]])
        with torch.no_grad(): torch.testing.assert_close(model(a,l),model(b,l)[:,:3],atol=1e-6,rtol=1e-5)
        self.assertIs(model.head.weight,model.token.weight)

    def test_real_fit_and_control_determinism(self):
        rs=[dict(text='abc abc.',language=lang) for lang in ('sq','en','fr')]; model,a=fit(rs,self.tiny,self.cfg,1,7,2,.001,2); _,b=fit(rs,self.tiny,self.cfg,1,7,2,.001,2); self.assertEqual(a['trainingLoss'],b['trainingLoss']); self.assertEqual(a['steps'],2); self.assertEqual(a['trainingTokens'],sum(len(self.tiny.encode(r['text']))+1 for r in rs)); self.assertTrue(all(torch.isfinite(v).all() for v in model.parameters()))

    def test_probe_counts_ties_and_exact(self):
        rows=[dict(exact=True,normalizedExact=True,preferred=True,tie=False,correctNll=2.,invalidUtf8=False,finishReason='stop',tokenTrigramRepeat=0.),dict(exact=False,normalizedExact=False,preferred=False,tie=True,correctNll=3.,invalidUtf8=True,finishReason='length',tokenTrigramRepeat=.5)]; r=probe_metrics(rows); self.assertEqual((r['exact'],r['candidatePreferred'],r['candidateTies'],r['invalidUtf8']),(1,1,1,1)); self.assertEqual(r['meanCorrectNll'],2.5)

    def test_answer_tune_masks_and_excludes_heldout(self):
        c=dict(split='train',language='en',text='The fictional box contains tea.',question='What is in the box?',answer='tea',probe='Name its contents.',distractor='water')
        rows=recall_training_rows([c],self.tiny,288); self.assertEqual(len(rows),2)
        for x,y,l in rows:
            self.assertEqual(len(x),len(y)); self.assertEqual([v for v in y if v!=-100],self.tiny.encode('tea')+[1]); self.assertEqual(l,1)
        with self.assertRaisesRegex(ValueError,'Held-out card'): recall_training_rows([{**c,'split':'eval'}],self.tiny,288)
        initial=Decoder(self.cfg); w={k:v.clone() for k,v in initial.state_dict().items()}; tr=[dict(text='Example training passage for replay.',language='en')]; model,trace=tune_recall(initial,self.tiny,[c],tr,7,2,epochs=1,batch=2); self.assertEqual(trace['steps'],1); self.assertGreater(trace['replayTokens'],0); self.assertEqual(trace['trainingQACases'],2); self.assertTrue(all(torch.equal(v,initial.state_dict()[k]) for k,v in w.items())); self.assertTrue(any(not torch.equal(v,model.state_dict()[k]) for k,v in w.items()))

    def test_recall_continuation_rejects_bad_checkpoint(self):
        with tempfile.TemporaryDirectory() as d:
            path=pathlib.Path(d); (path/'scaled1024.pt').write_bytes(b'wrong checkpoint'); report=dict(dataAudit=self.audit,runs={'small355':{},'small1024':{},'scaled1024':{'checkpointSha256':'0'*64}})
            with self.assertRaisesRegex(ValueError,'checksum mismatch'): append_recall(path,report,self.data,self.cards,self.audit)
            self.assertFalse((path/'scaled1024AnswerTune.pt').exists())


if __name__=='__main__': unittest.main()
