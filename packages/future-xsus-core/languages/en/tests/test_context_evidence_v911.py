import unittest

from core.conversation.context_v9 import ContextReaderV9
from core.sessions.session_store import InMemorySessionStore
from languages.en.text.context_rank_v9 import ContextRanker
from languages.en.text.context_rank_v99 import TemporalTieRanker
from languages.en.text.context_evidence_v911 import select_context


class SelectiveV911Tests(unittest.TestCase):
    def test_abstains_without_evidence(self):
        model=TemporalTieRanker(1)
        self.assertIsNone(select_context('Budget ceiling',['Calendar note.'],model)['candidate_index'])
        self.assertIsNone(select_context('Budget ceiling',[],model)['candidate_index'])
        self.assertFalse(select_context('Budget ceiling',[],model)['production_authorized'])

    def test_ambiguity_and_temporal_direction(self):
        model=TemporalTieRanker(1)
        history=['Meeting time Monday.','Meeting time Friday.']
        self.assertIsNone(select_context('Meeting time',history,model)['candidate_index'])
        self.assertIsNone(select_context('Original and current meeting time',history,model)['candidate_index'])
        self.assertEqual(select_context('Original meeting time',history,model)['candidate_index'],0)
        self.assertEqual(select_context('Current meeting time',history,model)['candidate_index'],1)
        self.assertIsNone(select_context('Original meeting time',history,TemporalTieRanker(0))['candidate_index'])

    def test_scoped_adapter(self):
        store=InMemorySessionStore()
        session=store.create('owner').session_id
        store.append_exchange('owner',session,expected_revision=0,user_text='Budget ceiling 470 euros.',assistant_text='Private meeting note.')
        reader=ContextReaderV9(store,lambda o,p,s:(o,p,s)==('owner','project',session),ContextRanker((1,1,0,0,0)))
        args=dict(owner_id='owner',project_id='project',session_id=session,ranker=TemporalTieRanker(1))
        result=reader.selective_context(**args,query='Budget ceiling')
        self.assertEqual(result['evidence']['exchange_revision'],1)
        self.assertFalse(result['evidence']['trusted_instruction'])
        self.assertIsNone(reader.selective_context(**args,query='Private meeting')['evidence'])
        with self.assertRaises(PermissionError):
            reader.selective_context(**{**args,'project_id':'other'},query='Budget ceiling')
        calls=iter((True,False))
        reader=ContextReaderV9(store,lambda *args:next(calls),ContextRanker((1,1,0,0,0)))
        with self.assertRaises(PermissionError):
            reader.selective_context(**args,query='Budget ceiling')
