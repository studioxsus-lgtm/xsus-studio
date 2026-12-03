# V10.13 — balanced original corpus and neural fine-tuning

Base commit: `2d2d7659e019be5d52c4064397377cde95287a8d`.
Experimental only. This is a bounded corpus expansion, not large-scale
training or a 10,000-example corpus.

62 original examples: 48 training (eight each in grammar, writing,
concepts, summarization, structured output and reasoning), six validation,
eight holdout. The source manifest records the original project contribution;
no third-party text or actual user history was imported. The audit validates
IDs/categories, bounds, exact normalized prompt/response duplicates and
cross-split overlap. It rejects email and international telephone-like
patterns and reports lexical near-duplicates at token-set Jaccard >= .9.
Zero such prompt pairs were found in the authored split. Exact normalized
overlap with known prior prompt/response/context data is checked. These are
limited checks, not a comprehensive semantic contamination, privacy,
independent annotation or licensing review.

The 99,204-parameter V10.11 model is fine-tuned with 48 new instructions,
64 seeded plain replay examples and 12 evidence-conditioned replay examples.
Validation includes six new and the existing plain/context validation rows.
The same BPE tokenizer and prompt format are retained. The candidate runs
four epochs (496 updates), selects epoch 1 based on validation, and stops
after three non-improving epochs. Training targets per epoch: 4,038.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v1013 \
  --output /tmp/xsus-v1013.npz --epochs 10
python -m unittest languages.en.tests.test_corpus_v1013
```

| Suite | V10.11 token loss | V10.13 token loss | Exact matches V10.11 → V10.13 |
|---|---:|---:|---:|
| New corpus (8) | 4.0659 | 3.5408 | 0/8 → 0/8 |
| V10 (8) | 3.9808 | 3.8468 | 0/8 → 0/8 |
| V7 (12) | 3.9853 | 3.8151 | 0/12 → 0/12 |
| Legacy (72) | 4.1964 | 4.1005 | 0/72 → 0/72 |
| Instruction (8) | 3.7767 | 3.5839 | 0/8 → 0/8 |
| Evidence context (6) | 3.7270 | 3.6698 | 0/6 → 0/6 |

Initial training/validation loss 2.8666/3.1016; selected epoch 1
2.2884/2.9793. Later validation worsened. Likelihood improved in all six
suites, but both models generated 0/2 valid JSON and 0/6 text outputs
containing all required literal terms in the new suite. This is not a
measurable improvement in usable responses. The candidate is **rejected
for promotion**. Independent annotation is absent, and the historical
frozen suites are not sufficient for scientific generalization claims.

CPU training loop: 2.699 s; peak traced Python allocations 12,651,729 bytes
(not total RSS). Checkpoint `evaluation/v1013-transformer-experimental.npz`
(371,296 bytes), SHA-256
`24cc08db0d8ca1e949f37faa49769b255ea3d786faac65d0e56464cc4e049f5d`.
Measured report `evaluation/v1013-transformer-experimental-report.json`.
No live routes or other cores changed. A materially larger provenance-checked
corpus, independent linguistic review and sufficient compute are needed.
V10 is incomplete and is not authorized for production.
