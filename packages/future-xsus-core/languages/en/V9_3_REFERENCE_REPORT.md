# V9.3 — bounded reference candidates and contextual disambiguation

Base commit: `3b4bfa6b93e45a05be789b9a947182d33494884a`.
Experimental only. V7, V8 and V9.1 model regressions remain unresolved.

The reference layer reuses V9.2 state extraction. The explicit syntax
`entity[identifier]` selects registered historical assertions, and supported
English pronoun/reference cues return candidate entities rather than silently
choosing a recent one. Multiple candidates, conflicting assertions, unknown
explicit identifiers and incomplete retained history trigger clarification.
Even a single pronoun candidate is unverified and requires clarification.
Entity identifiers and source revisions are returned, not assertion text.

`ContextReaderV9.reference_candidates` uses the existing owner/project/session
authorization checks and excludes assistant turns. Access is checked again
after analysis. Its output is untrusted evidence, not execution authority.
The host remains responsible for authentication, project binding and atomic
revocation. No new persistence, external model API or live route is introduced.
English-only scope; Albanian and all other cores are unchanged.

## Verification

```sh
python -m languages.en.evaluation.context_reference_v93
python -m unittest languages.en.tests.test_context_reference_v93
```

Ten original, synthetic, format-controlled cases compare the candidate sets
and clarification behavior to a deliberately simple most-recent-entity
baseline. This is not a trained coreference benchmark; case labels are
candidate sets, not independently verified referent identities.

| Metric | Recency only | V9.3 |
|---|---:|---:|
| Candidate precision | 0.667 | 1.000 |
| Candidate recall | 0.667 | 1.000 |
| Candidate F1 | 0.667 | 1.000 |
| Exact candidate sets | 5/10 | 10/10 |
| Clarification matches | 4/10 | 10/10 |
| Elapsed time, ten cases (s) | 0.000724 | 0.001040 |

Traced Python allocation peak: 7,821 bytes, not total process RSS. Timings
exclude the session service. No new checkpoint is trained in this phase.
General natural-language antecedent resolution, entity typing, plural and
cross-document references, quotation/context scope, identity verification,
and calibrated confidence remain open. No open-domain accuracy or production
readiness claim is made. V9 remains incomplete.
