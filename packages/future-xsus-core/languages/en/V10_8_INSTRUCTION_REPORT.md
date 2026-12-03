# V10.8 — instruction fine-tuning and format-aware evaluation

Base commit: `1d70f40a577f20506bb44a197071ba250f4a8081`.
Experimental only. V10.4 is the starting checkpoint, not a production model.
The new original instruction corpus includes 32 training, six validation and
eight held-out examples across professional writing, rewriting, grammatical
correction, JSON, explanation, clarification and summarization. Source
metadata is `data/manifests/v108-instructions.toml`. No external corpus or
real user messages are imported. Independent annotation, comprehensive PII
review and semantic contamination checks remain unverified. Exact normalized
prompt/target overlap is checked against the known V10.4 SFT data, new and
historical validation, and all test suites. The existing pretraining prose
and historical provenance do not establish complete semantic disjointness.

The existing 99,204-parameter, four-head, one-block V10.4 model and tokenizer
are reused. Fine-tuning uses 32 new instructions and 64 deterministic replay
rows, 30 validation rows (six new, 24 historical), response-masked loss,
Adam, learning-rate schedule and validation-based early stopping. This run
uses the pre-existing single-example loop; it does not claim integration of
the V10.7 accumulation or recovery utility.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v108 \
  --output /tmp/xsus-v108.npz --epochs 8
python -m unittest languages.en.tests.test_experiment_v108
```

Training ran four epochs, 384 updates, 2,806 supervised targets per epoch.
Validation selected epoch 1: training loss 2.6003 → 1.8785; validation loss
2.8569 → 2.6853. Later epochs worsened validation. Selection was independent
of test scores.

| Suite | V10.4 token loss | V10.8 token loss | Exact matches V10.4 → V10.8 |
|---|---:|---:|---:|
| Instruction (8) | 5.2117 | 4.1136 | 0/8 → 0/8 |
| New (8) | 4.6344 | 4.3043 | 0/8 → 0/8 |
| V7 (12) | 4.4453 | 4.2480 | 0/12 → 0/12 |
| Legacy (72) | 4.6220 | 4.4791 | 0/72 → 0/72 |

The same tokenizer and prompt format permit token-loss comparison. The new
instruction evaluation checks strict JSON parsing (rejecting duplicate keys
and non-JSON constants), exact keys/types/values and literal required
phrases. It does not infer general semantic or factual correctness. Both
models produced 0/2 valid JSON, 0/2 exact JSON structures and 0/6 text cases
with all required terms. Likelihood improved in all four suites but output
quality did not improve measurably. The candidate is **rejected for promotion**.

CPU training loop: 1.732 s, traced Python allocation peak 7,741,703 bytes
(not total RSS). The instruction suite measured 2,102 generated tokens/s,
not production throughput. Checkpoint `evaluation/v108-transformer-experimental.npz`
(371,308 bytes), SHA-256
`746e8d4eacaad77052c9a47aa2014cc84cccd054a1a9a0c68bfcaf9c4873545d`.
Measured metrics and actual generated snippets are in
`evaluation/v108-transformer-experimental-report.json`.
No live routes or other cores changed. No claim of practical instruction
following or production readiness; V10 is incomplete.
