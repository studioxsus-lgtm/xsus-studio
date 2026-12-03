# V10.1 — first independent causal Transformer experiment

Base commit: `147ffb00dce928a217eee713ce5d30571477e420` (2026-12-03).
Status: **experimental, rejected for promotion**. V7, V8 and V9.12
quality/integration gates remain unresolved; none is silently activated.

## Architecture and data audit

The existing V5 model uses a position-weighted embedding aggregate and a
single nonlinear hidden state, not self-attention. V10.1 implements a new
offline NumPy causal Transformer with learned token and positional embeddings,
one masked full-sequence attention head, residual connections, three
parameter-free layer-normalization operations, ReLU feed-forward block,
an untied vocabulary output head, and autoregressive decoding. All 74,628
parameters are trainable; backward gradients traverse attention, normalization,
embeddings and feed-forward layers. This is below the proposed Micro profile,
not a million-parameter model. No external model APIs or pretrained neural
weights were used. The existing V5 BytePairTokenizer and prompt preparation
are reused for a common token vocabulary of 516; context length is 128,
embedding width 48 and feed-forward width 96. The historical tokenizer may
encode material from earlier training splits; provenance is not independent.

The experiment uses the existing XSUS-authored V5 and V7 data and eight new
original held-out prompts, with no imported third-party corpus. Existing
source claims are retained, not independently authenticated. Exact normalized
conversation and target overlap is excluded before and after the legacy
prompt preparation; duplicate prepared prompts are removed and target
groups are held apart between train and validation. This leaves 59 training
and 6 validation rows (1,593 response tokens per epoch), zero normalized
prompt/target overlap against the combined 98 evaluation/validation rows.
Semantic contamination, independent annotation, formal PII review and
comprehensive licensing provenance are not established. The V5 legacy
benchmark's reference responses were previously found in its training data;
its near-perfect baseline is a retention check, not independent evidence
of generalization. The new holdout is authored, not independently annotated.

## Train and reproduce

From the core package, with optional NumPy 2.3.5 and Python 3.12.16:

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v10 \
  --output /tmp/xsus-v10-transformer.npz --epochs 5
python -m unittest languages.en.tests.test_transformer_v10
```

The candidate was initialized with seed 23, response-masked next-token
cross-entropy, clipped Adam gradients, five epochs and a linear learning-rate
decay from .001 to .0005. Best validation loss selects the checkpoint
(epoch 2). Full train loss decreased on later epochs while validation worsened,
evidence of overfitting. This is small supervised response training from
scratch, not large-scale pretraining, preference optimization or a complete
instruction-tuned model. Optimizer-state recovery/resume and GPU are not
implemented. Tests check causal masking, finite-difference gradients,
loss reduction and checkpoint round-trip. NumPy is optional; the existing
production runtime dependency list and routing are unchanged.

| Metric | Initial | Epoch 2 selected | Epoch 5 |
|---|---:|---:|---:|
| Training token loss | 6.7981 | 4.4065 | 3.2717 |
| Validation token loss | 6.9430 | 5.5628 | 5.6655 |

## Held-out evaluation

| Suite | V5 loss | V10 loss | V5 normalized full matches | V10 normalized full matches |
|---|---:|---:|---:|---:|
| New (8) | 17.3663 | 5.2016 | 0/8 | 0/8 |
| V7 (12) | 16.1956 | 5.3475 | 0/12 | 0/12 |
| Legacy V5 (72) | 0.0040 | 5.7770 | 72/72 | 0/72 |

New-set perplexity: V5 34,839,871, V10 181.56. The same tokenizer and prompt
normalization are used but the candidate has a larger context window and
was trained on a different filtered corpus; improvement in likelihood does
not isolate the architecture. Greedy generations were mostly short fragments
such as `Gy.` and `pa`, not usable responses. The candidate failed the
release comparison and is **rejected for promotion**. No grammar, semantic
coherence, factual consistency, instruction following, creative generation,
or open-domain capability is established by this result.

## Resources, checkpoint and safety

Local x86_64 CPU, 9 logical CPUs available, 9,967 MiB reported memory,
single OpenBLAS thread, no installed Torch/JAX/TensorFlow. Training loop
0.933 s; peak traced Python allocations 4,692,235 bytes (not total RSS).
Eight new cases generated only 16 tokens, measured 2,942 tokens/s and mean
first-token latency 0.306 ms; these extremely short outputs and local
measurements do not represent production throughput. No paid resources used.
Checkpoint: `evaluation/v10-transformer-experimental.npz` (280,993 bytes),
SHA-256 `85750e66f8146cd600d46b06b1b41d506414e801ff04b7ff7718faf76f07cc0c`.
The full measured JSON report is in `evaluation/v10-transformer-experimental-report.json`.
Checkpoint uses NumPy arrays with pickle disabled and shape/finite checks;
it is an experimental local artifact, not a public model registry entry.
No live routes or other cores were changed, no private dialogue was used,
and no external model or paid infrastructure was invoked. This is not a
production security certification. Untrusted checkpoint ingestion, output
factuality and safety review remain open.

## Next steps

Build substantially larger independently reviewed, documented corpora with
training-only tokenizer fitting and explicit privacy/licensing checks;
increase model capacity only after validation on CPU, add multi-head blocks,
resume/recovery and evaluation of real generation quality. Compare candidates
on frozen independent datasets, then evaluate V7/V8/V9 contribution with
ablation, not assumed integration. Develop Albanian separately. V10 is not
complete and not authorized for production.
