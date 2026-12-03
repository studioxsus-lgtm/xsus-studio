# V10.2 — training-only tokenizer and bounded corpus expansion

Experimental only. V10.1 was rejected for promotion; this experiment retains
all frozen evaluation cases, and neither candidate is production-authorized.

The existing V5 and V7 authored conversation data are cleaned using the V7
normalization and split checks. No external corpus is imported. Source and
licensing claims in the historical repository are not independently verified;
no comprehensive PII or semantic contamination review has occurred. The
cleaned original data contain 433 rows across 153 distinct normalized response
groups. Group-disjoint validation and a fixed maximum of three rows per
response group leave 216 training and 24 validation rows. The three frozen
evaluation sets remain unchanged. Exact normalized prompt/target overlap
against validation and test is zero. This is not a 10,000-example corpus.

The existing BPE tokenizer is fitted on **training data only**, producing 128
merges and a 388-token vocabulary. Byte fallback provides round-trip encoding
of unseen text, not comprehension. The same causal Transformer implementation
is reused with width 64, feed-forward width 128, context 256 and 99,204
trainable parameters. Plain prompts replace V5 normalization in this candidate.
All weights start from seeded random values. Each epoch sees 11,624 input
tokens and 5,897 supervised response tokens. The experiment uses clipped Adam,
learning-rate decay and validation-based early stopping (patience 3).

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v102 \
  --output /tmp/xsus-v102.npz --epochs 12
python -m unittest languages.en.tests.test_experiment_v102
```

Training ran 11 epochs, selecting epoch 8 by validation loss. Initial train
loss 6.4431 and validation loss 6.4753 fell to 1.4397 and 2.6442 respectively.
Later training improved while validation worsened; early stopping prevented
selecting the final epoch. Local CPU training took 9.010 s, traced Python
allocation peak 6,345,826 bytes (not total RSS). No paid resources were used.

## Comparison with V10.1

Token loss/perplexity across different tokenizers is not directly comparable.
Bits per prepared UTF-8 byte (including one denominator unit for EOS) are
shown as a length-normalized diagnostic. Different prompt preparation can
still affect the comparison, although the aggregate prepared byte counts in
these suites coincide. Exact normalized full-response matches are the primary
generation gate.

| Suite | V10.1 bits/byte | V10.2 bits/byte | Exact matches V10.1 → V10.2 |
|---|---:|---:|---:|
| New (8) | 4.059 | 4.463 | 0/8 → 0/8 |
| V7 (12) | 4.035 | 4.279 | 0/12 → 0/12 |
| Legacy (72) | 3.620 | 4.372 | 0/72 → 0/72 |

V10.2 produced 317 generated tokens on the new suite versus 16 for V10.1,
but output remained incoherent and some generations repeated phrases or
unrelated dates. More tokens are not evidence of improved generation.
New-suite V10.2 mean first-token time 0.358 ms; measured 2,322 tokens/s on
this local run only. The candidate is **rejected for promotion** because
no exact-match improvement occurred and the byte-normalized loss regressed.

Checkpoint: `evaluation/v102-transformer-experimental.npz` (371,218 bytes),
SHA-256 `3a7853d8ccb49ac538e872700e8ae7f9eb0e633d9b920558035c91356e68d2dd`.
Actual measured results: `evaluation/v102-transformer-experimental-report.json`.
No live routing or other cores changed. The new checkpoint is outside the
registry. Training-only tokenizer fitting and grouped split integrity are
verified, not broad language quality. Next: independently reviewed larger
corpus, genuine pretraining, model capacity/architecture ablations, resumable
optimizer checkpointing and human generation evaluation. V10 is incomplete.
