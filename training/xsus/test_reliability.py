import copy
import hashlib
import json
import pathlib
import tempfile
import unittest
import torch

from reasoning import Config,EvidencePointer,preprocess,vocabulary
from reasoning_data import build as prior_build, digest
from reasoning_calibration import build_calibration,codes
from reliability_data import DIR,build,resolve,names_in
from reliability import THRESHOLDS,SEEDS,batch_items,verifier_loss,support,fit,assess,gate,choose,claims_metrics,majority,paired,save_checkpoint,load_checkpoint,predict_pair


class ReliabilityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        torch.set_num_threads(2);cls.parts,cls.audit=build();cls.vocab=vocabulary(cls.parts['train']);cls.row=cls.parts['challenge'][0]

    def test_pinned_partitions_and_counts(self):
        self.assertEqual(self.audit,json.loads((DIR/'audit-report.json').read_text())); self.assertEqual({k:len(v) for k,v in self.parts.items()},{'train':1620,'calibration':216,'challenge':360,'counterfactual':180,'legacyEval':270});self.assertEqual(self.audit['splits']['challenge']['unanswerable'],180);self.assertEqual(self.audit['splits']['challenge']['unseenStyle'],180)
        self.assertEqual(self.audit,build()[1])

    def test_legacy_and_world_isolation(self):
        base,_=prior_build();previous,_=build_calibration();self.assertEqual(self.parts['train'][:972],base['train']);self.assertEqual(self.parts['legacyEval'],base['eval']);self.assertFalse(any(r['style']==4 for k in ('train','calibration') for r in self.parts[k]));
        old=sum(base.values(),[])+sum(previous.values(),[]);oldcodes=set().union(*(codes(r) for r in old));oldnames=set().union(*(names_in(r) for r in old));new=self.parts['train'][972:]+self.parts['calibration']+self.parts['challenge'];self.assertFalse(oldcodes&set().union(*(codes(r) for r in new)));self.assertFalse(oldnames&set().union(*(names_in(r) for r in new)))

    def test_conflict_and_bridge_oracle(self):
        self.assertEqual(resolve([('assign','a','s'),('label','s','c')],'label','a'),'c');self.assertIsNone(resolve([('assign','a','s'),('label','s','c'),('label','s','d')],'label','a'));self.assertIsNone(resolve([('assign','a','s'),('label','other','c')],'label','a'));self.assertIsNone(resolve([('key','a','c'),('key','a','d')],'key','a'));self.assertEqual(resolve([('key','a','c'),('box','a','d')],'key','a'),'c');self.assertEqual(sum(r['task']=='conflict' and r['answer'] is None for r in self.parts['challenge']),90)

    def test_counterfactual_pair(self):
        orig={r['group']:r for r in self.parts['challenge']}
        for r in self.parts['counterfactual']:
            a=orig[r['group']];self.assertEqual(a['question'],r['question']);self.assertNotEqual(a['answer'],r['answer']);self.assertEqual(codes(a),codes(r))

    def test_batch_padding_and_labels(self):
        rows=[self.parts['train'][0],self.parts['train'][-1]];items=preprocess(rows,self.vocab);b=next(batch_items(items,[0,1]));self.assertEqual(b['p'].shape[1],7);self.assertEqual(b['target'][0],items[0][0]['target']);self.assertEqual(b['target'][1],items[1][0]['target']);self.assertEqual(b['p'][0,6].sum(),0)

    def test_verifier_loss_support_gradient(self):
        p=torch.tensor([[[1,1,0]],[[1,1,0]]]);pf=torch.zeros(2,1,3,8);pf[:,:,0,2]=1;logits=torch.zeros(2,4,requires_grad=True);target=torch.tensor([1,0]);loss=verifier_loss(logits,p,pf,target);loss.backward();self.assertTrue(torch.isfinite(loss));self.assertLess(logits.grad[0,1],0);self.assertGreater(logits.grad[1,1],0);self.assertGreater(logits.grad[0,0],0);self.assertLess(logits.grad[1,0],0);self.assertTrue(torch.equal(logits.grad[:,3],torch.zeros(2)));self.assertEqual(float(support(torch.zeros(1,4))[0,0]),.25)

    def test_gate_calibration_selection_and_no_replacement(self):
        a={'id':'v5-calibration-a','reference':'c','answer':'c','exact':True,'supportScore':.9,'start':0,'end':1};b={'id':'v5-calibration-b','reference':None,'answer':'d','exact':False,'supportScore':.1,'start':0,'end':1};t,grid=choose([a,b]);self.assertEqual(t,.2);self.assertEqual(gate([a,b],t)[1]['answer'],None);self.assertEqual(b['answer'],'d');self.assertEqual(len(grid),len(THRESHOLDS));self.assertEqual(gate([a],t)[0]['answer'],'c');
        with self.assertRaisesRegex(ValueError,'Only independent'):choose([{**a,'id':'v5-challenge-a'},b])
        with self.assertRaises(ValueError):gate([a],.1234)

    def test_candidate_claims_and_majority(self):
        a={'id':'a','group':'a','reference':'c','answer':'c','exact':True,'start':0,'end':1,'claims':[{'supported':True,'score':.8},{'supported':False,'score':.1}]};b={**a,'answer':'d','exact':False};c={**a,'answer':None,'exact':False};self.assertEqual(claims_metrics([a],.5)['truePositive'],1);self.assertEqual(claims_metrics([a],.5)['falsePositive'],0);self.assertEqual(majority([[a],[a],[b]])[0]['answer'],'c');self.assertIsNone(majority([[a],[b],[c]])[0]['answer']);self.assertEqual(paired([a],[a])['bothExact'],1)

    def test_train_roles_deterministic(self):
        rows=self.parts['train'][:48];items=preprocess(rows,self.vocab);r,rt=fit(items,self.vocab,'reader',5,1,2);v,vt=fit(items,self.vocab,'verifier',1005,1,2);w,wt=fit(items,self.vocab,'verifier',1005,1,2);self.assertEqual(vt['losses'],wt['losses']);self.assertTrue(all(torch.equal(t,w.state_dict()[k]) for k,t in v.state_dict().items()));self.assertFalse(torch.equal(r.embedding.weight,v.embedding.weight));self.assertEqual(rt['steps'],1);out=assess(r,v,rows,items);self.assertEqual(len(out),48);self.assertTrue(all(c['score']>=0 and c['score']<=1 for x in out for c in x['claims']))

    def test_checkpoint_roundtrip_role_checksum_and_inference(self):
        r=EvidencePointer(Config(len(self.vocab)));v=EvidencePointer(Config(len(self.vocab)));trace={'role':'reader'}
        with tempfile.TemporaryDirectory() as d:
            rp=pathlib.Path(d)/'r.pt';vp=pathlib.Path(d)/'v.pt';rs=save_checkpoint(rp,r,self.vocab,trace,self.audit);vs=save_checkpoint(vp,v,self.vocab,{'role':'verifier'},self.audit);rr,rv=load_checkpoint(rp,rs,'reader');vv,vvocab=load_checkpoint(vp,vs,'verifier');self.assertEqual(rv,vvocab);self.assertTrue(all(torch.equal(t,rr.state_dict()[k]) for k,t in r.state_dict().items()));
            with self.assertRaisesRegex(ValueError,'provenance'):load_checkpoint(rp,rs,'verifier')
            with self.assertRaisesRegex(ValueError,'checksum'):load_checkpoint(rp,'0'*64,'reader')
            result=predict_pair(rr,vv,rv,self.row['passage'],self.row['question'],1.);self.assertIsNone(result['answer']);self.assertIsNone(result['start']);self.assertFalse(result['productionReady'])

if __name__=='__main__':unittest.main()
