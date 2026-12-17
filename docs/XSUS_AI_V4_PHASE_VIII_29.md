# VIII.29 — Advanced Multilingual Semantic Comprehension

Research only, `feature/xsus-ai-core`. VIII.28 completed all four CI runs.
This iteration adds a CPU trained latent aligner and variable-size
question/answer ranker. It does not activate a production language model.

## Source and split protocol
- QASC official train 8,134 and validation 926 source records, pinned parquet.
  Fixed benign science filters and exact connected question/fact-group
  partition yield 1,417 examples: 952 true train, 187 internal calibration,
  148 reserved official-train holdout, 130 official validation. All official
  validation groups removed from training/calibration. Both annotated facts
  are supplied, not retrieved. Correct answers and seven alternatives come
  from the source with mixed human/adversarial distractors.
- OPUS Tatoeba 6,011 selected links, 5,538 groups. Shared normalized exact
  endpoint texts connect groups across language pairs. Train links 4,297
  (EN-FR 3,884, EN-SQ 402, FR-SQ 11), calibration 1,011 and challenge 703
  (EN-FR 647, EN-SQ 56; no held FR-SQ). Other-group alternate translation
  candidates are fixed constructed distractors, not human-negative labels.
- Reuse 4,101 prior VIII.28 questions in their original train groups, 1,360
  prior calibration questions, and 1,443 known regression questions.
  Prior Albanian QA remains authored syntactic-role probes, not human MC QA.
  Exact normalized source question/passage overlap across QASC vs prior
  rejected. Exact overlap checks are not semantic deduplication.
- No Belebele use, no external pretrained LLM, no generative API.
  Source checksums and derived selection digests verified before fitting.

## Model
Word and character hashing (4,096 dimensions), train-only 80-dimensional
joint truncated SVD and 3 language-specific ridge projections to a common
latent representation. 346,880 encoder parameters, fitted from 4,297
translation links and 6,565 unlabeled prior/QASC train texts; Albanian
alignment sees 413 training endpoints. Then text-only lexical and
semantic option features (including passage-local and cross-sentence
support summaries), relative competitor features and independent linear
and 2 seeded contrastive MLP heads. No label, group, source or option index
is part of inference features. Input accepts 2–8 unique choices.

5,053 training questions (4,078 EN / 643 FR / 332 SQ), 24,020 candidate
rows, 3,327 positives, 13,789 same-question ranking pairs. Both 3,521-
parameter contrastive heads update for 120 steps, loss 1.4885 -> 0.4954
and 1.6180 -> 0.4916. Calibration uses 1,547 QA questions and 2,022
directional translation retrieval cases. Freeze all policies before
scoring held groups, reload checksummed weights and check parity.

## Held-out translation retrieval (10 choices; random expectation 10%)
| Model | Correct / 1,406 | Accuracy |
|---|---:|---:|
| Hashed lexical | 599 | 42.60% |
| Joint latent without learned maps | 975 | 69.35% |
| Learned aligned latent | 1,230 | 87.48% |

Directions are correlated: 703 distinct source links. EN-FR 1,174/1,294
(90.73%); EN-SQ 56/112 (50.00%) including SQ query 27/56 (48.21%).
No held FR-SQ direct pair test. Strict aligned retrieval 336 correct,
0 wrong accepted; other queries abstain. These are translation
identification results against constructed alternatives, not translation
generation or native language comprehension accuracy.

## QASC official validation subset, with both annotated facts supplied
| Model | Correct / 130 | Accuracy |
|---|---:|---:|
| Random expectation (8 choices) | -- | 12.50% |
| Question-only | 17 | 13.08% |
| Joint lexical | 106 | 81.54% |
| Joint semantic | 109 | 83.85% |
| Learned lexical | 122 | 93.85% |
| Learned semantic | 122 | 93.85% |
| Contrastive | 125 | 96.15% |
| Fixed ensemble | 124 | 95.38% |

Fixed ensemble strict: 95 correct and 0 wrong accepted on this subset,
35 abstained; 100 correct and 0 wrong accepted on the 148 separately
reserved official-train cases. Contrastive variant has 2 strict wrong
acceptances on that reserved split. Do not select variants on held-out
results. When fact passages are shuffled, ensemble forced choice degrades
to 9/130 (6.92%), 123 option indices change, and 1 wrong candidate remains
strictly accepted. 130/130 missing-passage requests abstain. These tests
demonstrate evidence dependence, not causal proof or factual reliability.

Prior answerable constructed-choice regression: new ensemble 480/836
(57.42%) vs VIII.28 479/836 (57.30%); SQ 21/77 vs 20/77. No usable strict
coverage on this regression. QASC is explicitly not comparable to the
VIII.28 Belebele test; it provides supporting facts and a different
number of choices. The two-hop-inspired summary features are not a
symbolic proof of fact composition.

## Decision
Research milestone implemented; no production activation. Strong improvement
over lexical translation retrieval on selected EN-FR links, limited EN-SQ
coverage, insufficient direct FR-SQ and authentic Albanian QA evidence.
High oracle-fact QASC result does not establish general intelligence,
multi-hop retrieval, safety or natural-language generation. Future work
needs independent Albanian semantic/reading annotations and explicit
retrieval/composition validation without oracle facts.

Reproduce with Python 3.12:
```sh
python -m pip install -r training/xsus/requirements-multilingual-semantic.txt
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 PYTHONHASHSEED=0 python training/xsus/multilingual_semantic_study.py --output /tmp/xsus-semantic-v19 --download
```
See data/xsus-semantic-v19/ATTRIBUTION.md and comparison-report.json.

Local CPU regression: 210 tests passed, including 18 new tests.
