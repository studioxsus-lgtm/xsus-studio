# V10.4 — causal pretraining and supervised response training

Base commit: `971ba494eea9d2e3efaeaadbed9745ab8438a346`.
Experimental only. The previous frozen generation gates remain closed.

The original 28-document prose corpus is documented in
`data/manifests/v104-prose.toml`. Twenty-four documents are trained and four
reserved for prose validation. The pretraining corpus also includes 138
distinct response documents from the existing V10.2 training split, for 162
documents total. Exact normalized document overlap with validation and frozen
test prompts/responses is rejected. This does not exclude semantic overlap or
establish independent licensing/PII verification. No external material or
private dialogue is imported. The corpus is original and small, not a
large-scale pretraining dataset.

The same 99,204-parameter, four-head Transformer, 388-token training-only
BPE tokenizer, 256-token context, seed, 216 SFT training rows and 24 group-
disjoint validation rows are retained. The model learns every next-token
target in the pretraining documents, including EOS, then starts a new Adam
optimizer for response-masked supervised fine-tuning. All neural weights
are initialized from scratch; no external model is used. The pretraining
phase adds training updates and original prose, so this is not a matched-
compute ablation isolating the effect of pretraining alone.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v104 \
  --output /tmp/xsus-v104.npz --pretrain-epochs 4 --sft-epochs 12
python -m unittest languages.en.tests.test_experiment_v104
```

Pretraining: 7,725 next-token targets/epoch, 648 updates, 4 epochs, best
validation epoch 3. Loss moved from 6.4242 to 2.8779 on training and 6.3921
to 4.0401 on prose validation. Fine-tuning: 5,897 response targets/epoch,
1,944 updates across 9 epochs, selected epoch 6. Its initial train/validation
loss 4.0746/4.3380 fell to 1.0270/2.2948. Early stopping used only validation.

| Suite | V10.3 token loss | V10.4 token loss | Exact matches V10.3 → V10.4 |
|---|---:|---:|---:|
| New (8) | 5.0857 | 4.6344 | 0/8 → 0/8 |
| V7 (12) | 4.8408 | 4.4453 | 0/12 → 0/12 |
| Legacy (72) | 5.0918 | 4.6220 | 0/72 → 0/72 |

Token losses use the same tokenizer and prompt format. Likelihood improved
in all three frozen suites compared with V10.3, but exact generation did not.
The candidate is **rejected for promotion**; no broad language competence or
factual consistency has been established. The authored test sets remain small
and non-independent, and previous V5/V7/V8/V9 quality gates remain unresolved.

CPU training loop: 2.812 s pretrain + 7.904 s SFT; traced Python allocation
peak 11,338,952 bytes (not total RSS). New-suite measured 2,021 tokens/s and
0.363 ms mean first-token time; these local runs are not production metrics.
Checkpoint `evaluation/v104-transformer-experimental.npz` (371,312 bytes),
SHA-256 `c8b82a8f7ad4313f525f08259f1bc531ef81528073b32b68d8487c9252e4c27f`.
Measured report `evaluation/v104-transformer-experimental-report.json`.
No live routing, external API, paid infrastructure or other core modification.
