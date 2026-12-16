import copy
import hashlib
import json
import pathlib
import tempfile
import unittest
import torch

from reasoning_data import DIR, build, digest, validate, LANGS, words
from reasoning_calibration import build_calibration, choose, apply_threshold
from reasoning import Config, EvidencePointer, MAX_S, MAX_T, encode, preprocess, vocabulary, fit, evaluate, predict, load_checkpoint, decode, paired, metrics


class ReasoningTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        torch.set_num_threads(2); cls.parts,cls.audit=build(); cls.vocab=vocabulary(cls.parts['train']); cls.row=cls.parts['eval'][0]

    def test_pinned_audit_and_balance(self):
        self.assertEqual(self.audit,json.loads((DIR/'audit-report.json').read_text())); self.assertEqual({k:len(v) for k,v in self.parts.items()},{'train':972,'eval':270,'counterfactual':180})
        self.assertEqual(self.audit['splits']['eval']['crossLanguage'],180); self.assertEqual(self.audit['splits']['eval']['unseenTemplate'],135)
        self.assertEqual(self.audit,build()[1])

    def test_answer_and_entity_isolation(self):
        import re
        def codes(rows):return {m for r in rows for m in re.findall(r'\bZ\d{6}\b',r['passage'])}
        self.assertFalse(codes(self.parts['train'])&codes(self.parts['eval']))
        self.assertTrue(codes(self.parts['counterfactual'])<=codes(self.parts['eval']))
        self.assertFalse(set(self.vocab)&{c.casefold() for c in codes(self.parts['eval'])})
        self.assertTrue(all(r['style']!=2 for r in self.parts['train']))

    def test_mutated_split_and_gold_rejected(self):
        rows=copy.deepcopy(sum(self.parts.values(),[])); rows[0]['style']=2
        with self.assertRaisesRegex(ValueError,'template'):validate(rows)
        rows=copy.deepcopy(sum(self.parts.values(),[])); rows[0]['answer']='Z000000'
        with self.assertRaisesRegex(ValueError,'Answer must'):validate(rows)

    def test_pairs_swap_codes_not_questions(self):
        orig={r['group']:r for r in self.parts['eval']}
        for c in self.parts['counterfactual']:
            a=orig[c['group']];self.assertEqual(a['question'],c['question']); self.assertNotEqual(a['answer'],c['answer']); self.assertNotEqual(a['passage'],c['passage']); self.assertEqual(len(words(a['passage'])),len(words(c['passage'])))

    def test_vocab_refuses_heldout(self):
        with self.assertRaisesRegex(ValueError,'training only'):vocabulary(self.parts['eval'])

    def test_input_only_and_pointer_offsets(self):
        x,spans=encode(self.row['passage'],self.row['question'],self.vocab); self.assertEqual(set(x),{'p','pf','q','qf','edges'})
        for i,a,b,w in spans: self.assertEqual(self.row['passage'][a:b],w); self.assertEqual(decode(i,spans,self.row['passage'],.2)['answer'],w)
        answer=next(i for i,_,_,w in spans if w==self.row['answer']); self.assertEqual(preprocess([self.row],self.vocab)[0][0]['target'].item(),answer)
        wrong={**self.row,'answer':next(w for _,_,_,w in spans if w!=self.row['answer'] and sum(x[3]==w for x in spans)==1)}
        y=preprocess([wrong],self.vocab)[0][0]
        for k in x: self.assertTrue(torch.equal(y[k],x[k]))
        self.assertNotEqual(y['target'].item(),answer)

    def test_input_bounds_reject_without_truncation(self):
        for passage,question in [('a. '*13,'q'),('a '*25+'.','q'),('a.','q '*41),('a.\x00','q'),('a.','')]:
            with self.assertRaises(ValueError):encode(passage,question,self.vocab)
        with self.assertRaises(ValueError):decode(MAX_S*MAX_T+1,[],self.row['passage'],1.)

    def test_graph_is_lexical_and_no_self_loops(self):
        x,_=encode('Aname uses Bname. Bname carries Ccode. Other entry.', 'Which code for Aname?',self.vocab)
        self.assertTrue(torch.equal(x['edges'],x['edges'].transpose(0,1))); self.assertTrue((x['edges'].diagonal(dim1=0,dim2=1)==0).all()); self.assertGreater(x['edges'][0,1,1],0); self.assertEqual(x['edges'][0,2,1],0)

    def test_graph_ablation_and_mask(self):
        x,_=encode(self.row['passage'],self.row['question'],self.vocab); x={k:v.unsqueeze(0) for k,v in x.items()}; changed={**x,'edges':torch.zeros_like(x['edges'])}
        torch.manual_seed(42); m=EvidencePointer(Config(len(self.vocab),graph=False)); self.assertTrue(torch.equal(m(**x),m(**changed)))
        torch.manual_seed(42); g=EvidencePointer(Config(len(self.vocab),graph=True)); self.assertFalse(torch.equal(g(**x),g(**changed)))
        logits=g(**x); self.assertTrue(torch.isfinite(logits).all()); self.assertTrue((logits[:,1:][x['p'].reshape(1,-1)==0]==-1e4).all()); self.assertEqual(logits.shape,(1,1+MAX_S*MAX_T))

    def test_actual_deterministic_learning(self):
        rows=self.parts['train'][:32]; items=preprocess(rows,self.vocab); a,ta=fit(items,self.vocab,True,2,7,2); b,tb=fit(items,self.vocab,True,2,7,2)
        self.assertEqual(ta['losses'],tb['losses']); self.assertEqual(ta['steps'],2); self.assertTrue(all(torch.equal(v,b.state_dict()[k]) for k,v in a.state_dict().items()))
        self.assertEqual(evaluate(a,rows,items)['records'],32); r=predict(a,rows[0]['passage'],rows[0]['question'],self.vocab)
        if r['answer'] is not None:self.assertEqual(rows[0]['passage'][r['start']:r['end']],r['answer'])

    def test_checkpoint_roundtrip_and_tamper(self):
        model=EvidencePointer(Config(len(self.vocab))); state=dict(schema=1,experimental=True,productionReady=False,config={'vocab':len(self.vocab),'width':48,'graph':True},vocab=self.vocab,vocabSha256=digest(self.vocab),audit=self.audit,model=model.state_dict())
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'m.pt';torch.save(state,p);sha=hashlib.sha256(p.read_bytes()).hexdigest(); loaded,v=load_checkpoint(p,sha); self.assertEqual(v,self.vocab); self.assertTrue(all(torch.equal(w,loaded.state_dict()[k]) for k,w in model.state_dict().items()))
            with self.assertRaisesRegex(ValueError,'checksum'):load_checkpoint(p,'0'*64)
            state['productionReady']=True;torch.save(state,p)
            with self.assertRaisesRegex(ValueError,'provenance'):load_checkpoint(p,hashlib.sha256(p.read_bytes()).hexdigest())
            state['productionReady']=False;state['model']['embedding.weight'][0,0]=float('nan');torch.save(state,p)
            with self.assertRaisesRegex(ValueError,'tensors'):load_checkpoint(p,hashlib.sha256(p.read_bytes()).hexdigest())

    def test_independent_calibration_audit(self):
        parts,audit=build_calibration(); self.assertEqual(audit,json.loads((DIR/'calibration-audit.json').read_text())); self.assertEqual({k:len(v) for k,v in parts.items()},{'calibration':162,'challenge':162}); self.assertEqual(audit['baseAuditSha256'],digest(self.audit))

    def test_threshold_selection_isolated_and_nonmutating(self):
        a={'id':'v4-calibration-a','reference':'X','answer':'X','exact':True,'confidence':.99,'start':0,'end':1}
        b={'id':'v4-calibration-b','reference':None,'answer':'Y','exact':False,'confidence':.4,'start':0,'end':1}
        rows=[a,b]; t,grid=choose(rows); self.assertEqual(t,.5); self.assertEqual(metrics(apply_threshold(rows,t))['exact'],2); self.assertEqual(b['answer'],'Y'); self.assertEqual(len(grid),12)
        with self.assertRaisesRegex(ValueError,'Only independent'):choose([{**a,'id':'v4-eval-a'},b])
        with self.assertRaisesRegex(ValueError,'Unapproved'):apply_threshold(rows,.123)

    def test_null_and_pair_metrics(self):
        a={'group':'a','reference':'X','answer':'X','exact':True}; b={'group':'a','reference':'Y','answer':'Y','exact':True}; c={'group':'b','reference':None,'answer':'X','exact':False}; d={'group':'c','reference':'Y','answer':None,'exact':False}
        self.assertEqual(paired({'samples':[a]},{'samples':[b]})['bothExact'],1); self.assertEqual(metrics([a,c,d])['falseAnswers'],1); self.assertEqual(metrics([a,c,d])['falseAbstentions'],1); self.assertIsNone(decode(0,[],'x',.5)['answer'])


if __name__=='__main__':unittest.main()
