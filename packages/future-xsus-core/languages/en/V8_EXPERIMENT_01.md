# V8.1 experimental semantic intelligence

This is an experimental written-English candidate, not an open-domain semantic
engine or a production release. V7 experiment 01 remains rejected. Its lexical
sense inventory is reused, not duplicated. English and Albanian routing,
Hyper XSUS Core, XSUS AI Core and public interfaces are unchanged.

## Implementation

`text/understanding/semantic_v8.py` provides a trainable smoothed multinomial
concept representation, learned vocabulary and concept registry, posterior
vectors, cosine concept retrieval, checkpoint validation and an opt-in
structured analysis contract. Existing controlled sentence frames become
document-local evidence edges with sentence indices. Existing word senses,
intent, discourse and argument/ambiguity markers are composed rather than
reimplemented. Explicit opposite polarity is reported separately from learned
similarity; neither proves logical contradiction or world truth.

The representation is a small category posterior, not a contextual transformer,
and similarity measures category affinity, not paraphrase equivalence. There
is no verified implicit interpretation, temporal reasoning, metaphor analysis,
calibrated confidence or autonomous learning. Existing Albanian analysis is
unchanged. No network or external model API is used.

## Reproducible benchmark

From the core package:

```sh
python -m languages.en.evaluation.semantic_v8 --output /tmp/xsus-semantic-v8.json
python -m unittest languages.en.tests.test_semantic_v8
```

The 36 training and 18 holdout texts are original authored fixtures, six
professional categories. Exact token-set overlap between splits is excluded;
semantic leakage and independent linguistic annotation are not established.
The 153 holdout pairs are correlated because they reuse 18 texts. Pair labels
mean same category, not same meaning. The lexical baseline is nearest example
by token Jaccard; classification ties abstain. Candidate classification uses
a fixed 0.55 posterior cutoff. Pair cutoffs are 0.8 cosine and 0.2 Jaccard.

Measured on 2026-12-02:

| Metric | Lexical baseline | Learned candidate |
|---|---:|---:|
| Concept classification accuracy | 1.000 | 0.778 |
| Concept classification macro precision | 1.000 | 1.000 |
| Concept classification macro recall | 1.000 | 0.778 |
| Concept classification macro F1 | 1.000 | 0.867 |
| Classification coverage | 1.000 | 0.778 |
| Category-pair accuracy | 0.882 | 1.000 |
| Category-pair macro F1 | 0.469 | 1.000 |
| Classification elapsed for 18 cases (seconds) | 0.0195 | 0.00187 |

Training took 0.00169 seconds; Python allocation peak for the experiment was
235,287 bytes, not total process RSS. Timings are one local run with tracing
enabled and are not production latency measurements. Checkpoint SHA-256:
`54527358d3cd1d2919fe5615bb159ea8b35d6ed011aa459347641c7e10e2e48a`.
The generated checkpoint was serialized and restored before evaluation.
The candidate is not promoted because classification performance regressed.
Neither fixture performance nor the category-pair improvement proves general
semantic understanding.

## Next acceptance gates

Resolve V7 generation regression and establish independent data provenance;
collect larger, licensed and independently annotated English and Albanian
corpora with frozen external holdouts. Train contextual, compositional
representations and compare them against lexical and category baselines.
Measure semantic equivalence, contradiction, causality, temporal relations,
implicit requests, abstract usage, cross-domain retrieval and document-level
meaning separately; calibrate confidence on development data and assess
abstention, robustness, latency distributions and native memory. Promotion
requires measurable improvement without unacceptable regression and explicit
authorization. V8 is not complete.
