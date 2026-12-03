# V10.11 — evidence-conditioned neural fine-tuning

Base commit: `70e42f53fd4ee7284022ec0e2d02b673c66d9ca8`.
Experimental only. V10.10 integration changed prompts but generated no
contract-satisfying drafts. This experiment trains on the same hint format.

The original corpus contains 28 training, four validation and six held-out
contextual instruction examples, documented in `data/manifests/v1011-context.toml`.
Each row contains two synthetic historical messages, a question, a reference
response and required phrases; the first message is the labelled source.
Several rows exercise V7 professional word senses. The actual V10.10 planner
builds the supervised prompts using V7, V8 and V9. A row is rejected if the
retrieved evidence is not its labelled first message. Exact normalized query,
history and response overlap is checked between the new splits, frozen V10.10
context cases and known previous prompt/response data. This does not exclude
semantic contamination, prove independent annotation or license provenance of
historical data. No actual user history or external text is imported.

The 99,204-parameter V10.8 checkpoint and training-only BPE tokenizer are
reused. Training uses 28 evidence-conditioned instructions plus 32 seeded
plain replay rows from prior training sets. Validation combines four new
context cases with 30 prior validation rows. Checkpoint selection uses
validation only (early stopping patience 3). The four original V10.10
cases and four frozen plain generation suites are retained. The model learns
the experimental evidence formatting; no external model or template answer.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v1011 \
  --output /tmp/xsus-v1011.npz --epochs 10
python -m unittest languages.en.tests.test_experiment_v1011
```

Four epochs, 240 updates and 1,627 supervised targets per epoch. Validation
selected epoch 1: initial training loss 2.9709 → 2.1017; validation loss
2.9075 → 2.8682. Subsequent epochs worsened validation.

| New context suite (6 cases) | Token loss | Literal-contract drafts |
|---|---:|---:|
| V10.8, no hints | 4.6665 | 0/6 |
| V10.8, evidence | 4.6353 | 0/6 |
| V10.11, no hints | 4.0851 | 0/6 |
| V10.11, evidence | 3.7270 | 0/6 |

Both evidence configurations retrieved context in 6/6 new and 4/4 original
V10.10 cases. All configurations produced 0/4 acceptable drafts in the
original V10.10 challenge. The new reference likelihood benefits from
evidence, but no actual output passed the literal checks. No independent
evidence-grounded generation or factuality is established.

| Plain regression suite | V10.8 loss | V10.11 loss | Exact matches |
|---|---:|---:|---:|
| New (8) | 4.3043 | 3.9808 | 0/8 |
| V7 (12) | 4.2480 | 3.9853 | 0/12 |
| Legacy (72) | 4.4791 | 4.1964 | 0/72 |
| Instruction (8) | 4.1136 | 3.7767 | 0/8 |

Loss uses the same tokenizer and prompt format. The candidate is **rejected
for promotion** because generation has not improved measurably. Training
loop 1.582 s, peak traced Python allocations 12,479,215 bytes (not RSS).
Checkpoint `evaluation/v1011-transformer-experimental.npz` (371,293 bytes),
SHA-256 `4c06a9fbc633360ec4619ad9048698b472ab3af14bb3799fccc516a2065c7b43`.
Measured report `evaluation/v1011-transformer-experimental-report.json`.
No live routes or other cores changed. The evidence format is not a security
boundary; authentic host authorization and independent language, privacy,
security and safety evaluation are required. V10 remains incomplete.
