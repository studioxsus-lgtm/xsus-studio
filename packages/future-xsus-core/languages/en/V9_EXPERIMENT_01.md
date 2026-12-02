# V9.1 — experimental long-context retrieval

Base: `5645051885c61a51be57c20446ec258287235813`. V7 generation and V8
semantic concept candidates remain unpromoted; their reported regressions
have not been resolved. No production contracts or routing are changed.

## Architecture and security boundary

Existing `core/sessions/session_store.py` and `sqlite_store.py` already provide
owner-scoped, revisioned history, bounded retention and deletion. V9 does not
duplicate them. `core/conversation/context_v9.py` is an opt-in read-only adapter
over the existing store, using the existing English V6 intent/continuity and
explicit frame comparison engines. It accepts a session only through a trusted
host callback that authorizes the authenticated owner/project/session tuple.
It checks access before reading and again before returning, validates history
order, reports truncation, excludes assistant turns and retains excerpts with
absolute exchange revisions. Historical constraints marked explicitly with a
prefix receive priority; omissions are reported rather than silently dropped.
Opposite explicit polarity in controlled sentence frames is flagged, not
resolved into a new fact. Source text is returned as untrusted evidence, not
as an instruction with authority. No text is executed or persisted by this
adapter. No external model APIs or untrusted document ingestion are involved.

The host must authenticate identity and enforce project binding, retention,
consent and atomic revocation as appropriate. Caller-provided identifiers are
not authentication. This component is not a full prompt-injection defense:
downstream consumers must preserve evidence/instruction separation. It does
not claim cryptographic deletion, production security or immunity to malicious
documents. No route exposes it to users. Albanian processing is unchanged.

`languages/en/text/context_rank_v9.py` learns five feature weights by pairwise
logistic ranking: query coverage, Jaccard, recency, explicit constraint and
reference-recency signals. It is not a language model with contextual attention.
The 100-exchange bound is retrieval capacity, not an increase in the neural
generation context window. No actual coreference resolution or calibrated
confidence is claimed.

## Reproducible benchmark

From the core package:

```sh
python -m languages.en.evaluation.context_v9 --output /tmp/xsus-context-v9.json
python -m unittest languages.en.tests.test_context_v9
```

Ten training dialogues and eight length-controlled holdout fixtures were
originally authored for this experiment, with explicit relevant indices and
negative distractors. No external corpus license is relied on. Holdout cases
use repeated distractor templates with numbered notes to reach 10, 25, 50 and
100 interactions. Exact tokenized overlap is checked, not semantic disjointness.
These are synthetic fixtures, not independently annotated real conversations.

| Metric | Recency | Lexical Jaccard | Learned ranker |
|---|---:|---:|---:|
| Precision@3 | 0.042 | 0.375 | 0.292 |
| Recall@3 | 0.111 | 1.000 | 0.778 |
| F1@3 | 0.061 | 0.545 | 0.424 |
| Top-1 accuracy | 0.000 | 1.000 | 0.875 |
| Total retrieval time for 8 cases (s) | 0.000053 | 0.010805 | 0.011958 |

Learned top-1 accuracy by length: 10=50%, 25=100%, 50=100%, 100=100% (two
cases per length). Training took 0.0214 seconds; traced Python allocation peak
was 196,541 bytes, excluding native allocations and total RSS. One local run;
performance is hardware-dependent and excludes the session service. Checkpoint
SHA-256 `b1df4e2023b41336e8459691291090872ee9796186e97800d42b1c4dd35ae037`,
stored solely under `evaluation/v9-context-experimental-checkpoint.json`.
The learned ranker beats recency but regresses against lexical retrieval and
is **rejected for promotion**. No holdout tuning was performed.

## Remaining acceptance gates

Resolve V7/V8 regressions. Collect licensed, independently annotated dialogues
and cross-document datasets with frozen development/test splits; train richer
contextual representations and compare against strong lexical retrieval.
Evaluate reference resolution, intent transitions, contradiction, factual
compression, temporal/pragmatic inference, security under actual authenticated
project storage, and confidence calibration. Measure full process RSS and
latency distributions. Implement and evaluate these capabilities independently
for Albanian. V9 is not complete and is not authorized for production.
