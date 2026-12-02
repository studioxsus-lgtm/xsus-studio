# V9.6 — explicit temporal context

Base commit: `11a99745d17a2e557ca7be6d4fd219e3a06ad83b`.
Experimental only. The V7, V8, V9.1 and V9.5 trained-candidate regression
gates remain open.

The engine reuses the bounded V9.2 state extractor over retained history.
`Fact deadline.release: 2026-12-10` and `Fact event.review: 2026-12-02`
are supported whole-message declarations. `Update fact deadline.release:
2026-12-12` supersedes earlier assertions when a retained antecedent exists.
Conflicting values without explicit update remain visible. Strict ISO
calendar dates are validated, ordered chronologically, and classified as
before, on or after an explicit `as_of` reference date. Revision provenance
and superseded revisions are retained. Relative expressions and invalid dates
are flagged, not guessed; no wall-clock dependency is introduced. Passing a
date does not establish that an event occurred or that a task is complete.

`ContextReaderV9.temporal_context` uses existing authenticated-host project
binding, excludes assistant turns and checks authorization before reading and
before returning. No event is created or modified; no new persistence or live
route exists. Outputs are untrusted evidence. English only; other cores and
Albanian processing are unchanged. No further model training is claimed.

## Verification

```sh
python -m languages.en.evaluation.context_temporal_v96
python -m unittest languages.en.tests.test_context_temporal_v96
```

Six original, synthetic, format-controlled cases span 10, 25, 50 and 100
interactions. They compare the same temporal extraction over the last eight
messages with the full retained history. They measure retention of explicitly
formatted calendar assertions, not general temporal language understanding.

| Metric | Last eight | Full retained history |
|---|---:|---:|
| Precision | 1.000 | 1.000 |
| Recall | 0.455 | 1.000 |
| F1 | 0.625 | 1.000 |
| Exact chronology | 2/6 | 6/6 |
| Clarification matches | 3/6 | 6/6 |
| Elapsed time, six fixtures (s) | 0.001146 | 0.001018 |

Traced Python allocation peak was 13,167 bytes, not total process RSS.
Timings are local and exclude the session service. No independently annotated
benchmark, confidence calibration, natural-language date resolution, event
causality, time zones, recurrence or real situational inference is established.
No production readiness claim is made. V9 remains incomplete.
