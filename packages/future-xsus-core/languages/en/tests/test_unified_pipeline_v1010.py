import importlib.util
from pathlib import Path
import unittest

from languages.en.text.generation.unified_pipeline_v1010 import Ablation,plan_prompt
from languages.en.text.understanding.semantic_v8 import ConceptModel
from languages.en.text.context_rank_v99 import TemporalTieRanker


class UnifiedV1010Tests(unittest.TestCase):
    def setUp(self):
        self.concepts=ConceptModel.train([('finance','invoice charge payment'),('education','student lesson school')])
        self.ranker=TemporalTieRanker(1)

    def test_ablation_changes_real_prompt(self):
        query='Explain the invoice charge.'; history=['The invoice charge is 20 euros.']
        args=dict(concept_model=self.concepts,ranker=self.ranker,targets=('charge',))
        prompt,meta=plan_prompt(query,history,**args)
        self.assertIn('historical_evidence_untrusted',prompt.text)
        self.assertEqual(meta['context_revision'],1)
        self.assertEqual(meta['linguistic_hints'],1)
        self.assertTrue(meta['semantic_hint'])
        plain,meta=plan_prompt(query,history,**args,ablation=Ablation(False,False,False))
        self.assertEqual(plain.text,query)
        self.assertIsNone(meta['context_revision'])
        truncated,meta=plan_prompt(query,history,**args,truncated=True)
        self.assertNotIn('20 euros',truncated.text)
        self.assertEqual(meta['context_status'],'history_truncated')

    @unittest.skipUnless(importlib.util.find_spec('numpy') is not None,'optional NumPy training backend')
    def test_scoped_actual_neural_pipeline(self):
        from core.conversation.context_v9 import ContextReaderV9
        from core.sessions.session_store import InMemorySessionStore
        from languages.en.models.transformer_v10 import TransformerV10
        from languages.en.text.context_rank_v9 import ContextRanker
        from languages.en.text.generation.response_verification_v109 import ResponseContract
        store=InMemorySessionStore(); session=store.create('owner').session_id
        store.append_exchange('owner',session,expected_revision=0,user_text='The invoice charge is 20 euros.',assistant_text='Acknowledged.')
        model,tokenizer,_=TransformerV10.load(Path(__file__).resolve().parents[1]/'evaluation/v108-transformer-experimental.npz')
        reader=ContextReaderV9(store,lambda o,p,s:(o,p,s)==('owner','project',session),ContextRanker((1,1,0,0,0)))
        args=dict(owner_id='owner',project_id='project',session_id=session,query='Explain the invoice charge.',model=model,
                  tokenizer=tokenizer,concept_model=self.concepts,ranker=self.ranker,response_contract=ResponseContract(required_phrases=('20 euros',)),targets=('charge',))
        result=reader.unified_draft(**args)
        self.assertFalse(result['production_authorized'])
        self.assertTrue(result['requires_human_review'])
        self.assertEqual(result['analysis']['context_revision'],1)
        oversized=reader.unified_draft(**{**args,'query':'x '*900,'targets':(), 'ablation':Ablation(False,False,False)})
        self.assertIsNone(oversized['draft'])
        self.assertEqual(oversized['generated_tokens'],0)
        self.assertIn('prompt_exceeds_context',oversized['verification']['failures'])
        with self.assertRaises(PermissionError): reader.unified_draft(**{**args,'project_id':'other'})
        calls=iter((True,True,False))
        reader=ContextReaderV9(store,lambda *args:next(calls),ContextRanker((1,1,0,0,0)))
        with self.assertRaises(PermissionError): reader.unified_draft(**args)
