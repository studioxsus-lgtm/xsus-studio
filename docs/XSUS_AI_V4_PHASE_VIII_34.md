# XSUS AI V4 — VIII.34 Deep Compositional Reasoning

## Scope
Independent research on `feature/xsus-ai-core`; no external language model,
translation service, production routing, main, XSUS AI production runtime,
Hyper XSUS Core, Future XSUS Core or App Build Engine changes. Experimental
symbolic reasoning only. Reuses the VIII.33 controlled-language lexical
compiler through an opt-in variable-symbol parameter; the existing public
VIII.33 contract still permits exactly X/Y, and its report reproduces unchanged.

## Implementation
- Controlled EN/SQ/FR single-language and sentence-level mixed theories.
  Four explicit rule variables X/Y/Z/W; up to 8 conjunctive antecedents,
  range-restricted heads, multiple independent bindings, repeated variables,
  constants, reversed and explicitly negative relations. Recursive/transitive
  rules and cycles are permitted, but cannot establish their own evidence.
- Fully parenthesized nested ground queries with homogeneous AND/OR groups
  (2–8 children) and explicit signed atomic literals. Operator scope must be
  unambiguous: mixed AND/OR groups need nested parentheses. No implicit
  precedence, quantification in queries, arbitrary natural language or
  general named-entity resolution. Query signs are four-valued conditional
  support: true, false, unknown, conflict. Positive AND requires every child;
  negative AND requires any child. Positive OR requires any child; negative
  OR requires every child. Conflicts do not cause logical explosion; missing
  evidence is not false.
- Delta-driven semi-naive relational joins: at least one premise is newly
  available in each round; predicate/sign/subject/object/pair indexes and
  candidate-count ordering avoid full domain Cartesian grounding. Deterministic
  first-round provenance per derived atom; complete source-indexed DAG,
  not a globally minimal single proof.
- Independent certificate verifier reparses original input, validates source
  facts, exact variable bindings, grounded rules and topological provenance
  of every atom, then checks closure using sequential natural joins over the
  certified atom set (no reuse of the solver index or delta/pivot logic).
  Because every supplied atom is derived and all rule consequences are present,
  the certificate represents the least fixed point. Each query-tree node's
  support is independently recomputed. Source/formal hashes bind certificates
  to input and structure. Does not verify truth of assumptions.
- Fail closed on ambiguous grammar, unbound variables, malformed or incomplete
  certificate, unsupported input or work limits. Bounds: 128 sentences,
  48 entities, 8 premises, 4,096 closure/proof nodes, 128 inference rounds,
  2,000,000 charged work units per solver/verifier, 65,536 intermediate
  verifier join bindings, 63 query nodes and nesting depth 8 (root depth 0).
  No wall-clock performance guarantee; bounded work and explicit abstention.

## Reproducible fresh contract evaluation
Seed 834012: 640 unique original synthetic formal graph worlds, eight graph
motifs (80 each) and four equally represented result labels (160 each).
The benchmark generates formal source graphs first, renders them separately
using the authored VIII.33 evaluation lexicon (not prior scenarios), and
uses a Cartesian-grounding reference oracle with repeated set closure
(1,793,280 grounded rule instances across the graph worlds). Compiled IR,
complete closure, label, independently verified DAG and query evidence
must all agree. Four parallel renderings per world are not independent worlds.
No training or fitting. A distinct 240-world generated nested-query suite
uses arbitrary signed leaf states and De Morgan duals, with depth up to 6.

| Metric | Result |
|---|---:|
| Exact IR/closure/label: EN/SQ/FR/mixed | 640/640 each |
| Total parallel graph outcomes | 2,560/2,560 |
| Identical IR/DAG/query evidence across four versions | 640/640 worlds |
| Certificates with four-variable proof steps | 2,080 |
| Certificates with >=2 derivation rounds | 640 |
| Derived atoms across modes | 7,040 |
| Nested base/dual queries (240 worlds × 4 modes × 2) | 1,920/1,920 |
| Full AND/OR truth-table checks (16 pairs × 2 operators × 3 languages) | 96/96 |
| Authored malformed/out-of-scope controls rejected | 26/26 |
| Certificate mutations rejected | 5,660/5,660 |

Sparse stress: 40 entities, 39 edges, 37 length-three derived paths, exact
closure 76 atoms, independently verified. One four-variable rule has
2,560,000 possible unrestricted Cartesian assignments; the solver charges
696 indexed-join work units on this sparse graph. These are distinct
operation-count metrics, not directly comparable elapsed-time measurements
or a claimed speedup. Low solver and verifier budgets both abstain.

Generated cases and authored reject controls are reproducible contract tests,
not authentic unrestricted human-language data or an untouched external
holdout. The deep suite runs after implementation, with no neural training,
human factuality/fluency evaluation, or production-ready claims.

## Reproduce

```sh
python -S -m unittest discover -s training/xsus -p 'test_compositional.py' -v
PYTHONHASHSEED=0 python training/xsus/compositional_study.py --output artifacts/xsus-compositional-v24
cmp data/xsus-compositional-v24/comparison-report.json artifacts/xsus-compositional-v24/comparison-report.json
```

The report and representative certificates are retained as reproducible
experimental evidence, not deployed weights.
