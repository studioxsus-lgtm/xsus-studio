import copy
import hashlib
import json
import pathlib
import tempfile
import unittest
import torch

from reasoning import Config,EvidencePointer,encode
from reasoning_data import digest
from reasoning_calibration import codes
from reliability_data import build as prior_build
from recovery_data import DIR,build,entities
from recovery import FEATURE_DIM,Ranker,RANKER_SEEDS,MAX_CAL_WRONG,features_for_batch,extract,majority_vote,batches,fit,rank_scores,proposals,apply_policy,choose,recovery_metrics,paired,save_ranker,load_ranker


def sample(id,baseline=None,proposal='X',gold='X',p=.99,s=.6):
    def c(w):return dict(word=w,start=None if w is None else 0,end=None if w is None else 1)
    return dict(id=id,group=id,baseline=c(baseline),proposal=c(proposal),reference=gold,proposalScore=p,supportScore=s)


class RecoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        torch.set_num_threads(2);cls.parts,cls.audit=build();cls.vocab=['<pad>','<unk>'];torch.manual_seed(7);cls.parents=[(EvidencePointer(Config(2)).eval(),EvidencePointer(Config(2)).eval(),.05) for _ in range(3)]

    def test_pinned_partitions_and_style(self):
        self.assertEqual(self.audit,json.loads((DIR/'audit-report.json').read_text()));self.assertEqual({k:len(v) for k,v in self.parts.items()},{'train':648,'calibration':288,'challenge':432,'counterfactual':216});self.assertEqual(self.audit['splits']['challenge']['unseenStyle'],216);self.assertEqual(self.audit['splits']['challenge']['unanswerable'],216);self.assertFalse(any(r['style']==5 for k in ('train','calibration') for r in self.parts[k]));self.assertEqual(self.audit,build()[1])

    def test_previous_world_isolation(self):
        p,_=prior_build();prior=sum(p.values(),[]);oldcodes=set().union(*(codes(r) for r in prior));oldnames=set().union(*(entities(r) for r in prior));new=self.parts['train']+self.parts['calibration']+self.parts['challenge'];self.assertFalse(oldcodes&set().union(*(codes(r) for r in new)));self.assertFalse(oldnames&set().union(*(entities(r) for r in new)))

    def test_counterfactual(self):
        orig={r['group']:r for r in self.parts['challenge']}
        for c in self.parts['counterfactual']:
            r=orig[c['group']];self.assertEqual(c['question'],r['question']);self.assertNotEqual(c['answer'],r['answer']);self.assertEqual(codes(c),codes(r))

    def test_all_real_locations_and_gold_not_in_features(self):
        row=self.parts['train'][0];a=extract(self.parents,self.vocab,[row])[0];b=extract(self.parents,self.vocab,[{**row,'answer':None}])[0];self.assertTrue(torch.equal(a['features'],b['features']));self.assertNotEqual(a['target'],b['target']);self.assertEqual(a['features'].shape[-1],FEATURE_DIM);self.assertEqual(a['candidates'][0]['word'],None);self.assertEqual(len(a['candidates']),len(encode(row['passage'],row['question'],self.vocab)[1])+1)
        for c in a['candidates'][1:]:self.assertEqual(row['passage'][c['start']:c['end']],c['word'])

    def test_parent_permutation_feature_invariance(self):
        row=self.parts['train'][0];a=extract(self.parents,self.vocab,[row])[0];b=extract(list(reversed(self.parents)),self.vocab,[row])[0];self.assertTrue(torch.allclose(a['features'],b['features'],atol=1e-6));self.assertTrue(torch.allclose(a['heuristic'],b['heuristic'],atol=1e-6));self.assertEqual(a['candidates'][a['baseline']]['word'],b['candidates'][b['baseline']]['word'])

    def test_majority_uses_text_not_location(self):
        c=[{'word':None},{'word':'x'},{'word':'x'},{'word':'y'}];self.assertEqual(majority_vote([1,2,3],c),1);self.assertEqual(majority_vote([0,1,3],c),0)

    def test_ranker_padding_and_training(self):
        it=extract(self.parents,self.vocab,self.parts['train'][:32]);m,t=fit(it,19,2);n,u=fit(it,19,2);self.assertEqual(t['losses'],u['losses']);self.assertEqual(t['steps'],2);self.assertTrue(all(torch.equal(v,n.state_dict()[k]) for k,v in m.state_dict().items()));x,mask,_=next(batches(it,range(len(it))));z=m(x,mask);self.assertTrue((z[~mask]==-1e4).all());scores=rank_scores([m,m,m],it);self.assertEqual(len(scores),32);self.assertTrue(all(abs(float(p.sum())-1)<1e-5 for p in scores))

    def test_policy_never_replaces_and_wrong_budget(self):
        rows=[sample('v6-calibration-a',baseline='Y'),sample('v6-calibration-b'),sample('v6-calibration-c',gold=None,p=.6)]+[sample('v6-calibration-w'+str(i),gold=None,p=.6) for i in range(3)];policy,grid=choose(rows);out=apply_policy(rows,policy);self.assertEqual(out[0]['answer'],'Y');self.assertEqual(out[1]['answer'],'X');self.assertLessEqual(recovery_metrics(out)['wrongRecovered'],MAX_CAL_WRONG);self.assertEqual(len(grid),41)
        with self.assertRaisesRegex(ValueError,'Only independent'):choose([sample('v6-challenge-a')])
        no,_=choose([sample('v6-calibration-a',gold=None)]);self.assertTrue(no['disabled'])

    def test_policy_preserves_accepted_wrong_and_null_rejection(self):
        rows=[sample('a',baseline='W',proposal='X'),sample('b',proposal=None,gold=None),sample('c',proposal='X',gold='X',p=.9,s=.01)];out=apply_policy(rows,dict(disabled=False,probability=.8,support=.05));self.assertEqual([r['answer'] for r in out],['W',None,None]);self.assertEqual(recovery_metrics(out)['baselinePreserved'],1);self.assertEqual(paired([dict(out[0],group='g')],[dict(out[0],group='g')])['bothExact'],0)

    def test_ranker_checkpoint_provenance(self):
        m=Ranker();parent={'summarySha256':'a'}
        with tempfile.TemporaryDirectory() as d:
            path=pathlib.Path(d)/'m.pt';sha=save_ranker(path,m,{'seed':19},self.audit,parent);r=load_ranker(path,sha,19,parent);self.assertTrue(all(torch.equal(v,r.state_dict()[k]) for k,v in m.state_dict().items()))
            with self.assertRaisesRegex(ValueError,'checksum'):load_ranker(path,'0'*64,19,parent)
            with self.assertRaisesRegex(ValueError,'provenance'):load_ranker(path,sha,19,{'summarySha256':'b'})
            with self.assertRaisesRegex(ValueError,'provenance'):load_ranker(path,sha,43,parent)

if __name__=='__main__':unittest.main()
