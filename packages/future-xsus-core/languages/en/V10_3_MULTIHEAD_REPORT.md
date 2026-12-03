# V10.3 — controlled multi-head attention experiment

Base commit: `85fae9eda565bcd30310557d31f54e431ef3a7e1`.
Experimental only. V10.1 and V10.2 remain rejected for promotion.

The existing NumPy Transformer now supports a configurable number of causal
attention heads with separate scaled dot-product attention in each head,
concatenation before the output projection, and gradients through all heads.
The original single-head arithmetic and checkpoint format are preserved.
Multi-head checkpoints use the distinct V10.3 format and carry the head count;
the new loader reads both formats, while old loaders reject V10.3.

The comparison uses four heads of 16 dimensions each, equal parameter count
(99,204), width 64, feed-forward width 128, context 256, the same training-only
388-token BPE vocabulary, same 216 training and 24 group-disjoint validation
rows, seed and optimizer schedule as V10.2. The same three frozen evaluation
suites are retained. The change isolates the attention configuration and its
training dynamics, not total parameter count. No external API or paid GPU.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v102 \
  --heads 4 --epochs 12 --output /tmp/xsus-v103.npz
python -m unittest languages.en.tests.test_transformer_v10
```

Tests verify causality, numerical gradients through Q/K/V and projection,
training loss reduction, identical parameter counts, invalid head dimensions
and round-trip compatibility. Validation selects epoch 9 of 12. Initial
training loss 6.4491 and validation loss 6.5218 fell to 0.8495 and 2.3649
respectively at the selected checkpoint. The best single-head validation
loss was 2.6442. Later epochs worsened validation despite a falling training
loss, consistent with overfitting. Selection uses validation, not test loss.

| Suite | V10.2 token loss | V10.3 token loss | V10.2 → V10.3 exact matches |
|---|---:|---:|---:|
| New (8) | 4.7685 | 5.0857 | 0/8 → 0/8 |
| V7 (12) | 4.5162 | 4.8408 | 0/12 → 0/12 |
| Legacy (72) | 4.6583 | 5.0918 | 0/72 → 0/72 |

Token losses are directly comparable here because the tokenizer, target
stream and prompt format match. Better validation did not generalize to
these frozen authored tests. New-suite perplexity increased from 117.74 to
161.69. Candidate is **rejected for promotion**; more heads do not establish
better generative quality. The frozen sets are small and not independently
annotated. Semantic contamination, factuality, instruction following and
open-domain language quality remain unverified.

CPU training loop: 11.06 s, traced Python allocation peak 7,419,090 bytes
(not total process RSS). New-suite measured 1,698 generated tokens/s and
mean first-token time 0.366 ms, not production throughput. Checkpoint:
`evaluation/v103-transformer-experimental.npz` (371,251 bytes), SHA-256
`bcfaec5094c7b49f7ea4b423c01f58c5ca0f57a127a9e9c2793f5a458be66763`.
Full measured report is `evaluation/v103-transformer-experimental-report.json`.
The checkpoint is outside live registry. No other cores or routes modified.
Next: larger documented training corpora, controlled pretraining experiments,
resumable training and independent human quality assessment. V10 incomplete.
