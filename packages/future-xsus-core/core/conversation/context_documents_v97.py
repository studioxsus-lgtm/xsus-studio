"""Opt-in project-scoped document evidence adapter; no new document storage."""
from dataclasses import asdict
from typing import Protocol

from core.contracts.common import require_identifier
from languages.en.text.context_documents_v97 import DocumentSnapshot, map_documents


class DocumentReader(Protocol):
    def get(self, owner_id: str, project_id: str, document_id: str) -> DocumentSnapshot: ...


class DocumentContextReaderV97:
    """Host must authenticate the caller and provide trusted document authorization."""
    def __init__(self, documents: DocumentReader, authorize):
        if not callable(authorize):
            raise ValueError('trusted authorization callback required')
        self._documents, self._authorize = documents, authorize

    def compare(self, *, owner_id, project_id, document_ids, language='en'):
        require_identifier(owner_id,'owner_id')
        require_identifier(project_id,'project_id')
        if language != 'en' or not isinstance(document_ids,(tuple,list)) or not 1 <= len(document_ids) <= 20:
            raise ValueError('unsupported language or document bounds')
        for document_id in document_ids:
            require_identifier(document_id,'document_id')
        if len(set(document_ids)) != len(document_ids):
            raise ValueError('duplicate document identifier')
        ids = tuple(document_ids)
        if any(self._authorize(owner_id,project_id,doc) is not True for doc in ids):
            raise PermissionError('document access denied')
        snapshots = []
        for doc in ids:
            snapshot = self._documents.get(owner_id,project_id,doc)
            if not isinstance(snapshot,DocumentSnapshot) or (snapshot.owner_id,snapshot.project_id,snapshot.document_id) != (owner_id,project_id,doc):
                raise ValueError('document scope mismatch')
            snapshots.append(snapshot)
        result = map_documents(snapshots)
        if any(self._authorize(owner_id,project_id,doc) is not True for doc in ids):
            raise PermissionError('document access denied')
        records = [{**record,'superseded_sources':[asdict(s) for s in record['superseded_sources']],
                    'variants':[{'value':variant['value'],'sources':[asdict(s) for s in variant['sources']]}
                    for variant in record['variants']]} for record in result['records']]
        return {**result, 'records':records,
                'unmatched_update_sources':[asdict(s) for s in result['unmatched_update_sources']],
                'contract':'future-xsus-core.cross-document-context.v9.7','language':'en',
                'trusted_instruction':False,'policy_overrides_allowed':False,'production_authorized':False}
