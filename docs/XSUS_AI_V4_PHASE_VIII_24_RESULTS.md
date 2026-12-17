# VIII.24 — Observed CPU results (2026-12-17)

Source commit: `18a6dfb13ba00bfff43ca8ae32a0852485409f37`. [Dedicated GitHub Actions run](https://github.com/studioxsus-lgtm/xsus-studio/actions/runs/50029172573), job 154222151706, completed successfully. Source replay verified 120 paragraphs and 629 original annotated questions against two exact upstream blobs. 124 tests passed, including 11 new alignment tests. Four fitted heads and train-only IDF, frozen policies, predictions, runtime smoke and complete summary preserved in artifact `xsus-alignment-v14` (ID 17103361939, configured 30-day retention).

Training: 7,239 sentence examples (1,077 annotated-span positives, 3,963 weak other-sentence and 2,199 human-impossible sentence negatives), 66 article groups. Three cross-fitted folds produced 2,501 answerability and 3,548 candidate-alignment records and 1,049 positive/rival pairs.

## Fresh source-article challenge (EN/FR)

| Model | Positive examples | Negative examples | Correct / wrong at raw 0.5 | Correct / wrong strict | Correct / wrong diagnostic |
|---|---:|---:|---:|---:|---:|
| Independent answerability | 457 | 629 | 339 / 156 | 2 / 1 | 13 / 3 |
| Sentence-span baseline | 457 | 1,082 | 454 / 623 | 0 / 0 | 0 / 0 |
| Alignment only | 457 | 1,082 | 388 / 351 | 0 / 0 | 25 / 13 |
| Rank augmented | 457 | 1,082 | 376 / 327 | 0 / 0 | 32 / 16 |
| Joint answerability | 457 | 1,082 | 283 / 245 | 1 / 1 | 33 / 23 |

Among 453 same-document positive/rival pairs (weak negative labels), rank-augmented and alignment-only achieved 329/453 (72.63%; ties count half) vs baseline 226/453 (49.89%). Joint ranking was 323/453 (71.30%). The strict joint threshold .90 was locked before challenge and rejected almost all cases, but accepted one genuinely human-impossible question; 121/172 such claims were wrongly accepted at raw .5. Independent answerability at raw .5 wrongly accepted 150/172 human-impossible questions. Thus the apparent ranking improvement is not robust factual verification.

## Previously inspected EN/FR and SQ regression

Joint claim raw 267 correct and 202 wrong on prior EN/FR; strict 0/0. Previous authored SQ raw 25 correct of 35 supported, 14 wrong of 105 unsupported; strict 0/0. Independent SQ answerability raw 25 correct, 4 wrong; strict 0/0. French impossible negatives are constructed rather than human-certified; SQ probes are not independently reviewed.

**Decision:** experimental only. No production activation; no source truth assertion. The next phase must attack human-impossible versus answerable questions within the same passage with contrastive question supervision and fresh independent source clusters. Numerical detail, calibration thresholds and per-kind counts are in the adjacent JSON; the complete experiment is the workflow artifact.
