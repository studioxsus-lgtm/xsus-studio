# V9.7 — hierarchical cross-document evidence

Base commit: `cc490d295e4d09a5ae3bd973add57718d40804f4`.
Experimental only. V7, V8, V9.1 and V9.5 candidate gates remain open.

The engine reuses the V9.2 explicit declaration extractor on nonblank lines
in up to 20 document snapshots. It groups identical literal assertions by kind
and identifier, preserves alternative values as conflicts, and attaches the
document ID, revision, paragraph and line to every retained value. Explicit
updates supersede earlier assertions within the same document only, with
superseded source locations retained. Unmatched updates from another document
are flagged rather than applied. Equality is exact string equality, not
verified meaning or factual truth. Blank lines delimit paragraphs; arbitrary
natural-language paragraphs are not parsed into assertions.

`DocumentContextReaderV97` is an opt-in adapter requiring a trusted host
document reader and authenticated owner/project/document authorization. It
checks all requested documents before reading any, rejects mismatched scope
or duplicate identifiers, and rechecks authorization before returning. It
does not store documents, execute their contents, or modify any source.
Bounds: at most 20 documents, 100 nonblank lines per document, 20,000
characters per document and 100,000 aggregate characters. The host remains
responsible for authentication, document binding, atomic authorization and
safe downstream handling. No production route or external API exists.
English only. No new model trained in this phase.

## Verification

```sh
python -m languages.en.evaluation.context_documents_v97
python -m unittest languages.en.tests.test_context_documents_v97
```

Six original format-controlled synthetic cases compare first-document-only
analysis against the same extractor over all provided documents. Labels
describe literal record status, not independent linguistic annotations.

| Metric | First document | All documents |
|---|---:|---:|
| Precision | 0.333 | 1.000 |
| Recall | 0.286 | 1.000 |
| F1 | 0.308 | 1.000 |
| Exact record-status matches | 1/6 | 6/6 |
| Clarification matches | 3/6 | 6/6 |
| Elapsed time, six cases (s) | 0.001639 | 0.001257 |

Traced Python allocation peak: 9,482 bytes, not total process RSS. Timings
exclude the document service. The deliberate first-document baseline cannot
observe cross-document relationships; the result establishes fixture behavior
only. Semantic paraphrase alignment, natural-language relation extraction,
cross-document coreference, production document storage and independent
security/quality evaluation remain open. V9 is incomplete and not authorized
for production.
