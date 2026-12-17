# VIII.28 — General Natural-Language Evidence Intelligence

Research only, branch `feature/xsus-ai-core`; no public runtime change.
The goal is an independent text-grounded reading-comprehension audit, not a
claim of general intelligence, autonomous QA or production readiness.

## Implementation and protocol
- Derive four choices per question from the pre-existing SQuAD/PIAF spans and
  Albanian UD role annotations. Actual human impossible cases or authored
  absent roles have no correct option. The three distractors are weak
  constructed negatives, not independently annotated as incorrect.
- Group-separated 3-fold cross-fit: 4,101 train questions, 16,404 candidate
  rows, 2,375 positive choices, 7,125 same-question contrastive ranking pairs.
  1,360 calibration questions; 1,443 old challenge questions are regression.
- Learn a sentence relevance head, linear ranker and two independently seeded
  150-to-32-to-1 MLP rankers (4,865 parameters each, 140 optimization updates).
  Combine unary and pairwise objectives. Numerical train losses improve
  1.6803 -> 0.6659 and 1.4159 -> 0.6485. No benchmark training/calibration.
  The reused localization trace's impossible-sentence counts combine human
  impossible questions with authored Albanian absent-role questions.
- Inference uses only question, supplied passage, and option text; relative
  candidate features do not read IDs, gold labels, metadata or position.
  Candidate evidence windows have exact character offsets, not proof.
- Lock strict/diagnostic thresholds on the prior calibration split; checksum
  and reload weights before independent benchmark evaluation. The strict
  ensemble threshold is 1.01, meaning it abstains for every input.
- Official Belebele pinned test-only source, 900 original records per
  language. Benign-topic selection made before model scoring: 271 parallel
  questions / 149 passage groups / 813 items, no exact normalized passage or
  question overlap with train/calibration. Not the official full score, and
  parallel translations are correlated. No raw benchmark text in repository.
- Runtime returns review-only or abstain, never a generated answer or truth
  certification. All 813 missing-passage requests abstained.

## Actual independent held-out forced-choice results
| Method | Correct / 813 | Accuracy |
|---|---:|---:|
| Uniform random expectation | — | 25.00% |
| Question-only lexical | 172 | 21.16% |
| Document lexical | 223 | 27.43% |
| Local lexical | 275 | 33.83% |
| Sentence ranker + joint overlap | 281 | 34.56% |
| Learned linear | 260 | 31.98% |
| Contrastive MLP | 247 | 30.38% |
| Fixed ensemble | 261 | 32.10% |

Fixed ensemble: EN 90/271 (33.21%), FR 79/271 (29.15%),
SQ 92/271 (33.95%). Only 26/271 parallel questions all correct.
Shuffling passages across groups lowers ensemble forced accuracy to
201/813 (24.72%), changing 596 predicted option indices. The question-only
baseline is unchanged. This tests passage dependence, not causal proof or
a new human-negative dataset. Strict ensemble reviews: 0 correct, 0 wrong,
813 abstentions. Diagnostic: 1 correct, 0 wrong; no usable coverage.
Joint lexical ranker strict: 2 correct, 1 wrong; not a safe replacement.
The learned model underperforms the simpler joint ranker on the independent
test; 479/836 (57.30%) forced correct on old answerable constructed question
regression does not transfer sufficiently. Old human-span regression window
containment: ensemble 666/759; 456 with both correct option and containment.
Belebele provides no annotated evidence offsets; no localization-accuracy
claim for it.

## Decision
Research milestone completed, quality gate not passed. Do not select or tune
the model using this test-only benchmark, enable runtime, or merge into main.
Future work needs genuinely annotated in-domain wrong choices and independent
multilingual reading training/calibration sets (particularly Albanian),
then a separately reserved evaluation. The existing benchmark remains a
locked diagnostic, not a source of labels for optimization. All weights,
thresholds, checksummed metadata and offset-only diagnostic outputs retained
as experimental artifacts.

Reproduce on Python 3.12 with `training/xsus/requirements-semantic.txt`:
```sh
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 PYTHONHASHSEED=0 python training/xsus/natural_evidence_study.py --output /tmp/xsus-natural-v18 --download
```
See `data/xsus-natural-v18/comparison-report.json` and source attribution.

Local CPU regression: 192 tests passed, including 18 new tests.
