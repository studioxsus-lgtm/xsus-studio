# XSUS AI V4 — VIII.36 Counterfactual & Causal Reasoning Intelligence

## Scope and contract
Independent experimental research on `feature/xsus-ai-core`; no
changes to main, existing AI production/runtime, Hyper XSUS Core,
Future XSUS Core, App Build Engine or previous research engines.
No new model training or external model/API. This is a separate
deterministic symbolic structural-model evaluator. Its causal structure
is supplied as an assumption, not learned from observations or
verified as a real-world causal relationship.

The caller supplies a finite acyclic Boolean structural model:
named exogenous inputs and one deterministic equation per endogenous
variable (AND/OR/XOR, unary NOT, variables, Boolean constants).
Explicit parentheses disallow implicit ambiguous operator precedence.
Forward declarations permitted; undefined variables, duplicate declarations,
feedback cycles and malformed or duplicate assignments rejected.
EN/SQ/FR controlled syntax and sentence-level mixed `auto` mode:

| Section | English | Albanian | French |
|---|---|---|---|
| Input | Input Rain. | Hyrje Rain. | Entrée Rain. |
| Equation | Rule Wet = Rain. | Rregull Wet = Rain. | Règle Wet = Rain. |
| Observation | Observe Wet = true. | Vëzhgo Wet = e vërtetë. | Observer Wet = vrai. |
| Intervention | Set Rain = false. | Vendos Rain = e pavërtetë. | Fixer Rain = faux. |

Query is a ground Boolean expression ending in ? or .
Empty observation/intervention sections use the empty string.
Language-neutral query tokens such as a sole identifier or shared XOR
can be parsed identically across languages in auto mode, returning
`neutral` rather than guessing language. Symbolic identifiers are
case-sensitive Latin names and are not linked to real-world entities.

## Abduction → intervention → paired prediction

1. Enumerate every exogenous Boolean context (False/True combinations)
   and evaluate the original DAG in deterministic topological order.
2. Keep exactly those compatible with all factual observations.
   Observations restrict factual contexts, not the intervened world.
3. For each compatible context apply simultaneous intervention assignments.
   Replace the intervened variable equations or input values by constants;
   preserve remaining exogenous values. Evaluate downstream equations
   in the intervened model and compare the same query between the two worlds.
4. Aggregate the exact paired transition inventory 00/01/10/11,
   possible/necessary change and direction (invariant, increase-only,
   decrease-only, mixed-direction), with true/false/undetermined label
   across compatible contexts. `undetermined` means different admissible
   contexts give different outcomes, not a contradiction in one world.
5. Separately compute observational conditioning on the intervention
   assignments in the original model and original observation-compatible
   contexts. This may yield a different label or be incompatible even when
   the intervention is well-defined. No probability is computed from counts.

Example: Rain drives both Wet and Umbrella, with no Umbrella→Wet equation.
Without observations, setting Umbrella true does not change Wet, while
conditioning on Umbrella true makes Wet true **under this supplied model**.
The distinction is not a claim about actual weather or causal discovery.

All combinations of declared exogenous bits are admissible before
observations; no prior weights, observational probabilities, hidden
confounding estimates, statistical causal identification, cyclic models,
continuous variables, or general natural-language causal inference.
Explicit common causes can be expressed in the model. The context counts
are unweighted logical possibilities, not empirical frequencies.

## Independent certificate verification

The certificate contains canonical variable order, every compatible
original exogenous assignment, exact factual and counterfactual state
vectors, outcomes, conditioning compatibility, and aggregate summary.
Original text/language and canonical model/query/assignments have separate
SHA-256 identities. The verifier reparses all sections, independently
enumerates binary masks and replays equations via recursive memoized
evaluation (not solver topological order). It checks observation
compatibility, unchanged contexts, equation replacements, all state
bits, outcome, conditioning and independently recomputes transition
counts and summary. Missing, extra, duplicate, reordered or altered
contexts are rejected. Strict Boolean/integer type checks avoid
truth-value/count coercion. Incompatible observations cause abstention
without a causal conclusion, not an empty-world vacuous success.

Resource caps: 12 exogenous inputs, 32 total variables, 4,096 contexts,
63 AST nodes and depth 8 per expression, 2–8 homogeneous AND/OR operands,
exactly 2 XOR operands, 4,000,000 charged work units separately for
solver and verifier. Unsupported/incomplete or unverified reasoning
abstains. No wall-clock performance guarantee.

## Fresh deterministic experiment

Seed 836021. 480 distinct original synthetic acyclic structural model
cases (8 families × 60): mediated chain, common cause, collider, XOR
heterogeneous effect, redundant sufficient paths, simultaneous interventions,
nonmonotone nested gates and constant/no-op cases. Three native controlled
language renderings plus mixed source text. Prior authored name inventory
reused, but no earlier scenario graphs. Independent reference enumerates
all complete state assignments including endogenous bits, selects those
satisfying the entire structural equation system, then independently pairs
original contexts with states satisfying the intervened equations. This is
different from both solver topological and verifier recursive replay.
Compare formal model, complete paired states, and full effect summary.

| Metric | Result |
|---|---:|
| EN / SQ / FR / mixed graph cases | 480/480 each |
| Parallel graph certificates | 1,920/1,920 |
| IR/world/summary invariance | 480/480 unique cases |
| Compatible context pairs across renderings | 7,644 |
| Conditioning vs intervention label differences | 186/480 unique cases |
| Exhaustive small gate/observation/intervention checks | 1,458/1,458 |
| Compatible gate checks with exact certificates | 1,170/1,170 |
| Incompatible gate checks correctly abstained | 288/288 |
| Authored malformed/out-of-scope controls rejected | 32/32 |
| Certificate mutations rejected | 5,280/5,280 |

The gate grid covers AND, OR, XOR; each of 3 nodes can be observed
true, false or unobserved (27 combinations); six intervention conditions;
three languages (3 × 27 × 6 × 3). The 480 graph cases' effects are
260 invariant, 128 decrease-only, 77 increase-only and 15 mixed-direction.
Labels: 134 true, 148 false, 198 undetermined. Conditioning differences
include cases in which the original-model conditioning set is empty.
Four parallel renderings are not independent real-world samples.

Stress: 12 inputs, 4,096 compatible contexts. For a supplied OR model
and clamped false outcome, exact transitions 00=1, 10=4,095, 01=11=0;
all context pairs independently verified. 118,784 charged solver work
units, not a time/speed estimate. Excess exogenous inputs and tight
solver/verifier budgets abstain. No external causal benchmark or
unrestricted human language assessment; all tests are synthetic and
adversarial development/regression checks.

## Reproduce

```sh
python -S -m unittest discover -s training/xsus -p 'test_counterfactual.py' -v
PYTHONHASHSEED=0 python training/xsus/counterfactual_study.py --output artifacts/xsus-counterfactual-v26
cmp data/xsus-counterfactual-v26/comparison-report.json artifacts/xsus-counterfactual-v26/comparison-report.json
```

Measured report and representative certificates are experimental evidence,
not deployed weights.
