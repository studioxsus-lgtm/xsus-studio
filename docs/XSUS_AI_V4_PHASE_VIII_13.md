# XSUS AI V4 — Phase VIII.13: advanced model scaling and knowledge learning experiments

**Scope:** experimental training only on `feature/xsus-ai-core`; no public inference, `main`, or other XSUS cores changed. All three pretraining models are initialized from random weights (not migrated from VIII.12), trained on CPU with no externally pretrained model or network inference. The previous checkpoint is preserved. The fourth experiment starts from the actual scaled pretraining checkpoint.

## Data and knowledge probes

The Phase VIII.11 governed corpus is rebuilt and checked against its pinned identity before expansion. All 198 previous training records and 27 legacy evaluation passages are retained. The new source contains 144 original synthetic trilingual knowledge cards in 48 distinct topics (36 training topics and 12 held-out topics), with 108 new training passages and question/answer examples and 36 new held-out passages. Training data includes the training passage and a single training question/answer for each of the 108 cards. The alternate paraphrase is not included. Held-out passages, questions and answers from the 36 evaluation cards are not inserted into the training corpus or tokenizer fitting. Examples are minimal educational explanations and explicitly fictional scenarios, not a representative general knowledge corpus; CC0 is a source declaration under the previous repository convention, not a legal or human factual audit. No external scraping, private user data or third-party model weights are used.

The builder checks byte hashes, original corpus identity, Unicode, allowed provenance, topic split isolation, unique prompts, nonidentical alternatives, multilingual balance, lexical near-duplicates and exact probe text exclusion. Fictional answers must appear as whole words/codes in their corresponding passage. These safeguards cannot rule out semantic overlap or coincidentally shared answers across topics and languages. The training questions and test paraphrases intentionally refer to the same facts in the seen-fact evaluation. The unseen-fact evaluation uses 36 withheld cards, including 15 fictional cards whose invented facts cannot be expected to be known in closed-book inference. Grounded evaluation provides the held-out passage at inference time only. Neither candidate ranking nor answer matching proves factual reasoning or autonomy.

| Measure | Phase VIII.11 corpus | Phase VIII.13 corpus |
|---|---:|---:|
| Training records | 198 | 306 |
| Training words | 4,476 | 9,489 |
| Training UTF-8 bytes | 28,738 | 60,305 |
| Records per training language | 66 | 102 |
| Legacy held-out records | 27 | 27 |
| Additional held-out records | 0 | 36 |

## Architecture and tokenizer

The weighted byte BPE implementation fits the training partition only, retains byte fallback and deterministic frequency-based merge order, and supports up to 4,096 tokens, while the actual experiment uses 355 and 1,024 tokens. Training counts repeated segments with their true frequency rather than discarding repeats. The implementation is bounded by bytes and unique segments; it rejects oversize input instead of silently truncating. For the original corpus the 355-token weighted merge table matches the previous unweighted implementation exactly. Unicode round-trip and causal-prefix tests are included.

On the new combined training corpus, the tokenizer with 355 tokens produces 40,992 tokens (excluding EOS for this comparison). The vocabulary of 1,024 produces 30,318 tokens (26.04% fewer on identical bytes). These are not unique factual words or knowledge counts. A preflight check requires each complete record and each evaluated candidate/generation budget to fit the chosen context. A first local attempt with 192 positions was stopped by its context bound; the final study uses 288 positions for every variant and tests this bound before training. No passages or test cases are dropped.

The three independent pretraining configurations share a corpus, seed 42, AdamW, 16 epochs, batch size 8, 4 CPU threads and learning rate 0.0015. The small355 and small1024 models both use width 64, four heads, four layers, and feed-forward width 128. The scaled1024 model uses width 128, eight heads, six layers and feed-forward width 512. The 1,024-token small/large comparison uses the identical dataset, vocabulary, sequence order, and optimizer update count (not equal FLOPs). Comparing 355 vs 1,024 changes the embedding count as well as tokenizer token count, so held-out bits per UTF-8 byte is the primary language-model metric rather than raw token perplexity. The three models start from scratch because architecture and tokenizer have changed.

The fourth experiment loads the scaled checkpoint after verifying the checkpoint SHA-256, canonical dataset/evaluation identity, exact training report, vocabulary/configuration, matching finite tensor shapes, and tied embedding weights. It performs another 12 epochs with final answer-only supervision on 216 cases (closed-book and passage-provided training questions from the 108 training cards), and 30% language-model replay loss using only the training partition. Its additional work is not an equal-compute ablation. The probe paraphrases and evaluation cards remain excluded. No evaluation-score checkpoint selection or production promotion occurs.

## Reproduction

```sh
python -m pip install -r training/xsus/requirements.txt --index-url https://download.pytorch.org/whl/cpu
python -m unittest discover -s training/xsus -p 'test_*.py' -v
python training/xsus/scale_knowledge.py --output artifacts/xsus-knowledge-v3 --epochs 16 --threads 4
```

A completed three-model experiment may be extended with `--extend-study` only after verifying its scaled parent checkpoint. The dedicated workflow `XSUS AI Knowledge Scaling CPU` runs the new tests and actual training, then uploads all checkpoint files and reports (30-day artifact retention). Previous CI remains intact. Data outputs remain in the experimental branch.

## Measured local experiment (2026-12-15)

Actual CPU training completed with PyTorch 2.10.0+cpu. The local suite passed **44/44 tests**. Each checkpoint was saved and its SHA-256 verified against the complete evaluation report. The compact measurements and selected generation examples are in `data/xsus-knowledge-v3/comparison-report.json`. The full report preserves every probe and the four checkpoint identities.

| Variant | Parameters | Updates (this run) | Held-out bits/byte ↓ | Seen preferred /108 | Seen free exact /108 | Unseen closed exact /36 | Unseen grounded exact /36 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Small, 355 tokens | 174,336 | 624 | 3.2311 | 77 | 0 | 0 | 0 |
| Small, 1,024 tokens | 217,152 | 624 | 2.8204 | 83 | 0 | 0 | 0 |
| Scaled, 1,024 tokens | 1,355,136 | 624 | 2.8995 | 80 | 0 | 0 | 0 |
| Scaled + answer tuning | 1,355,136 | 324 additional | 3.0433 | 99 | 3 | 0 | 0 |

The larger tokenizer improves held-out byte-normalized loss on the small model. The scaled architecture is approximately 6.24 times larger than the small wide-tokenizer model but achieves worse held-out loss at this update budget. Answer tuning improves trained-fact preference from 80/108 to 99/108, with only 3/108 exact free answers (0/36 SQ, 2/36 EN, 1/36 FR); two of the exact answers are translations of the same fictional fact. It increases held-out bits/byte from 2.8995 to 3.0433 and does not improve unseen free answer accuracy. Held-out candidate preference for the tuned model is 13/36 closed-book and 14/36 grounded, not evidence of general knowledge or reliable passage use. The unseen probes are a mix of educational and fictional content; the latter cannot be recovered in closed-book without evidence.

These are one-seed synthetic microcorpus results, not statistically established superiority, not independent human evaluations and not proof of multilingual comprehension. Local training and checkpoint verification do not imply GitHub CI or Render deployment succeeded. No checkpoint is promoted, no inference route or public chat implementation is changed, and the previous production model is not replaced. The next experiment should increase genuinely independent rights-documented language data and QA variety, allocate larger compute/longer training, and test cross-language transfer and passage-grounded generation separately rather than assume scaling alone solves the problem.
