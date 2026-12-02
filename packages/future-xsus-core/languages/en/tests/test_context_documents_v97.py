import unittest

from core.conversation.context_documents_v97 import DocumentContextReaderV97
from languages.en.text.context_documents_v97 import DocumentSnapshot, map_documents


def document(identifier,text,owner='owner',project='project',revision=1):
    return DocumentSnapshot(owner,project,identifier,revision,text)


class DocumentV97Tests(unittest.TestCase):
    def test_links_conflicts_and_hierarchy(self):
        result = map_documents([document('a','Overview\n\nFact count: 10\nConstraint budget: 470'),
                                document('b','Fact count: 10\n\nConstraint budget: 500',revision=2)])
        by_key = {r['identifier']:r for r in result['records']}
        self.assertEqual(by_key['count']['status'],'shared_assertion')
        self.assertEqual(by_key['budget']['status'],'conflicting_assertions')
        source = by_key['count']['variants'][0]['sources'][0]
        self.assertEqual((source.document_id,source.paragraph,source.line),('a',2,3))
        self.assertTrue(result['requires_clarification'])

    def test_update_only_within_document(self):
        result = map_documents([document('a','Fact count: 10\nUpdate fact count: 20'),
                                document('b','Update fact count: 30')])
        record = result['records'][0]
        self.assertEqual(record['variants'][0]['value'],'20')
        self.assertEqual(record['superseded_sources'][0].line,1)
        self.assertEqual(result['unmatched_update_sources'][0].document_id,'b')
        self.assertTrue(result['requires_clarification'])

    def test_validation(self):
        for docs in ([], [document('a','Fact x: 1'),document('a','Fact x: 2')],
                     [document('a','Fact x: 1'),document('b','Fact x: 1',owner='other')],
                     [document('a','Note\n'*101)]):
            with self.assertRaises(ValueError):
                map_documents(docs)

    def test_authorization_and_scope(self):
        class Store:
            calls = 0
            def get(self,o,p,d):
                self.calls += 1
                return document(d,'Fact x: 1',owner=o,project=p)
        store = Store()
        reader = DocumentContextReaderV97(store,lambda o,p,d:(o,p,d)==('owner','project','a'))
        args = dict(owner_id='owner',project_id='project',document_ids=['a'])
        result = reader.compare(**args)
        self.assertFalse(result['production_authorized'])
        self.assertFalse(result['trusted_instruction'])
        with self.assertRaises(PermissionError):
            reader.compare(**{**args,'document_ids':['a','b']})
        self.assertEqual(store.calls,1)
        calls = iter((True,False))
        reader = DocumentContextReaderV97(store,lambda *args:next(calls))
        with self.assertRaises(PermissionError):
            reader.compare(**args)
        class WrongStore:
            def get(self,o,p,d):
                return document(d,'Fact x: 1',owner='another')
        reader = DocumentContextReaderV97(WrongStore(),lambda *args:True)
        with self.assertRaises(ValueError):
            reader.compare(**args)
