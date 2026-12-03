# V10.16 — diverse corpus and instruction continuation

Base commit: `c7fee06ccf9899c78218eab116db6ed051e2b25c`.
Experimental only. **Rejected for promotion.**

## New corpus and licensing

168 new prose paragraphs from 20 documents (132 training / 36 validation)
adapted from Copyright © The Turing Way Community, [source](https://github.com/the-turing-way/the-turing-way)
at `ea058864b9bc233807c159cc28b51257dfde7a11`, under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The pinned
project and book license files are verified by SHA-256. No endorsement
is implied. Paragraphs from selected collaboration, leadership and
communication chapters were filtered and normalized; source paths and
paragraph ordinals are preserved. The extraction was rerun and yielded
byte-identical train and validation files. This is limited screening,
not an independent privacy, copyright or semantic-overlap audit.

44 original project-authored instruction examples: 32 train, 4 validation,
8 held out, including editing, reasoning, JSON, context, summary,
uncertainty, professional and creative tasks. These are synthetic,
not independent human annotations or real user conversations.

The experiment trains on 132 new paragraphs plus a seeded sample of
320 earlier documents, and 328 instruction examples (including 296 prior
examples). Validation uses 142 documents and 40 instruction examples.
The split audit finds zero duplicate training conversations, zero
conversation overlap and zero shared target rows among 156 evaluation
and validation rows. Manifest pins exact data hashes; prior data
is verified by the V10.15 loader. No external model APIs or paid compute.

## Reproducible training

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v1016 \
  --output /tmp/xsus-v1016.npz --pretrain-epochs 1 --sft-epochs 4
```

Continues V10.15 experimental weights (not deployed), same tokenizer and
1,083,268-parameter architecture; Adam restarted per stage.

| Stage | Initial train / validation loss | Selected train / validation loss | Selected epoch | Updates |
|---|---|---|---:|---:|
| Pretraining | 3.7363 / 3.7434 | 2.9776 / 3.1061 | 1 | 502 |
| SFT | 2.9903 / 3.1909 | 1.5169 / 2.4687 | 3 | 1312 |

57,472 pretraining targets per epoch, 9,962 response targets per SFT
epoch. Training loops: 28.64 s + 44.90 s on CPU. Peak traced Python
allocations: 70,385,964 bytes (not RSS). SFT restored epoch 3 because
validation loss increased at epoch 4.

## Frozen evaluation

| Suite | V10.14 loss | V10.15 loss | V10.16 loss |
|---|---:|---:|---:|
| New corpus | 2.9212 | 2.8872 | 2.8922 |
| V10 | 3.4840 | 3.4615 | 3.4549 |
| V7 | 3.2365 | 3.2649 | 3.3481 |
| Legacy | 3.5158 | 3.6187 | 3.6574 |
| Instruction | 3.0140 | 2.8001 | 2.8093 |
| Diverse | 3.4455 | 3.5139 | 3.4315 |

V10.16 improves likelihood on V10 and the new diverse suite against
both baselines. It regresses against V10.15 on the remaining four suites.
All three models achieved zero exact matches across the six suites.
The diverse challenge yielded 0/1 valid JSON and 0/7 responses with
all required terms for every model. The promotion gate rejects V10.16.
The small additional corpus and rehearsal do not establish reliable
generation. The diverse challenge is authored, not an independent
generalization benchmark. No claim of production safety or factuality.

## Artifacts

Checkpoint `evaluation/v1016-micro-experimental.npz` (4,030,740 bytes),
SHA-256 `fdbfcafa6e411817523ea7b1a0517efc2bca0dd7430f3333fa6e3b2d46cf9b72`.
`evaluation/v1016-micro-report.json` contains losses, metrics and raw
instruction outputs. 4,029 local tests passed: 3,141 English, 323 Albanian,
11 contracts and 554 integration tests. No active registry, public routes,
other cores or main branch changed. V10 remains incomplete.
