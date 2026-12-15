# XSUS AI V4 — Phase VIII.12: instruction and conversational intelligence experiment

**Scope:** `feature/xsus-ai-core`, offline experimental tensor training only. No `main`, public inference, or other core changes. No external pretrained weights or model APIs. The model remains unfit for production chat.

## Corpora and integrity

`data/xsus-conversation-v2/examples.tsv` contains 150 new original synthetic examples written for XSUS (108 train, 42 evaluation). They cover definitions, grammatical corrections, extraction, formatting, simple reasoning, polite requests and paired contextual recall. All three languages are balanced. The existing instruction corpus (60/18 records) and dialogue corpus (24/12) are preserved and loaded without changing their splits. In total there are 192 training records (64 per language), 72 evaluation records (24 per language), 39 training context pairs and 18 evaluation context pairs. These are small, artificial exercises, not a representative multilingual chat benchmark. Some prompts and concepts resemble prior pretraining material; group isolation and exact deduplication do not imply semantic or pretraining independence. There is no independent human linguistic, factual, or license audit. The CC0 designation follows the existing synthetic corpus convention.

`instruct_data.py` enforces source SHA-256 integrity, split and group isolation, distinct serialized prompts, bounded complete alternating histories, reserved role delimiter checks, Unicode/control validation and paired examples that differ only in the previous assistant message and answer. `audit-report.json` records exact counts and digests. The observed histories are one prior user/assistant exchange, though a maximum of three exchanges is supported by validation.

## Real checkpoint migration and objectives

The Phase VIII.11 expanded checkpoint is loaded using CPU `weights_only=True`. Its identity, tokenizer, progress, tensor keys/shapes/finiteness, tied weights and recorded training-loss history are checked. The exact local input file SHA-256 is `2bb0f1a5ee0bcb1170bda1489a3da0949de3e5d4316717d70d7b8eff286fb9d5`; CI regenerates the parent from the pinned corpus and verifies the canonical identity/progress, the exact SHA-256 of the checkpoint from its accompanying same-run report, and equality of the checkpoint loss curve with that report. The initial CI run exposed CPU-dependent floating-point variation in the regenerated loss curve. The fix requires exact matching to the corresponding report instead of comparing different hardware executions against one local loss trajectory. The committed original parent checkpoint remains byte-hash pinned. The fixed tokenizer is preserved (355 tokens). The context expands from 64 to 192 tokens by copying all existing positional rows and initializing only the new positional rows; other parameters are copied without modification. A probe of the old prefix produces exactly equal logits. Parameter count increases from 160,000 to 168,192. Existing optimizer moments are not transferred. The checkpoint stores the trained weights and trace, not optimizer-resume state.

For answer-only tuning the inputs remain the full conversation; labels on user and historical assistant tokens are `-100`. Only the final answer tokens and its EOS are supervised. The reference answer is never passed to free generation. Long examples fail instead of being silently truncated. A full-sequence objective provides a control with the same initial weights, batching, optimizer updates, architecture, seed, and input-token count, but supervises prompt targets too. The secondary seed changes minibatch order while retaining the same initial migrated weights. The replay variant uses half answer loss and half language-model loss from the existing expanded training partition only; it performs an extra forward/backward calculation per update. It was added after the initial experiment revealed forgetting, making it exploratory rather than a pre-registered independent comparison.

All models are trained on CPU for 24 epochs, 576 optimizer updates per run, batch 8, AdamW learning rate 0.0015. The primary seed is 42, the secondary is 43. The unguarded greedy evaluation is the primary generation measurement. Token-trigram blocking is a separate inference-time diagnostic, not model learning. Exact match is case/punctuation sensitive after stripping surrounding whitespace; word F1 is lexical overlap, not factual or human quality. Context preference uses mean target negative log likelihood of the correct and swapped candidate separately for both histories; it is not free generation. Legacy bits per byte use the untouched 27-record pretraining evaluation corpus and same tokenizer with the previous 64-token window segmentation.

