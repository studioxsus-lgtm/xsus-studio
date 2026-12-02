# V9.5 — lexical-first learned ranking experiment

The V9.1 ranker regressed against lexical Jaccard. This candidate reuses the
existing pairwise learner and preserves strict lexical ordering while allowing
learned weights to break ties. It never replaces a strictly higher Jaccard
score. Equal scores can still be reordered incorrectly; this is explicitly
tested against the previous benchmark. The new class is not wired into the
session reader and has no production effect.

Eight original authored training scenarios and eight new format-controlled
holdout scenarios emphasize temporal reference cues and lexical ties. Exact
tokenized overlap is checked against both new and old evaluation inputs.
No third-party data or external model API is used. There is no independent
annotation, semantic contamination exclusion or confidence calibration.

```sh
python -m languages.en.evaluation.context_rank_v95 --output /tmp/xsus-context-v95.json
python -m unittest languages.en.tests.test_context_rank_v95
```

| Benchmark | Metric | Lexical | V9.1 | V9.5 |
|---|---|---:|---:|---:|
| New (8 cases) | Top-1 accuracy | 0.625 | 0.625 | 0.625 |
| New | F1@3 | 0.500 | 0.500 | 0.500 |
| Existing (8 cases) | Top-1 accuracy | 1.000 | 0.875 | 0.875 |
| Existing | F1@3 | 0.545 | 0.424 | 0.485 |
| Existing | Recall@3 | 1.000 | 0.778 | 0.889 |

Training: 0.0187 s. On eight legacy cases, lexical retrieval took 0.00974 s,
V9.1 0.01188 s and V9.5 0.02195 s. Traced Python allocation peak for the
experiment was 260,145 bytes, not total process RSS. Timings are local and
exclude the session service. The new cases have only three or four messages,
so top-3 recall is not a discriminating metric there.

Checkpoint SHA-256: `f04bba00c3b8648f521b11091d43bde2959bf3ea34a30b85376b0ccaac141f69`.
The serialized checkpoint was restored before evaluation and is preserved
under `evaluation/v95-context-experimental-checkpoint.json` only.
The candidate improves legacy F1 over V9.1, but does not beat the lexical
baseline and is **rejected for promotion**. No holdout-based tuning follows
this result. A further experiment needs richer temporal, compositional and
entity representations, larger independently annotated dialogue splits,
and a stronger no-regression gate. V9 remains incomplete.
