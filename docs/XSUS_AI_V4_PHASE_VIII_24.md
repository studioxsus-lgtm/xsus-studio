# XSUS AI V4 — VIII.24 Independent Answerability & Proposition Alignment

## Purpose and boundaries

VIII.23's strict claim verifier abstained on all challenge proposals. This phase investigates two separate problems: whether a question is answerable from the supplied document, and whether a proposed exact span matches the question in context. The experiment is offline, CPU-only, independent of the public runtime and the other XSUS cores. It does not retrieve the web, establish facts about the world, generate an answer or promote any model to production. All outputs are review candidates.

## Data

Reuses the original article-disjoint VIII.23 training and calibration partitions (1,453 and 486 authentic human question annotations respectively). Its previously inspected challenge and 35 authored Albanian questions are **regression**, not fresh blind evidence. Negative pairs constructed from a different document or another annotated answer have weak labels. French has human answerable questions but no human impossible labels; Albanian questions are authored and not independently human-reviewed.

New challenge-only source articles from the same pinned upstream releases, excluded from all VIII.23 article groups:

| Source / language | Paragraphs | Article groups | Human QA | Answerable | Human impossible |
|---|---:|---:|---:|---:|---:|
| SQuAD v2.0 EN | 60 | 6 | 340 | 168 | 172 |
| PIAF v1.0 FR | 60 | 24 | 289 | 289 | 0 |
| Total | 120 | 30 | 629 | 457 | 172 |

The source subset was retrieved from the exact published Git blobs, conservatively topic/keyword-filtered, with original title, question ID, original answer text and character offset. Python validates the article, question and passage disjointness and exact offsets. A replay utility checks byte-identical upstream blob SHA, original passage, question label and retained span annotations. This is a new internal source-article challenge, not an official benchmark; the number of English articles is small. Human annotations establish only document-answer support. See provenance and attribution.

## Training and verification

1. Build train-only inverse document frequency and a 19-feature local sentence head. Gold-span offsets supervise positive sentences; unannotated other sentences are weak negatives, while impossible-question sentences are human-answerability negatives.
2. Three source-article-disjoint training folds. Holdout-fold features are generated using ranker weights and IDF fitted to the other two folds; constructed wrong documents are chosen within the held fold. No calibration or challenge records enter any fit.
3. Fit a separate 21-feature question/document answerability head and a 39-feature exact candidate alignment head from cross-fitted features. Train bidirectional same-document positive/rival differences to learn a contrastive ranking head; its scores are relative ranking evidence, not calibrated probabilities.
4. Refit sentence localiser with training only. Compare exact sentence-span baseline, alignment-only, rank-augmented and combined min(answerability, rank-augmented) score. Question answerability is independent of candidate text.
5. Freeze strict and diagnostic thresholds on calibration before scoring challenge data. Strict maximizes supported acceptance with zero calibration errors, including the possibility of abstaining on everything. Diagnostic permits at most 2% false acceptance of negatives on calibration, **not** a safety guarantee. Report human impossible questions separately, weak negative kinds, language, candidate ranking, coverage and wrong acceptance.
6. Persist four checksum-verified linear heads, train-only IDF, calibration grids, group split evidence, predictions, summaries and runtime consistency smoke test. Never load pickled tensors; every head shape, digest and finite array is checked. These are learned models, not synthetic success labels.

## Validation

Dedicated GitHub Actions workflow runs prior semantic/evidence regressions plus new tests, checks source replay, fits the heads, locks policies and uploads a complete experimental checkpoint. The workflow reports evidence even when model quality is insufficient; workflow completion is not approval for production. A new stronger independent human-labelled Albanian/FR dataset and a larger fresh evaluation are still needed.

No measured VIII.24 outcome is claimed here before CI execution. Workspace start failed; implementation was written via GitHub and all numerical validation depends on CI. No public runtime changes.
