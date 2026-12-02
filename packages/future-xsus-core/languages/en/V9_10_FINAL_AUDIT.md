# V9.10 — final local verification and integration readiness

Base commit: `b1885e90c98a8c5807db73ce3cccc425206b3d59`.
Audit date: 2026-12-03. Status: **experimental; V9 not complete**.

Run from the Future XSUS Core package:

```sh
python -m languages.en.evaluation.context_release_audit_v910
python -m unittest languages.en.tests.test_context_release_audit_v910
```

The audit reruns nine fixed local benchmark modules. Each training command
writes only to a temporary directory, and regenerated checkpoint SHA-256
digests must match both the bundled checkpoint and benchmark receipt.
The audit reports hashes for 13 JSONL input files. No runtime registry
mutation, external model API or deployment occurs. A failed/missing report
or mismatch cannot pass the fixture gate. The fixture gate is explicitly
separate from release authorization.

## Reproduced evidence

| Phase | Result on authored synthetic fixtures |
|---|---|
| 9.1 | Ranking candidate rejected: F1@3 0.424 vs lexical 0.545 |
| 9.2 | Explicit state retention 11/11 assertions |
| 9.3 | Reference candidate sets 10/10; identities not verified |
| 9.4 | Explicit intent/revision/clarification 10/10 combined matches |
| 9.5 | Ranking candidate rejected: legacy F1@3 0.485 vs lexical 0.545 |
| 9.6 | Explicit chronology 6/6 exact matches |
| 9.7 | Literal cross-document record status 6/6 exact matches |
| 9.8 | Brier loss 0.219388 vs simple baseline 0.25 |
| 9.9 | New top-1 1.0 vs lexical 0.625; frozen suite F1/top-1 gates pass |

All four experimental checkpoints reproduced byte-for-byte; all seven
selected fixture checks passed. None is promoted. These are small, authored,
format-controlled cases; the earlier ranking candidates remain rejected.
The V9.9 candidate passes only the narrow ranking comparison, not open-domain
or scientific generalization criteria. Individual reports document training,
latency and traced Python allocation measurements; none claims total process
RSS or production latency distributions.

## Readiness and outstanding work

| Area | Verified scope | Remaining gap |
|---|---|---|
| Long conversation/retrieval | Up to 100 retained exchanges; temporal tie-ranking | Genuine long-context neural attention and natural dialogue |
| Memory/entities/state | Explicit declared entries and provenance | Implicit facts and verified identity tracking |
| Intent/coreference | Explicit task timeline and reference candidates | Natural-language multi-goal resolution and calibrated abstention |
| Constraints/conflicts/compression | Literal declarations, whole-entry budget | Fact-preserving abstractive compression and semantic contradiction |
| Temporal/situational | Explicit ISO dates, relative date comparison | Event time, relative language and pragmatic/situational inference |
| Documents | Literal cross-document assertions and source locations | Semantic cross-document alignment and real host document service |
| Adaptation/confidence | Allowlisted presentation metadata, synthetic reference calibration | Domain adaptation, consented preference persistence, real calibration |
| Security/privacy | Scoped adapters and unit tests with trusted host callbacks | Authenticated production integration, independent security review, actual lifecycle/retention verification |
| Learning | Offline deterministic candidates and reproducible checkpoints | Licensed or original independently annotated large corpora, architecture comparisons |
| Language independence | Existing Albanian tests remain unchanged | Independent Albanian V9 implementation |

V7 generation and V8 classification regressions remain unresolved. No
independent annotation, real-world generalization, calibrated production
confidence, end-to-end authenticated integration, or production performance
has been verified. No modification of Hyper XSUS Core, XSUS AI Core or main
is part of this phase. The consolidated audit intentionally returns
`v9_complete=false` and `release_authorized=false`. Further development and
explicit release authorization remain necessary.
