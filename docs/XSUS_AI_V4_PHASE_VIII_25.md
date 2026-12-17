# XSUS AI V4 — VIII.25 Advanced Contrastive Answerability Intelligence

## Scope and motivation

VIII.24 accepted 150/172 genuine human-impossible questions at raw threshold .5 on a fresh English challenge despite good discrimination of constructed wrong-document examples. The new objective is **same-passage human answerability**, not easy document mismatch. All work remains offline, isolated in feature/xsus-ai-core, no activation in the public runtime, external model API, pretrained weight or other core changes.

## Pinned dataset

Obtained official SQuAD v2.0 train release from commit eee5fdbf62f8613a7812b03419e6b29617b74fd1, 42,123,633 bytes, verified Git blob 312f804dbf85888fdce3299eaa58d6ec3f0bb6b7 against the source repository metadata. Original full file has 442 article groups and 130,319 original QA annotations; only a conservative selected subset is kept. Exact deterministic extraction replay passed. Licensed CC BY-SA 4.0 (see attribution), original context, questions, IDs and source answer/plausible answer offsets retained. Previously selected English article titles, question IDs and normalized passages from VIII.23 and VIII.24 excluded. Every retained paragraph has balanced classes, 2–3 originally human answerable questions and 2–3 originally human impossible questions.

| Split | New article groups | Paragraphs | Human answerable | Human impossible | Same-passage positive/negative pairs |
|---|---:|---:|---:|---:|---:|
| Train | 75 | 525 | 1,563 | 1,563 | 4,665 |
| Calibration | 25 | 175 | 515 | 515 | 1,525 |
| New challenge | 26 | 182 | 543 | 543 | 1,623 |
| Total | 126 | 882 | 2,621 | 2,621 | 7,813 |

This is a new **internal article-isolated English challenge** from the same original SQuAD collection family, not an official SQuAD benchmark and not a different annotator population. No constructed wrong-document or candidate-answer label enters the new independent answerability training. French and Albanian are earlier diagnostic regression only, no new independently human-labelled impossible questions in either language. Runtime prototype explicitly abstains outside English.

## Learned architecture

- Recreate VIII.24's prior heads on their original old train/calibration only, frozen as a reference. New conventional baseline and rich models train on the new human-only training split with the same three disjoint article folds.
- Refit the 19-feature weak sentence-localisation ranker with 16,006 sentence training examples (1,547 annotated positives, 6,277 weak other-sentence and 8,182 human-impossible sentence negatives). IDF, local sentence weights and text bank are train-only for each fold. Downstream feature rows come from out-of-fold sentence rankers; full ranker refitted on new train only.
- Rich 58-feature candidate-independent question/document classifier extends prior 21 features with stem support, weighted coverage and residual terms, entity/number, presupposition/answer-type and sentence-agreement signals. These are lexical heuristics, not semantic proof.
- Seven new persisted heads: one sentence head; simple and rich pointwise linear models; question-only sparse model (diagnostic artifact baseline); sparse context contrast model fitted using unary and symmetric weighted same-passage differences; two 58→32→1 shared-logit MLPs. Each MLP has 1,921 trainable weights/biases and was trained 180 full-batch Adam updates with a unary binary logistic loss and explicit same-passage pairwise logistic loss. Seeds 825 and 1825, total losses 1.39845→0.80587 and 1.44197→0.80885 respectively; pair losses .69826→.32169 and .72290→.32488. Fixed ensemble averages sparse contrast and MLP ensemble, no test-selected weights.
- Compare genuine impossible questions directly, report ranking over 1,623 positive/negative pairs (correlated), plus pre-specified high lexical overlap subset (203 pairs). No gold offsets, candidate answer or source ID as independent answerability feature.
- Compare previous joint and new joint extractive claim scoring, using frozen previous candidate alignment head and the new answerability ensemble. Claims include human-impossible plausible spans, same-document rivals and wrong-document weak negatives; do not confuse those with new human question labels.
- Strict zero false acceptance on calibration, diagnostic maximum 2% negative acceptance on calibration, extra conservative threshold max(strict, eligible-negative maximum + .015). This margin is a heuristic, not group conformal or statistical guarantee. Group counts reported. All policies persisted before evaluating challenge; no challenge-driven fit or threshold change.

## Observed local results: new English human answerability challenge

543 true answerable and 543 human-impossible questions. Counts are true/false accepted.

| Variant | ROC AUC | Raw threshold .5 | Strict | Diagnostic | Same-passage pair accuracy |
|---|---:|---:|---:|---:|---:|
| VIII.24 frozen reference | .5560 | 479 / 443 | 0 / 0 | 9 / 6 | 57.18% |
| Human-only base logistic | .5739 | 256 / 184 | 0 / 0 | 0 / 0 | 58.35% |
| Rich pointwise | .6477 | 353 / 234 | 2 / 0 | 38 / 23 | 64.39% |
| Question-only sparse | .5592 | 264 / 212 | 0 / 0 | 14 / 9 | 55.27% |
| Sparse contrast | .5959 | 297 / 221 | 0 / 0 | 6 / 6 | 59.33% |
| Pair MLP ensemble | .6186 | 315 / 222 | 1 / 2 | 8 / 4 | 61.68% |
| Fixed contrast ensemble | .6414 | 312 / 206 | 0 / 0 | 13 / 3 | 64.45% |

The fixed ensemble reduces raw impossible acceptance (443→206) but also reduces true answerable acceptance (479→312). Its pair accuracy is 64.45% vs 57.18% for prior, while the hard subset improves only 140/203→141/203. Rich pointwise gives the best AUC in this observed challenge; no model selected for production based on challenge inspection. The strict pair MLP wrongly accepted two; the conservative margin still accepted one. The rich pointwise strict accepts just 2/543 (zero wrong), others largely abstain. Strict and conservative decisions are not usable for broad coverage.

In the new claim challenge, previous joint raw accepted 413 correct / 504 wrong; new joint raw 264 correct / 280 wrong. Both strict abstain on every claim. On earlier authored SQ regression the new fixed ensemble raw accepts 23/35 positive and 16/70 unsupported (includes weak constructed negatives), strict accepts none; earlier reference has better discrimination. No bilingual readiness claim.

**Decision:** experimental only. No production promotion. Continue with grounded query–relation token alignment, stronger same-document human negative training and genuinely independent multilingual labels; avoid tuning to this inspected challenge. The local checkpoint, deterministic replay, model hashes, exact locked policies, full predictions and report are preserved separately. Detailed compact results in data/xsus-contrast-v15/comparison-report.json.
