import json
import pathlib
import tempfile
import unittest
import torch
from reasoning import Config,EvidencePointer
from reliability import save_checkpoint
from reasoning_calibration import codes
from recovery_data import build as prior_build
from context_recovery_data import DIR,build,entities
from context_recovery import choose_context,choose_context_strict,load_context,context_details,context_proposals
from recovery import apply_policy,recovery_metrics,MAX_CAL_WRONG


class ContextRecoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.parts,cls.audit=build()

    def test_pinned_context_isolation(self):
        self.assertEqual(self.audit,json.loads((DIR/'context-audit.json').read_text()));self.assertEqual({k:len(v) for k,v in self.parts.items()},{'train':2916,'calibration':288,'challenge':432,'counterfactual':216,'firstChallenge':432});self.assertEqual(self.audit['splits']['challenge']['unseenStyle'],216);self.assertFalse(any(r['style']==6 for k in ('train','calibration') for r in self.parts[k]));old,_=prior_build();self.assertEqual(self.parts['firstChallenge'],old['challenge']);hold=old['challenge']+old['calibration']+old['counterfactual'];train=self.parts['train'];self.assertFalse(set().union(*(codes(r) for r in hold))&set().union(*(codes(r) for r in train)))

    def test_context_calibration_and_preservation(self):
        def c(w):return dict(word=w,start=None if w is None else 0,end=None if w is None else 1)
        rows=[dict(id='v6b-calibration-a',baseline=c(None),proposal=c('X'),reference='X',proposalScore=.9,supportScore=.9),dict(id='v6b-calibration-b',baseline=c('Y'),proposal=c('X'),reference='X',proposalScore=.99,supportScore=.99)]
        t,g=choose_context(rows);p=apply_policy(rows,t);self.assertEqual(p[0]['answer'],'X');self.assertEqual(p[1]['answer'],'Y');self.assertLessEqual(recovery_metrics(p)['wrongRecovered'],MAX_CAL_WRONG);strict=choose_context_strict(g);self.assertTrue(strict['disabled'] or strict['support']>=.05);self.assertLessEqual(recovery_metrics(apply_policy(rows,strict))['wrongRecovered'],MAX_CAL_WRONG)
        with self.assertRaisesRegex(ValueError,'Only independent context'):choose_context([{**rows[0],'id':'v6b-challenge-a'}])

    def test_context_role_and_checkpoint(self):
        torch.manual_seed(7);m=EvidencePointer(Config(2));v=['<pad>','<unk>']
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'context.pt';sha=save_checkpoint(p,m,v,{'role':'reader'},self.audit);r,w=load_context(p,sha,'reader');self.assertEqual(v,w);self.assertTrue(all(torch.equal(t,r.state_dict()[k]) for k,t in m.state_dict().items()))
            with self.assertRaisesRegex(ValueError,'provenance'):load_context(p,sha,'verifier')
            with self.assertRaisesRegex(ValueError,'checksum'):load_context(p,'0'*64,'reader')

    def test_new_style_metric_distinct(self):
        def row(s,w):return dict(style=s,task='direct',passageLanguage='sq',questionLanguage='fr',reference='X',answer=w,exact=w=='X',baseline={'word':None},recovered=w is not None)
        d=context_details([row(5,'X'),row(6,None)]);self.assertEqual(d['unseenStyle']['records'],1);self.assertEqual(d['unseenStyle']['exact'],0);self.assertEqual(d['style5']['exact'],1)

if __name__=='__main__':unittest.main()