## Reproduction

```sh
python -m pip install -r training/xsus/requirements.txt --index-url https://download.pytorch.org/whl/cpu
python -m unittest discover -s training/xsus -p 'test_*.py' -v
python training/xsus/compare_corpus.py --output artifacts/xsus-corpus-v2
python training/xsus/instruct.py --parent artifacts/xsus-corpus-v2/expanded/state.pt --parent-report artifacts/xsus-corpus-v2/expanded/report.json --output artifacts/xsus-instruction-v2
```

The local suite passes 31 tests (16 existing, 15 new). CI executes the previous corpus comparison and the new experiment, then uploads full per-record evaluation, compact summary and checkpoints (30-day retention).

## Measured local experiment (PyTorch 2.10.0+cpu)

| Measure, 72 held-out records | Initial VIII.11 weights with extended context | Full-loss control | Answer-only seed 42 | Answer-only seed 43 | Answer-only + replay |
|---|---:|---:|---:|---:|---:|
| Exact free-generated answers | 0 | 0 | 0 | 0 | 0 |
| Word F1 (0 to 1) | 0.004332 | 0.010681 | 0.042069 | 0.015854 | 0.021346 |
| Held-out answer perplexity | 56.1665 | 50.9615 | 64.4199 | 77.8561 | 42.8559 |
| Correct contextual preferences / 36 | 16 | 20 | 17 | 20 | 18 |
| Both comparisons correct / 18 context pairs | 0 | 3 | 1 | 4 | 2 |
| Repeated token trigrams (mean proportion) | 0.853847 | 0.121254 | 0.080983 | 0.050460 | 0.062151 |
| EOS stops / 72 | 4 | 64 | 68 | 70 | 71 |
| Invalid UTF-8 / 72 | 0 | 0 | 0 | 3 | 3 |
| Legacy held-out bits/byte | 3.156970 | 4.470480 | 4.610671 | 4.666375 | 3.228157 |

Answer-only tuning reduces repetitive token loops, but held-out answer perplexity and prior-language loss both regress at both seeds. The exploratory replay run trains on 237,621 extra replay tokens in 576 additional replay batches, reduces answer perplexity by 23.70% versus the initial checkpoint, and limits the increase in legacy bits/byte to 2.25% (versus 46.05% for the primary answer-only run without replay). It reduces token-trigram repetition by 92.72% relative to the initial checkpoint. Nonetheless, F1 is very low, the pair preference score is near chance, no exact answers are generated, and there are invalid UTF-8 outputs without constrained decoding. These results do **not** show successful general conversation or learning new factual knowledge. No variant is promoted or used in public inference.

The separate guarded evaluation uses no-repeat token trigrams and, for the replay checkpoint, strict incremental UTF-8 prefix checks, forbidding byte continuations that could not be completed within the remaining token budget. EOS is disallowed while a UTF-8 sequence is incomplete; the repeat mask is relaxed only if necessary to preserve legal Unicode output. On the 72 held-out examples, guarded replay reduces invalid UTF-8 from 3 to 0 and mean repeated token trigrams from 0.062151 to 0.000000, but exact answers remain 0/72. Guarding changes decoding, not learned weights or teacher-forced loss.

The measured compact report is `data/xsus-conversation-v2/comparison-report.json` and the script creates `summary.json` and full `report.json`, which includes per-record outputs and counterfactual scores. Four checkpoints and their SHA-256 identities are preserved in experiment artifacts. The session artifact is for further research, not a recommendation to deploy the replay variant.

## Next: VIII.13

Prioritize much broader, licensed multilingual pretraining material, larger tokenizer/model capacity, and higher-quality varied instruction experiences (including genuine multi-turn histories rather than simple recall). Add a new blind benchmark with semantic rubric, multiple correct answers, independent language/factual review and explicit quality gates. Investigate replay and compute budgets on the new benchmark rather than repeatedly optimizing these 72 examples. Keep public chat disconnected from these experimental weights until meaningful real generation quality is established.
