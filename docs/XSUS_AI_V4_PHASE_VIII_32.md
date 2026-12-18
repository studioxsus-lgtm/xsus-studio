# VIII.32 — Autonomous Intermediate Reasoning & Proof Generation

Research only, feature/xsus-ai-core. VIII.31 dedicated Multi-Hop Evidence CPU,
XSUS AI Tests and Scale Training CPU passed; API CI had one failure in
pre-existing Hyper concurrent-recovery lock safety v3.5.0 (7503 passed,
3 skipped). No changes to Hyper, Future, other modules, serving or main.

## Mapped independent source
- ProofWriter V2020.12.3 OWA depth-3 train and depth-5 dev/test, pinned
  parquet mirror; SHA-256 verified against content OIDs. Official mirror
  row counts 4,816 train, 482 dev and 948 test. Fixed hash selection before
  evaluation and exact sentence-set theory deduplication (not semantic
  deduplication). Each family contributes 150 / 40 / 100 theories.
- 600 train theories, 8,642 train queries restricted to QDep <=3;
  160 calibration theories / 3,448 queries; 400 held test theories /
  8,506 queries (2,400 true, 2,400 false, 3,706 unknown). Proofable held
  queries include 1,600 at depth 4 or 5. Synthetic controlled language;
  no old benchmark fitted, no pretrained LLM or generation API.
- Own controlled-English compiler handles explicit negation, singular and
  plural verb forms, two-word entities, universal conjunction rules,
  variable binding, multi-premise conditions. Train source grammar was
  inspected; no challenge label used to select grammar or ranker.
  Formal representation independently checked as an audit, never passed
  to search. OWA source body "~" denotes hard negative evidence here.

## Design
1. Compile source text into finite Horn rules and facts, ground single
   variable over source constants. Exact monotone closure and reverse
   dependency goal cone, no use of absence as negative evidence.
2. Generate proof DAG with source sentence IDs, substitutions, explicit
   premises and conclusions. No source proof annotations. Verify by
   replaying every step against independently compiled source text,
   rejecting fake facts, wrong bindings, acyclic-order violations,
   unrelated nodes and wrong root/polarity.
3. For false, generate proof of the explicit opposite. For unknown,
   certify closure under relevant grounded rules; incomplete search
   abstains. If both proven, expose conditional conflict. Public research
   entry point reason() only returns a conditional verified result.
4. Train priority head from 2,400 self-generated <=3-depth proofs, 620
   ranking states, 1,302 rule candidates (620 selected positives).
   Features concern rule/goal overlap, reverse graph distance and
   available premises, no source labels. Alternate proof paths can be
   valid; priority training labels are preference labels. Checksummed
   numeric weights reloaded before evaluation.
5. Fixed application budget 12 for FIFO, goal-cone and goal+learned
   priority. Exact closure unbounded within finite source limits.
   All policies frozen before held scoring.

## Selected held test results (8,506 questions)
| Metric | Exact | FIFO 12 | Goal cone 12 | Goal+learned 12 |
|---|---:|---:|---:|---:|
| Certified correct | 8506 | 7604 | 8502 | 8502 |
| Certified wrong | 0 | 0 | 0 | 0 |
| Incomplete (abstain) | 0 | 902 | 4 | 4 |
| Valid correct proof among 4800 proofable questions | 4800 | 4683 | 4800 | 4800 |
| Valid proof at depth 4–5 / 1600 | 1600 | 1524 | 1600 | 1600 |
| Mean rule applications | 8.8079 | 8.5881 | 1.8818 | 1.8818 |

Exact closure certified all 3,448 calibration questions. All 4,800 held
proof root-polarity tampering controls rejected by independent checker.
No malformed/unverified proofs generated in the selected held set.
Goal cone requires ~78.63% fewer rule applications on average than exact
full search, NOT measured wall-clock speedup; learned ordering did not
outperform the goal heuristic on these metrics. Four bounded searches
correctly remain incomplete despite finding available proof evidence.

## Promotion outcome
Research milestone completed: autonomous intermediate proof construction
works for this constrained artificial rule language, with explicit
conditional validity. No proof of the factual truth of input premises;
no open-prose reasoning, no new Albanian/French grammar or retrieval,
no unrestricted text generation. Not comparable directly with VIII.31
EntailmentBank (different task and supplied information). No activation
in production. Next: semantic formalization of natural EN/SQ/FR
statements with proof-preserving translation and out-of-grammar
abstention, evaluated on fresh independent data.

## Reproduce
Python 3.12; install training/xsus/requirements-multilingual-semantic.txt.
```sh
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 PYTHONHASHSEED=0 python training/xsus/proof_generation_study.py --output artifacts/xsus-proof-generation-v22 --download
```
Artifacts include hashed proof graphs, priority weights, immutable source
inventory and numerical results. Source texts not redistributed.

Local regression: 274 passed, including 33 new unit tests. Same training,
metrics and hashed predictions in two local runs; second run corrected
formal OWA ~ notation in the independent parser audit (400/400 held fact
and rule inventories and 8,506/8,506 query representations match).
