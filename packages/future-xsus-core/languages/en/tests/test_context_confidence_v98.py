import json
import unittest

from core.conversation.context_v9 import ContextReaderV9
from core.sessions.session_store import InMemorySessionStore
from languages.en.text.context_rank_v9 import ContextRanker
from languages.en.text.context_confidence_v98 import ReferenceCalibrator, PresentationProfile, annotate_reference


class ConfidenceV98Tests(unittest.TestCase):
    def setUp(self):
        self.model = ReferenceCalibrator.train([('explicit_candidate', True)]*4 + [('explicit_candidate',False)] + [('single_unverified_candidate',True)]*3 + [('single_unverified_candidate',False)]*3)

    def test_checkpoint_roundtrip_and_estimates(self):
        model = ReferenceCalibrator.restore(json.loads(json.dumps(self.model.checkpoint())))
        self.assertEqual(model,self.model)
        self.assertAlmostEqual(model.estimate('explicit_candidate')['estimated_probability'],5/7)
        self.assertEqual(model.estimate('single_unverified_candidate')['estimated_probability'],.5)
        self.assertIsNone(model.estimate('ambiguous_reference'))
        self.assertIsNone(ReferenceCalibrator.train([('explicit_candidate',True)]).estimate('explicit_candidate'))
        with self.assertRaises(ValueError):
            ReferenceCalibrator.restore({'format':'bad'})

    def test_profile_does_not_change_clarification(self):
        result = {'status':'single_unverified_candidate','candidates':[{'identifier':'logo','conflicting_assertions':False}],
                  'history_truncated':False,'requires_clarification':True}
        a = annotate_reference(result,self.model)
        b = annotate_reference(result,self.model,PresentationProfile('compact','design'))
        self.assertEqual(a['confidence_estimate'],b['confidence_estimate'])
        self.assertTrue(b['requires_clarification'])
        self.assertFalse(b['policy_overrides_allowed'])
        with self.assertRaises(ValueError):
            PresentationProfile('override','design')

    def test_conflict_truncation_and_insufficient_data(self):
        base = {'status':'explicit_candidate','candidates':[{'identifier':'logo','conflicting_assertions':False}],
                'history_truncated':False,'requires_clarification':False}
        self.assertIsNotNone(annotate_reference(base,self.model)['confidence_estimate'])
        self.assertIsNone(annotate_reference({**base,'history_truncated':True},self.model)['confidence_estimate'])
        result = annotate_reference(base,ReferenceCalibrator.train([]))
        self.assertIsNone(result['confidence_estimate'])
        self.assertTrue(result['requires_clarification'])

    def test_scoped_adapter(self):
        store = InMemorySessionStore()
        session = store.create('owner').session_id
        store.append_exchange('owner',session,expected_revision=0,user_text='Entity logo: Orion',assistant_text='OK')
        ranker = ContextRanker((1,1,0,0,0))
        reader = ContextReaderV9(store,lambda o,p,s:(o,p,s)==('owner','project',session),ranker)
        args = dict(owner_id='owner',project_id='project',session_id=session,query='Review it.',calibrator=self.model)
        result = reader.reference_confidence(**args,profile=PresentationProfile('detailed','design'))
        self.assertTrue(result['requires_clarification'])
        self.assertFalse(result['production_authorized'])
        with self.assertRaises(PermissionError):
            reader.reference_confidence(**{**args,'project_id':'other'})
        calls = iter((True,True,False))
        reader = ContextReaderV9(store,lambda *args:next(calls),ranker)
        with self.assertRaises(PermissionError):
            reader.reference_confidence(**args)
