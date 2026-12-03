# V10.23 — bilingual multi-source knowledge selection

Base commit: `d398d381aa8df3075ade4af57db4178f8cd47cfa`.
Experimental only. **Neither neural-feature candidate qualifies for promotion.**

## Data and architecture

44 new authored fictional examples (22 per language) contain two competing
source documents each. Each language adds 12 train, 4 validation and 6
holdout examples, including explicit missing-information cases. The earlier
V10.21 training and validation rows are replayed (24 training/8 validation
total per language). The earlier four-case holdout remains untouched.
Exact source deduplication across splits and the previous corpus is checked;
source/answer annotations and source-file digests are validated. These are
synthetic, analogous bilingual scenarios, not independent human-reviewed
or real-world documents. No new external data or user information.

The V10.21 backbone is frozen. The V10.22 single-source span candidate
features are reused, with two additional document-level coverage features.
All possible spans from the supplied documents compete in one softmax,
including a single no-answer class. Output contains the original source
index and character offsets. A matching answer from the wrong source is
not counted as correct. Source content is evidence, not proof of truth.
The neural-feature model uses 393 EN/137 SQ coefficients; the lexical
ablation uses only nine nonzero-capable coefficients. Both are trained
with the existing regularized full-batch optimizer (160 updates each).
Validation marginal loss selects epochs. No reference answer is used in
inference; holdout results are not used in training or selection.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.grounded_sources_experiment_v1023 --language en --output /tmp/en-multi.json --lexical-output /tmp/en-lex.json
OPENBLAS_NUM_THREADS=1 python -m languages.grounded_sources_experiment_v1023 --language sq --output /tmp/sq-multi.json --lexical-output /tmp/sq-lex.json
```

## Results

| Metric | EN | SQ |
|---|---:|---:|
| Neural head parameters | 393 | 137 |
| Selected neural epoch | 20 | 160 |
| Validation marginal loss, V10.22 | 2.4843 | 2.8601 |
| Validation marginal loss, learned | 2.2501 | 2.3525 |
| Total measured CPU seconds | 1.531 | 1.128 |
| Peak traced allocations | 10,731,034 B | 2,847,097 B |

New multi-source holdout (six cases, including two null cases per language):

| Metric | EN V10.22 | EN lexical | EN learned | SQ V10.22 | SQ lexical | SQ learned |
|---|---:|---:|---:|---:|---:|---:|
| Exact decisions | 3 | 5 | 4 | 2 | 4 | 4 |
| Correct source or null | 4 | 6 | 5 | 4 | 5 | 6 |
| Token F1 with correct source | .611 | .944 | .778 | .528 | .750 | .861 |
| Correct abstentions | 2 | 2 | 2 | 0 | 2 | 2 |
| Marginal loss | 1.9141 | 2.0286 | 1.3165 | 2.3256 | 2.3855 | 1.7711 |

On the earlier four-case single-source holdout, learned exact matches were
1 EN/1 SQ (previous 1 EN/0 SQ). However, EN loses its previous correct
abstention, and both learned heads trail lexical token F1. The stricter
gate requires no regression against either comparator on exact, token F1,
source accuracy and correct abstentions, and an exact improvement on the
new holdout. Both learned heads fail. These are promising small-fixture
results, **not** reliable broad knowledge extraction or generative ability.

## Artifacts and verification

Four checkpoints are published, all experimental and tied to their own
language/backbone digest. `evaluation/v1023-sources-report.json` in each
language records all per-case outputs, sources, offsets and metrics.

| Head | SHA-256 |
|---|---|
| EN neural | `aeab650f048a14971c5b82e8ed4c7da8bfc0a7dd35a290eb7ea62977f90ce6ef` |
| EN lexical | `bd7d23a96c3bfa0a418825c90161e023f8d1e2d61237f85abd3815e085c64e1a` |
| SQ neural | `8e9423d5a0954d11289ac8f1f0267c0fb9c623b39e48008f8c82d9fdf9369d35` |
| SQ lexical | `aaa55387a18c6537b458f273184602794f877bf3aea1ee7c7d63c0fd77cb2f59` |

Tests verify source provenance, Unicode offsets, null selection,
wrong-source rejection and language/checkpoint isolation. Local regression:
3,158 English, 342 Albanian, 11 contracts and 554 integration tests passed
(4,065 total). No active registry, production routes, other cores or
main branch changed. Further work needs independent human-reviewed data
and more diverse document structure, not repeated tuning on these fixtures.
