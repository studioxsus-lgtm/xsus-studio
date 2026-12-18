# VIII.31 — Advanced Multi-Hop Reasoning & Evidence Verification

Research only, feature/xsus-ai-core. VIII.30 final commit
a7fd540ba207ef2e7018973f39f480b36f849bbf completed all five CI workflows.

## Independent source and split protocol
- EntailmentBank Task 2 public dataset v2, pinned official AllenAI revision
  daac2fdb7ab52ec3ef8f2953f59288c1edd7c2f0. Validate 1,313 official train,
  187 dev and 340 test rows with length, SHA-256 and Git blob SHA-1.
- Restrict to benign science, multi-step proof depth >=2, valid source DAGs,
  bounded and unique candidate fact text. Selected 508 train, 78 calibration
  and 151 challenge proof trees (1,971 / 317 / 594 annotated steps).
  Each challenge source ID is distinct, but individual background facts
  may be shared. Remove exact question, hypothesis, source ID and full
  step-signature overlap across split boundaries in priority challenge,
  calibration, train order. Also remove 597 prior selected QASC held
  question/fact normalized strings if present in new training features;
  use those strings only for exclusion. No semantic deduplication claim,
  no Belebele loaded or fitted. Frozen VIII.29 encoder, not external LLM.
- Learn a leaf ranker with 14 text-only features and step verifier with
  24 symmetric features. Lexical coverage, frozen latent similarity,
  premise-pair overlap and contribution signals. Train on 12,486 leaves
  (2,590 source positives) and 7,880 step candidates (1,971 source steps,
  1,971 premise swaps, 1,971 claim swaps, 1,967 missing-premise negatives).
  The negatives are constructed, possibly supporting the same conclusion
  alternatively. No gold label or ID is a feature.
- Verify proposed steps in topological order: premises must be known,
  no duplicated premise, reused target, dangling intermediate, cycle or
  wrong hypothesis root. The proposed proof is scored by its weakest step.
  Actual evaluation constructs its feature bank solely from supplied
  facts and the candidate proof, not annotations outside that proposal.
  Train and calibration precede held scoring. Two numeric checkpoints
  checksummed and reloaded before evaluation; no unsafe pickle.

## New independent held-out test (151 eligible source trees)
| Measurement | Fixed baseline | Trained VIII.31 |
|---|---:|---:|
| Mean evidence leaf recall@5 | 47.43% | 57.82% |
| Mean evidence leaf recall@10 | 69.79% | 76.33% |
| Mean leaf average precision | 59.47% | 67.52% |
| Exact top-k leaf set, k=gold count (oracle-size diagnostic) | 3/151 | 10/151 |
| Step candidate separation ROC-AUC | 0.8497 | 0.9373 |
| Step candidate average precision | 0.6523 | 0.8328 |
| Gold proof strictly outranks every structurally valid corrupted alternative | 55/151 | 98/151 |
These are retrieval and ranking measurements on question-specific supplied
collections, given hypothesis and proposed intermediate steps, NOT accuracy
on open-domain QA, general logical validity, or autonomous proof generation.
No direct accuracy comparison to VIII.30 QASC: different source and task.

## Verification calibration and negative controls
On dev, lock threshold 0.9681360125541688 strictly above maximum valid
corruption score; 4/78 source trees pass and 0/234 valid corruptions pass.
On test, 302/302 structural corruptions (cycles/no-root) rejected.
All 453 structurally valid constructed corruptions abstained, but so did
151/151 source trees. Zero accepted is zero usable strict coverage, NOT
proof of perfect reliability. No post-test threshold change. Valid
corruptions are not independent human-annotated logical negatives.
The public review function returns only review-only/abstain and never
claims source truth, generated answer or production readiness.

## Decision
Research milestone completed: learned candidate ranking improves, but
promotion BLOCKED. Independent English evidence and given intermediate
steps only; no authentic Albanian/French multi-hop assessment here.
Next: train a candidate intermediate composer and evidence-path search on
fresh datasets, calibrate coverage and verification independently, and
test on new held evidence. Do not tune on observed VIII.31 holdout.

## Reproduction
Use Python 3.12 and training/xsus/requirements-multilingual-semantic.txt.
From frozen VIII.29 artifact:
```sh
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 PYTHONHASHSEED=0 python training/xsus/multihop_study.py --parent artifacts/xsus-semantic-v19 --output artifacts/xsus-multihop-v21 --download
```
Original new source text is not in checkpoint; only audit, hashed model
weights, proposal IDs and numerical experiment predictions. Two local
replays produce identical summary metrics and policy.

Local CPU regression: 241 tests passed, including 19 new tests. The minimal
CPU environment skips only the scientific test class; dedicated workflow
installs all dependencies and executes them.
