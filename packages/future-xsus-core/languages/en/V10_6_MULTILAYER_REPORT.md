# V10.6 — stacked causal Transformer blocks

Base commit: `8aa64d83b378b8fcc67796238d8b575b64ba7938`.
Experimental only. The existing model now supports 1–8 blocks, each with
causal multi-head attention, residual and feed-forward paths, and its own
trainable matrices. Back-propagation traverses every block. The experiment
uses two blocks and four heads per block, shared 64-dimensional residual
stream, width-128 feed-forward paths and 256-token context. Parameter count
is 131,972 versus V10.4's 99,204. Single-block checkpoint formats continue
to load; stacked models use a distinct V10.6 format. No live routing changed.

Same training-only 388-token BPE, 162 pretraining documents, 216 supervised
training rows and 24 group-disjoint validation rows, seed and schedule as
V10.4. The comparison changes depth and parameter count together; it is not
a matched-parameter or matched-compute ablation. No external API or paid GPU.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v104 \
  --layers 2 --output /tmp/xsus-v106.npz
python -m unittest languages.en.tests.test_transformer_v10
```

Pretraining selected epoch 4, validation loss 4.0713; supervised fine-tuning
selected epoch 8, validation loss 2.2604 (V10.4: 2.2948). Tests verify causal
masking across blocks, numerical gradients through both blocks, parameter
counts and checkpoint round-trip. Frozen evaluation:

| Suite | V10.4 token loss | V10.6 token loss | Exact matches V10.4 → V10.6 |
|---|---:|---:|---:|
| New (8) | 4.6344 | 4.9348 | 0/8 → 0/8 |
| V7 (12) | 4.4453 | 4.7381 | 0/12 → 0/12 |
| Legacy (72) | 4.6220 | 5.0639 | 0/72 → 0/72 |

All three test losses regressed despite slightly better validation. This
candidate is **rejected for promotion**. No open-domain generation quality,
factuality, linguistic generalization or independent annotation is verified.
Small-corpus overfitting remains a concern.

CPU training: 4.807 s pretraining + 15.810 s fine-tuning; traced Python
allocation peak 14,657,827 bytes (not total RSS). New-suite 1,092 generated
tokens/s, mean first-token time 0.590 ms (local run, not production metrics).
Checkpoint `evaluation/v106-transformer-experimental.npz` (494,301 bytes),
SHA-256 `6f8f470ec060e5916adf2e0a2c7fa69ac87f9dbeb3c544c11f1604b3f26611af`.
Measured report `evaluation/v106-transformer-experimental-report.json`.
Other cores and production registry remain unchanged. V10 incomplete.
