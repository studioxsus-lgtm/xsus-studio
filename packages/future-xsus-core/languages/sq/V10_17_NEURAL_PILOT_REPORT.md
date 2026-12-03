# V10.17-SQ — first independent Albanian neural generation pilot

Base Future XSUS Core commit: `e3b2940332cb294c8ace3f012b5b17ef7e0e1fa2`.
Experimental only. Both candidates are **rejected for promotion**.

## Architecture and isolation

Two randomly initialized, 131,972-parameter causal Transformers use
2 blocks, 4 attention heads, width 64, FFN 128 and context 256. The
388-token byte-pair vocabulary is fitted only on Albanian instruction
training data. UTF-8 round trips preserve ë and ç. The existing generic
numerical implementation, tokenizer algorithm and training loop are
reused from the English directory; no English text, learned tokenizer,
weights, language normalization or active English registry is loaded.
The Albanian checkpoint envelope has its own format and language tag,
and the English and Albanian loaders reject the other format.

This is not yet a Micro-scale model (1M parameters), nor a production
conversation engine. The existing Albanian analysis engine remains intact.

## Data

Original project-authored Albanian fixtures: 48 instruction training,
8 validation and 8 held-out examples across eight categories (grammar,
editing, reasoning, context, summary, uncertainty, professional, creative).
24 authored prose passages split into 20 training and 4 validation.
Exact normalized conversation and target deduplication, source hashes and
distinct prose splits are verified. No imported external data or actual
user conversations. This small authored corpus has not been independently
annotated or reviewed for linguistic quality or semantic contamination.

## Training and results

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.sq.training.experiment_v1017 \
  --output /tmp/sq-instruction.npz --epochs 12
OPENBLAS_NUM_THREADS=1 python -m languages.sq.training.experiment_v1017 \
  --output /tmp/sq-prose.npz --epochs 12 --pretrain-epochs 8
```

Both candidates use the same seed, tokenizer, architecture and instruction
data. Candidate B additionally runs causal prose pretraining. Adam is
restarted for instruction fine-tuning. Validation selects the weights;
held-out results do not participate in selection.

| Metric | Random baseline | A: SFT only | B: prose + SFT |
|---|---:|---:|---:|
| Held-out loss/token | 6.5221 | 4.8901 | 4.7379 |
| Perplexity | 679.98 | 132.97 | 114.19 |
| Exact matches | 0/8 | 0/8 | 0/8 |
| All required terms | 0/8 | 0/8 | 0/8 |

A: 240 training updates (5 epochs, selected epoch 2), 949 response
targets per epoch, 1.39 seconds training loop; peak traced allocations
7,052,014 bytes. B: 120 pretraining updates (6 epochs, selected epoch 3),
2,138 next-token targets per epoch, followed by 240 SFT updates (5 epochs,
selected epoch 2); 1.30 + 1.61 seconds training loops, peak traced allocations
9,868,192 bytes. These are local CPU timings and Python allocation traces,
not process RSS or production performance. No paid resources used.

B improved likelihood relative to A on this authored holdout, but neither
candidate produced a correct response or satisfied required terms. Neither
passes the promotion gate. Lower loss alone is not useful conversation
ability, and random initialization is only an engineering baseline.

## Artifacts and regression

| Checkpoint | Bytes | SHA-256 |
|---|---:|---|
| `evaluation/v1017-sq-experimental.npz` | 494,805 | `08b40dcbf58d5ce481ba9e2de94e96c6c34fe1bb43a34e3bd07e147c1553af5c` |
| `evaluation/v1017-sq-prose-experimental.npz` | 494,650 | `660b44cde1a6b283e1f70f668abe5bed6347d839948837734212a3b6f4407497` |

Raw metrics and generations are in the two matching JSON reports. Tests
verify SHA-256, parameter counts, Albanian tokenizer roundtrip and mutual
checkpoint rejection. Local regression: 3,141 English, 327 Albanian,
11 contract and 554 integration tests passed (4,033 total).
CI explicitly installs the pinned numerical training
dependency. No production routes, model registries, English weights,
Hyper XSUS Core, XSUS AI Core or main branch changed.

Next: expand genuine licensed Albanian text and human-reviewed instruction
data, establish independent evaluation, then scale only on measured evidence.
