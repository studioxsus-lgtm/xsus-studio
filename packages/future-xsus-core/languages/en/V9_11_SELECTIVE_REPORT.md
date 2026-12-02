# V9.11 — selective contextual retrieval challenge

Base commit: `b82bb05b20879b25e8420df986fd23386c11c5f4`.
Experimental only. The V9.10 release gate remains closed.

V9.9 produces a ranked list even when the query has no lexical overlap.
V9.11 adds an optional selective layer: empty history, zero lexical evidence,
and equal top lexical scores without a clear explicit temporal direction
abstain and request clarification. A positive learned V9.9 temporal tie
weight can select a candidate for an explicit directional cue; the result
is still unverified evidence. This does not resolve natural-language ambiguity
or prove a fact, identity, authorization or actual event time.

`ContextReaderV9.selective_context` shares the existing scoped owner/project/
session checks, excludes assistant turns and rechecks authorization before
returning. It returns at most one source excerpt with its absolute revision;
truncated history always requires clarification. No new persistence, external
model API or live route is introduced. English only. The V9.9 checkpoint is
unchanged and no new training or tuning was performed.

## Verification

```sh
python -m languages.en.evaluation.context_evidence_v911
python -m unittest languages.en.tests.test_context_evidence_v911
```

Twelve new original synthetic fixtures include six answerable and six
abstention-labelled cases. Exact tokenized overlap with all V9 training
files is checked. Labels are authored, not independently annotated; this is
a targeted challenge, not a population-level accuracy estimate.

| Metric | Forced V9.9 top-1 | Selective V9.11 |
|---|---:|---:|
| Accuracy including correct abstention | 0.583 | 1.000 |
| Coverage | 0.917 | 0.500 |
| Wrong selections | 5 | 0 |
| Selective risk among answered cases | 0.455 | 0.000 |
| Correct abstentions | 1/6 | 6/6 |
| Elapsed time, twelve cases (s) | 0.000910 | 0.001547 |

Traced Python allocation peak: 15,785 bytes, not total process RSS. Timings
are local and exclude the actual session service. Lower coverage is an
intentional tradeoff. This fixture result does not prove robustness under
semantic paraphrase, misleading lexical overlap, natural temporality or
distribution shift. Independent real conversation evaluation, actual
authenticated integration, Albanian V9 and V7/V8 regression resolution
remain outstanding. V9 is not complete and is not authorized for production.
