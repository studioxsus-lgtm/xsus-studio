# XSUS AI V4 — VIII.35 Quantified & Constraint Reasoning Intelligence

## Scope and language contract

Independent experimental XSUS AI research on `feature/xsus-ai-core`.
No external model, translation API, training or production routing.
No changes to main, existing AI runtime, Hyper XSUS Core, Future XSUS
Core, App Build Engine or earlier reasoning implementations. The new
module composes VIII.34's certified Horn closure without rewriting it.

Explicit caller-supplied finite domain of 1–48 distinct symbolic entity
identifiers is mandatory; every source and query constant must belong
to it. NFC canonicalizes composed Unicode but does not guess aliases.
The domain is an assumption, not a claim that the real world is closed.
An additional member lacking evidence can turn a universal result into
unknown. Duplicate names, free variables, shadowed or vacuous binders,
unsupported syntax, undeclared constants and ambiguous operator scope
are rejected. One supplied ground fact is required by the source engine.

Supported controlled query forms (grouping and variable scope explicit):

| Meaning | EN | SQ | FR |
|---|---|---|---|
| Universal | Every X: … | Për çdo X: … | Pour tout X: … |
| Existential | Exists X: … | Ekziston X: … | Il existe X: … |
| Lower bound | At least 2 X: … | Të paktën 2 X: … | Au moins 2 X: … |
| Upper bound | At most 2 X: … | Jo më shumë se 2 X: … | Au plus 2 X: … |
| Exact count | Exactly 2 X: … | Pikërisht 2 X: … | Exactement 2 X: … |

Each quantifier or AND/OR group is parenthesized; thresholds are
integers 0–48. Signed unary/binary atoms, nested X/Y/Z/W binders and
symbolic equality/inequality constraints are supported. Equality means
same canonical identifier, not verified real-world entity identity.
Mixed-language source statements are allowed in auto mode; each
query is a single controlled language. The query language may differ
from source sentences. No general arithmetic, optimization, first-order
satisfiability solver, function symbols, arbitrary quantifiers in Horn
rule bodies, or unrestricted natural-language comprehension.

## Correctness contract

Every expression has independent support signs (positive, negative):
true, false, unknown, conflict. Absence of evidence is not negation.
All/exists combine the signs of each declared member. Let N be population
size, P the set of members supporting the body, and M the set opposing it.

- At least k: positive if |P| >= k, negative if |M| > N-k.
- At most k: positive if |M| >= N-k, negative if |P| > k.
- Exactly k: conjunction of those two constraints (positive if both
  positive, negative if either negative). Contradictory witnesses may
  yield conflict; unknown members are not silently counted as false.
- The certificate records positive, negative, conflicting and unknown
  witness counts, and a complete branch for every declared-domain member.

The existing VIII.34 source compiler, indexed fixed-point inference and
independent DAG/closure verifier are called on the first *supplied
source fact* as a neutral ground-query anchor; it does not restrict
closure to that fact. Source rules are range restricted: each head
variable must appear in a body atom. Thus no new atoms can introduce a
declared-only identifier not occurring in the source theory; by induction
the source closure is correct for the declared population. These entities
still participate in the quantified query, with absent predicates unknown.

The new verifier reparses both inputs and population, independently
replays the nested source DAG/closure, and checks every query evidence
node, witness identity, binding, symbolic equality, cardinality count,
support sign and label. It computes query set-based conditions separately
from inference, rather than calling the query evaluator. The formal hash
binds canonical facts/rules/domain/query; input hash binds original text,
domain order and language. Domain permutations preserve formal meaning
but cannot replay the same input-bound certificate. No source factuality
claim is made. Failure is closed; no label is returned for incomplete
inference or verification.

Bounds inherited from VIII.34 for source rules (4 variables, 8 premises,
128 statements, 4,096 closure nodes, 2,000,000 work units etc.). Query
AST <=63 nodes, depth <=8, <=8 children per Boolean group, <=8,192
fully evaluated evidence nodes per solver and verifier; source and
query budgets are separately enforced.

## Fresh reproducible experiment

Seed 835019, 480 distinct original synthetic worlds, 8 families × 60.
New formal source graphs include universal/existential, cardinality,
nested scope, equality, mixed constraints and four-binder queries over
four-variable derived paths. 3–5 declared entities per world, mixed
positive/negative/unknown/conflicting facts (natural label distribution:
171 true, 193 false, 51 unknown, 65 conflict). Four language renderings per
world reuse authored lexical tables, but not earlier graph scenarios.
No model training/selection. The gold oracle exhaustively grounds formal
rules over the declared population, and evaluates cardinality via explicit
enumeration of all k-subsets (positive witness subset / negative blocker
of every subset), rather than runtime count formulas. Each inference must
match source-indexed formal IR, complete closure, full evidence tree and
label, and pass the independent verifier.

| Metric | Result |
|---|---:|
| EN / SQ / FR / mixed graph outcomes | 480/480 each |
| Parallel graph outcomes | 1,920/1,920 |
| IR/DAG/evidence invariance | 480/480 worlds |
| Evidence nodes checked across the four modes | 367,536 |
| Full cardinality truth-table outcomes | 3,264/3,264 |
| Malformed/out-of-contract controls rejected | 32/32 |
| Certificate mutations rejected | 4,320/4,320 |

The exhaustive truth-table suite enumerates all 4^3 assignments of
support pairs to a three-member population, 17 query forms per assignment
(universal, existential, three count types × thresholds 0..4), separately
in each of the three languages: 64 × 17 × 3 = 3,264. Includes thresholds
larger than population, boundary zero and contradictory evidence.
All four modes are evaluated for the graph cases; truth-table cases are
not independent human-language observations.

Stress case: 48 explicitly declared entities (only one with a source fact),
universal-existential symbolic self-identity checks 2,304 ordered pairs,
2,353 complete evidence nodes, verified true. Larger nested query and both
low inference/verifier query budgets abstain instead of making a partial
universal conclusion.

These are generated contract tests and authored adversarial regression
controls, not an external untouched held-out natural language benchmark.
They do not establish factual, unrestricted linguistic or production
accuracy. The engine is symbolic and CPU-only, not a new trained LLM.

## Reproduce

```sh
python -S -m unittest discover -s training/xsus -p 'test_quantified.py' -v
PYTHONHASHSEED=0 python training/xsus/quantified_study.py --output artifacts/xsus-quantified-v25
cmp data/xsus-quantified-v25/comparison-report.json artifacts/xsus-quantified-v25/comparison-report.json
```

The report and representative source/evidence certificates are retained as
experimental evidence, not deployed weights.
