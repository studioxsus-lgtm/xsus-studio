# V10.19 — parallel English and Albanian instruction rehearsal

Base commit: `1c54a54e0a1ac38b59a598e5cf30bec889bf66ca`.
Experimental only. Both candidates are **rejected for promotion**.

## Architecture and data boundaries

Two CPU training processes were launched in parallel. The English model
continues V10.16, and the Albanian model continues the V10.18-SQ refitted-BPE
candidate. Each has its own tokenizer, corpus, weight arrays, optimizer,
validation split and checkpoint format. Shared code is only the numerical
training implementation and generic strict JSON verification. Neither
model consumes the other language's learned state or corpus.

Each language gains 24 original project-authored examples: 16 training,
4 validation and 4 holdout, addressing editing, reasoning, context, summary,
uncertainty, professional, creative and structured output. Some tasks use
analogous scenarios across languages; this is not independent annotation
or evidence of cross-language transfer. The earlier train/test splits and
provenance checks are retained. The English audit finds zero exact training
conversation overlap and zero shared evaluation targets across 164 rows;
the Albanian experiment checks normalized conversation and response
uniqueness across its combined instruction splits. No independent semantic
contamination, privacy or linguistic review is established.

## Optimization

The new neutral rehearsal trainer combines response-masked instruction
gradients and ordinary causal prose gradients, with a seeded mix of
examples and token-weighted gradient accumulation of four rows per update.
It uses Adam, 0.0003 initial learning rate decaying to half, and selects
weights by 80% instruction validation loss + 20% prose validation loss.
Checkpoint selection uses validation only. The two jobs have different
epoch budgets because of corpus sizes. No hyperparameter search on holdout.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v1019 \
  --output /tmp/v1019-en.npz --epochs 3
OPENBLAS_NUM_THREADS=1 python -m languages.sq.training.experiment_v1019 \
  --output /tmp/v1019-sq.npz --epochs 6
```

| Metric | English | Albanian |
|---|---:|---:|
| Parameters | 1,083,268 | 164,996 |
| Token vocabulary | 388 | 644 |
| Instruction training rows | 344 | 64 |
| Instruction validation rows | 44 | 12 |
| Prose rehearsal source documents | 32 | 32 |
| Encoded rehearsal rows | 39 | 32 |
| Prose validation source documents | 24 | 24 |
| Initial selection loss | 2.7873 | 4.8964 |
| Selected selection loss | 2.6783 | 4.7631 |
| Selected epoch | 1 | 5 |
| Optimizer updates | 288 | 144 |
| Training loop time (CPU) | 27.15 s | 2.54 s |
| Peak traced allocations | 77,919,925 B | 9,469,758 B |

English selected instruction/prose validation loss: 2.4457/3.6088
(initial 2.5378/3.7856). Albanian selected: 4.8361/4.4710
(initial 5.0091/4.4454). Albanian prose validation slightly regressed,
so rehearsal does not eliminate forgetting. Timings are local estimates;
allocation tracing is not total RSS. No paid resources used.

## Frozen holdout evaluation

| English suite | V10.16 token loss | V10.19 token loss |
|---|---:|---:|
| New corpus | 2.8922 | 2.7782 |
| V10 | 3.4549 | 3.4047 |
| V7 | 3.3481 | 3.2866 |
| Legacy | 3.6574 | 3.5647 |
| Instruction | 2.8093 | 2.6786 |
| Diverse | 3.4315 | 3.3137 |
| V10.19 | 2.9079 | 2.8368 |

| Albanian suite | V10.18 token loss | V10.19 token loss |
|---|---:|---:|
| Legacy | 4.4137 | 4.3397 |
| V10.19 | 6.8471 | 5.8614 |

Every suite improves token likelihood against its immediate experimental
baseline, with unchanged tokenizers. English V7 and Legacy still have
higher loss than the V10.14 historical result. No exact matches were
produced by either candidate or baseline on any evaluated suite. Both
failed the new strict JSON case and all required-term checks. Neither
passes its promotion gate. Lower loss does not establish language quality,
factual reliability, practical instruction following or production safety.

## Artifacts

| Language | Checkpoint bytes | SHA-256 |
|---|---:|---|
| EN | 4,030,668 | `6db739c2c460c35b57718d9556436fb83aad4589d0c12361aa6fd7dc717b782c` |
| SQ | 618,231 | `5827ef6f002e2e59b9e11365733287b6cd55bc39df80b2ff6b1522f77f09e779` |

See the respective `evaluation/v1019-en-report.json` and
`evaluation/v1019-sq-report.json`, and matching experimental NPZ archives.
Tests verify gradient accumulation, distinct language data, strict JSON and
artifact integrity. Local regression: 3,144 English, 333 Albanian, 11
contract and 554 integration tests passed (4,042 total).
No active registry, public route, Hyper XSUS Core,
XSUS AI Core or main branch change. V10 remains incomplete.
