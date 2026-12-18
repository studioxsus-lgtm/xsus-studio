# VIII.30 — Autonomous Evidence Retrieval (closed collection)

Research only, feature/xsus-ai-core. VIII.29 CI completed 4/4 successfully
on commit 0de1e0d74ffd14636e1a2083890babf2b4acfa85. No changes to application
runtime, model serving, main or the independent XSUS cores.

## Design and protocol
- Verified original pinned QASC source checksums and immutable group split:
  952 train, 187 calibration, 148 reserved official-train, 130 official
  validation. No old benchmark data used. No new external pretrained model.
- Freeze VIII.29 encoder and QA heads. Learn a 4,096-dimensional hashed IDF
  and logistic ranker on 20 symmetric pair features (4,157 saved numerical
  parameters, including statistics) from train only, using 49,335 pairs,
  including 759 source-annotated positives. 79.73% of train queries have
  both annotated facts in the generated candidate pairs. Negatives are
  potentially valid alternate evidence, not independently verified negatives.
- Closed shared collection: 1,076 deduplicated training facts; calibration
  adds unlabelled calibration facts; each held partition has its own bank
  with train, calibration and its unlabelled facts. This is intentionally
  less difficult than full-corpus/open-web retrieval; held questions and
  annotated per-query pairs are never inputs to fitting.
- A candidate search over the question and all eight choices independently
  retrieves facts, then scores unordered distinct fact pairs with lexical,
  latent alignment and shared-term bridge cues. The best ranked pair is
  passed to the frozen VIII.29 QA head. The heuristic and question-only
  lexical baselines use the same bank. The learned pair is fixed before
  evaluation; no selection on held results.
- Calibrate strict joint pair-and-answer acceptance on only the 187
  calibration examples and 187 diagnostic gold-removal controls. Threshold
  is strictly greater than the greatest observed unsupported score. Serialize
  and reload checksummed weights with dtype/shape verification.

## Results (counts; each row is a different measurement)
| Metric | Calibration /187 | Reserved train /148 | Official validation /130 |
|---|---:|---:|---:|
| Both gold facts in shortlist | 135 | 105 | 109 |
| Exact pair, top 5 learned | 43 | 45 | 52 |
| Exact pair, lexical top 2 | 9 | 7 | 14 |
| Exact pair, heuristic top 1 | 20 | 23 | 22 |
| Exact pair, learned top 1 | 12 | 13 | 16 |
| Forced answer correct, learned pair | 55 | 38 | 33 |
| Both annotated facts and correct answer | 10 | 13 | 16 |
| Strict correct supported | 0 | 0 | 1 |
| Strict unsupported | 0 | 1 | 0 |
| Strict abstained | 187 | 147 | 129 |

On the same official validation questions, VIII.29 with oracle facts had
124/130 forced correct vs 33/130 without per-question oracle facts here.
The new model does not outperform the fixed heuristic in exact pair
retrieval. Gold-removal controls accept zero in all three splits, but a
correct forced option is still produced in 26/148 and 18/130 held queries;
this is not independently annotated unanswerability. One unsupported
acceptance remains on the reserved-train split, despite zero calibration
errors. Exact fact matching is not a proof of entailment or truth.

## Promotion outcome: BLOCKED
This experiment reveals retrieval and ranking as the main bottleneck.
Do not activate the research checkpoint in production. No authentic Albanian
QA evaluation or new French/Albanian retrieval capability is demonstrated;
the retrieval study is English-only. Next work should build better candidate
conditioned multi-hop retrieval on independent training data, validate
evidence paths and acquire new independent multilingual evaluation sets.
Do not tune on the already observed held-out examples.

## Reproduction
Install training/xsus/requirements-multilingual-semantic.txt on Python 3.12.
The previous VIII.29 checkpoint is reused, or can be recreated using that
phase's study.
```sh
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 PYTHONHASHSEED=0 python training/xsus/evidence_retrieval_study.py --parent artifacts/xsus-semantic-v19 --output artifacts/xsus-retrieval-v20 --download
```
Artifacts include locked policy, retriever weights, prediction IDs and
numeric metrics, no raw new QASC text. Summary replay matched on both runs.

Local CPU regression: 222 tests passed, including 12 new tests.
