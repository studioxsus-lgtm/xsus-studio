# V9.2 — explicit project-state continuity

Base commit: `08bd6a3783d00cd44c3dd5730b8a79051facd449`.
Experimental only. V7, V8 and V9.1 trained candidates remain unpromoted.

The new bounded state extractor uses the retained existing session history.
It recognizes complete English messages such as `Entity logo: Atlas`,
`Goal release: October`, `Constraint budget: 470 EUR`, `Fact count: 120`
and `Issue payment: pending`. `Update goal release: November` supersedes
earlier assertions only if the identifier is present in retained history.
Without an explicit update, conflicting values remain visible. Exact repeated
assertions aggregate their exchange revisions. An update without a retained
antecedent is flagged, not treated as an established assertion. These values
are historical user assertions, never verified facts or policy authorizations.

The opt-in `ContextReaderV9.project_state` uses the existing owner-scoped
session store and the same trusted project/session authorization callback as
V9.1 retrieval. It excludes assistant messages, verifies exchange ordering,
checks authorization before reading and before returning, reports truncation,
and selects complete entries under an explicit text budget and entry limit.
Constraints and conflicts receive priority. Omitted entries and unmatched
updates trigger clarification; completeness is not guaranteed. The text budget
does not include JSON metadata overhead, which is independently bounded by
the 100-exchange limit. Authentication, binding, retention, atomic revocation,
and safe downstream interpretation remain responsibilities of the trusted host.
No additional persistent store, public route or production activation exists.
No external model APIs are used. Albanian processing is unchanged.

## Verification

From the core package:

```sh
python -m languages.en.evaluation.context_state_v92
python -m unittest languages.en.tests.test_context_state_v92 languages.en.tests.test_context_v9
```

Four separately authored synthetic fixtures contain 10, 25, 50 and 100 turns.
They compare the same deterministic extractor over the last eight exchanges
versus the full retained history. This measures retention of known explicit
declarations, not superiority over neural contextual understanding. No new
model is trained or promoted by this phase.

| Metric | Last eight | Full retained history |
|---|---:|---:|
| Correct assertions | 2/11 | 11/11 |
| Precision | 1.000 | 1.000 |
| Recall | 0.182 | 1.000 |
| F1 | 0.308 | 1.000 |
| Explicit conflicts detected | 0/1 | 1/1 |
| Elapsed time, four fixtures (s) | 0.000569 | 0.000749 |

Traced Python allocation peak: 14,691 bytes (not total process RSS). These
small, format-controlled fixtures are not independently annotated or evidence
of open-domain intelligence. Natural-language coreference, implicit updates,
synonyms, temporal state reasoning and cross-document continuity remain
unimplemented. V9.1 ranking regression remains unresolved; independent
corpora, contextual training and security integration gates remain open.
V9 is not complete and is not authorized for production.
