# V10.21 — bilingual source-grounded instruction learning

Base commit: `72cf18aa27082b9dc4c5e2e09bd5e4a6b42769a4`.
Experimental only. **Both candidates are rejected for promotion.**

## Data and isolation

Each language adds 20 original fictional source passages, each paired
with an instruction and response: 12 training, 4 validation, 4 holdout.
There are extractive questions about names, times, quantities, updated
decisions and constraints, plus examples of explicitly unavailable
information. No real user data, licensed external texts or external model
APIs were used. The analogous cross-language scenarios are not independent
third-party annotations. The manifests pin the corpus byte digests.

The loader checks source and target uniqueness across the new splits,
verifies that extractive targets occur in their sources, and the combined
instruction audit excludes exact normalized conversation/target overlap.
The English audit covers 172 validation/evaluation rows. This does not
establish semantic contamination exclusion or real-world generalization.
During inference only the source and question are provided; the expected
answer is used for grading only. No hardcoded answers or retrieval of
holdout targets is used for generation.

## Training

Continue V10.19 EN and SQ independently, with unchanged tokenizers and
architecture, using the existing gradient-accumulated rehearsal trainer.
Both jobs ran concurrently on CPU. Validation selects the best trained
epoch; candidates are evaluated even if the untrained continuation baseline
is better. The promotion gate remains separate and rejects regressions.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v1021 --output /tmp/v1021-en.npz --epochs 3
OPENBLAS_NUM_THREADS=1 python -m languages.sq.training.experiment_v1021 --output /tmp/v1021-sq.npz --epochs 6
```

| Metric | EN | SQ |
|---|---:|---:|
| Parameters | 1,083,268 | 164,996 |
| Instruction training rows | 356 | 76 |
| Instruction validation rows | 48 | 16 |
| Encoded prose rehearsal rows | 39 | 32 |
| Optimizer updates | 297 | 162 |
| Selected epoch | 1 | 4 |
| Initial selection loss | 2.7169 | 4.9079 |
| Selected selection loss | 2.7290 | 4.8227 |
| Training loop time | 29.55 s | 3.92 s |
| Peak traced allocations | 77,983,185 B | 10,987,397 B |

The English validation selection score increased even at the best trained
epoch; the Albanian score decreased but prose validation loss increased.
The likelihood gain on new examples does not justify replacing the earlier
models. Local memory values are traced allocations, not process RSS.

## Frozen evaluation

| English suite | V10.19 loss | V10.21 loss |
|---|---:|---:|
| New corpus | 2.7782 | 2.7848 |
| V10 | 3.4047 | 3.4362 |
| V7 | 3.2866 | 3.3303 |
| Legacy | 3.5647 | 3.6032 |
| Instruction | 2.6786 | 2.6555 |
| Diverse | 3.3137 | 3.3820 |
| V10.19 | 2.8368 | 2.8677 |
| Grounded | 3.9736 | 3.9716 |

| Albanian suite | V10.19 loss | V10.21 loss |
|---|---:|---:|
| Legacy | 4.3397 | 4.3805 |
| V10.19 | 5.8614 | 5.3375 |
| Grounded | 5.4260 | 5.0725 |

All exact-answer counts remained zero. The new grounded test has four
cases per language, including one unavailable answer. The separate
64-token greedy assessment found no completed exact answer, no entire
answer extracted from the source, and no exact correct abstention for
either language or baseline. English unsupported numeric-literal cases
fell from 1 to 0; Albanian remained 0. Absence of fabricated numbers is
not factual correctness. A wrong answer can also be a valid source span;
tests explicitly distinguish those metrics. There was no demonstrated
practical grounding improvement. Neither candidate meets release criteria.

## Artifacts and reproducibility

| Language | Bytes | SHA-256 |
|---|---:|---|
| EN | 4,030,724 | `5f9db6ff82971276f76668e35c7461f4bd4697f408487777616a5a710c618db0` |
| SQ | 618,124 | `c8a1b78b4c9c96148e33cd3ee1dcec6471aee8aeae38da12c77b4316997ce0e6` |

Matching `evaluation/v1021-*-report.json` files contain measured losses,
raw grounded outputs, and checkpoint digests. The experiments began with
hardcoded pinned corpus hashes; the manifest check was added before
regression verification without changing the input data. No active model
registry, production routes, other cores or main branch changed.
Local regression: 3,152 English, 338 Albanian, 11 contracts and 554
integration tests passed (4,055 total).

Next: larger genuinely diverse data, source-conditioned span learning and
independent human-annotated evaluation; do not scale the decoder alone.
