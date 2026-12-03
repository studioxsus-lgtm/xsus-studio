# V10.15 — extended Micro pretraining and rehearsal

Base commit: `30aeb1e54bc52c141069db68cf961522152d3221`.
Experimental only. The candidate is **rejected for promotion**.

## Data and experiment design

Continues the V10.14 full-precision weights, with the same 1,083,268
parameters, architecture, tokenizer and prompt format. Adam is restarted
at each training stage; this is weight continuation, not optimizer resume.
No external model API or paid resource is used. Reuses the pinned CC BY 4.0
style corpus and existing XSUS-authored training material. No new external
source was imported. The expanded pretraining set contains 1,640 unique
normalized documents (up from 1,398), with 106 validation documents;
the 296 instruction examples (up from 144) have 36 validation examples.
Added documents are existing authored prose and unique training response
texts, not new independent observations. This is a replay expansion, not a
claim of a broader licensed external corpus. Dataset provenance and exact
input hashes are in `data/manifests/v1015-micro-replay.toml`.

The audit reports zero duplicate training conversations, zero conversation
overlap and zero shared evaluation targets across 144 evaluation/validation
rows. Exact normalized prose exclusion is also applied. This does not
prove semantic or third-party benchmark independence.

## Reproducible CPU experiment

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v1015 \
  --output /tmp/xsus-micro-v1015.npz --pretrain-epochs 2 --sft-epochs 6
```

| Stage | Initial train / validation loss | Selected train / validation loss | Selected epoch | Updates |
|---|---|---|---:|---:|
| Pretraining | 3.4057 / 3.4418 | 2.7512 / 2.9135 | 2 | 3320 |
| Supervised fine-tuning | 3.3612 / 3.4074 | 1.7464 / 2.3941 | 3 | 1776 |

Pretraining used 147,175 next-token targets per epoch. SFT used 8,838
masked response targets per epoch. SFT validation loss rose after epoch 3
and early stopping restored the selected weights. Training loops took
138.51 and 54.77 seconds respectively; peak traced Python allocations
77,631,465 bytes (not total process RSS). No GPU or paid compute.

## Frozen generation benchmarks

| Suite | V10.14 loss | V10.15 loss | Exact matches V10.14 / V10.15 |
|---|---:|---:|---:|
| New corpus | 2.9212 | 2.8872 | 0 / 0 |
| V10 | 3.4840 | 3.4615 | 0 / 0 |
| V7 | 3.2365 | 3.2649 | 0 / 0 |
| Legacy | 3.5158 | 3.6187 | 0 / 0 |
| Instruction | 3.0140 | 2.8001 | 0 / 0 |

Three suites improved in token likelihood, two regressed. Neither model
generated valid JSON (0/2) or all required phrases (0/6) in the new
corpus challenge. No exact matches were obtained. The unchanged promotion
gate rejects the candidate; a lower loss is not evidence of useful
instruction following. Repeating narrow data has not solved generalization.
Measured new-corpus throughput was 159.19 vs 176.84 tokens/s in this run;
this is not a controlled production latency benchmark.

## Artifacts and verification

`evaluation/v1015-micro-experimental.npz`: 4,029,749 bytes;
SHA-256 `065cef6eb64ac6e0fc27ab6b040673a353465ac6d6a05516e5e25cadc7b22b8f`.
`evaluation/v1015-micro-report.json` contains the measured epoch history,
frozen-suite metrics and raw instruction outputs.
Local regression: 3138 English, 323 Albanian, 11 contracts, 554 integration
tests passed (4026 total). No active model registry, live routes or other
cores changed. V10 remains incomplete. Independent human evaluation,
broader licensed diverse data, factuality/safety and practical generation
remain outstanding.
