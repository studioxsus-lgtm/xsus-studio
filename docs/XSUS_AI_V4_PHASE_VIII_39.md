# XSUS AI V4 — VIII.39 Multi-Step Planning & Policy Reasoning

## Scope

Independent CPU-only research on `feature/xsus-ai-core`, after VIII.38
robust single-step decision analysis. This phase implements an exact finite
horizon planner for a fully observed Markov decision process supplied by the
caller. No natural-language extraction of a transition model, learning,
external API/model, actuator, production routing or modifications to earlier
engines, main, Future XSUS Core, Hyper XSUS Core or the build engines.
The planner and decision engine are distinct: this phase does not extend
the independent-prior uncertainty box of VIII.38 to uncertain transitions.

## Structured input contract

Supply a dictionary with exactly these fields:

- `states`: 1–16 distinct symbolic states; each has `id`, `kind`
  ("active", "goal", "hazard", or "failure") and `actions`.
- Active states have 0–6 actions, each with a unique per-state `id`,
  nonnegative integer `cost` (0–24), and 1–8 distinct `outcomes`.
  Each outcome has `state` (a declared destination) and a positive
  reduced-or-reducible rational string `probability`; each action's
  probabilities must sum exactly to one. No zero-probability entries,
  duplicate destinations, decimal floats, or implicit transitions.
- Goal, hazard and failure states are absorbing terminal states, with
  empty actions. State/action identifiers use case-sensitive ASCII
  letters, digits and underscore (start with a letter, length 1–32).
- `initial`: a declared state; `horizon`: 0–8 action steps;
  `budget`: 0–24 integer cost units.
- `objective`: "goal-first" or "utility-first".
- `avoidHazards`: true for a hard zero-hazard constraint, false when
  hazard is an allowed terminal outcome (not a real-world safety assessment).
- `rewards`: rational strings for terminal goal, hazard and failure
  rewards; numerator magnitude <=100,000, denominator <=1,000.
  Timeout and dead-end receive the failure reward. Costs count against
  the budget and are subtracted from terminal reward as utility.
  Transition denominators <=1,000. Probabilities and rewards are supplied,
  not inferred or calibrated. All costs, rewards and objectives share
  user-supplied units; no implicit normalization.

Example of a conditional action plan:

```python
from planning_model import reason, verify

m = {
  "initial":"Start", "horizon":2, "budget":2,
  "objective":"goal-first", "avoidHazards":True,
  "rewards":{"goal":"12","hazard":"-8","failure":"-2"},
  "states":[
    {"id":"Start","kind":"active","actions":[
      {"id":"Inspect","cost":1,"outcomes":[
        {"state":"Left","probability":"1/2"},
        {"state":"Right","probability":"1/2"}]}]},
    {"id":"Left","kind":"active","actions":[
      {"id":"ChooseA","cost":1,"outcomes":[{"state":"Goal","probability":"1"}]},
      {"id":"ChooseB","cost":1,"outcomes":[{"state":"Hazard","probability":"1"}]}]},
    {"id":"Right","kind":"active","actions":[
      {"id":"ChooseA","cost":1,"outcomes":[{"state":"Hazard","probability":"1"}]},
      {"id":"ChooseB","cost":1,"outcomes":[{"state":"Goal","probability":"1"}]}]},
    {"id":"Goal","kind":"goal","actions":[]},
    {"id":"Hazard","kind":"hazard","actions":[]}
  ]
}
r = reason(m)
assert verify(m,r["certificate"])
assert r["summary"]["metrics"]["goalProbability"] == "1"
```

The example selects Inspect, then ChooseA in Left or ChooseB in Right.
Each branch has probability 1/2; maximum realized cost is 2,
net utility 10, goal probability 1, hazard probability 0 under the
declared model. It does not execute the policy.

## Exact policy semantics

The planner uses augmented information states (state, remaining steps,
remaining budget). Time strictly decreases on each action, so cycles
in the physical state graph are supported without an unbounded search.

At each row with available actions, a candidate is affordable only
when its cost is at most the remaining budget. All positive-probability
successors must admit a feasible continuation; with `avoidHazards`
true this rules out every hazard-reaching branch regardless of probability.
A nonterminal state with no affordable action becomes a dead-end
(failure), not a forbidden hazard. At zero steps the nonterminal state
times out. Terminal state classification takes precedence. There is
no implicit optional stop when an affordable action exists: to allow
voluntary stopping the caller provides an explicit transition to a
terminal state. If all affordable choices lead to infeasible continuations,
there is no safe policy at that row.

Every feasible row stores a five-component vector of exact rationals:
goal probability, hazard probability, expected net utility, expected
cost and expected number of action steps. For each action, sum the
successor vectors weighted by their declared probabilities, subtract
the action cost from utility, add cost to expected cost, and add one
to expected steps.

- Goal-first lexicographic order: maximize goal probability, minimize
  hazard probability, maximize net utility, minimize expected cost,
  minimize expected steps.
- Utility-first: maximize net utility, minimize hazard probability,
  maximize goal probability, minimize expected cost, minimize steps.

Since the lexicographic coordinates are affine in each successor value
and transition weights are positive, replacing any continuation by a
lexicographically better continuation cannot worsen a parent choice.
Induction on remaining time establishes optimality for all bounded
contingent policies in the supplied fully observed MDP. The algorithm
does not claim optimality for an alternative objective, hidden states,
changing transition probabilities, or interventions outside the model.
All exact ties are listed; the lexicographically smallest symbolic
action ID is used for deterministic certificate replay only.
This selection is an explicit reproducibility convention.

A pathwise cost cap applies even if expected cost would fit a larger
expense on one branch. The solver produces the selected reachable
policy (actions can differ with observed state, time, and budget),
reach probabilities, terminal outcome/cost/steps distribution, maximum
realized cost and steps, and the complete row-level Bellman certificate.
Feasible does not mean success is guaranteed: a model might allow only
failure or timeout. Conditional goal probability reports that fact.

## Independent certification

Every certificate binds the exact input hash and canonical formal hash,
all state/time/budget rows, all affordable/infeasible/over-budget
alternatives, outcome metrics, tie sets and chosen action. The verifier
uses separate logic, common integer-denominator transition mixtures,
pairwise preference comparisons and independently reconstructs terminal
path distributions for every feasible row. It checks every local Bellman
condition, terminal mass conservation, exact metric reconstruction,
pathwise budget/horizon and hazard constraints, and root reachable
policy/terminal distribution. Missing, reordered or fabricated rows or
summaries fail verification. Both inference and independent verification
have separate hard work limits (2,000,000 units each).

Return `verified-conditional-policy` on a verified feasible policy,
`verified-no-safe-policy` with a certificate proving no feasible policy
under the given constraints, and explicit abstention on malformed
input, exhausted budgets, or failed certification. No forced answer.

## Reproducible evaluation

Seed 839031: 400 distinct original synthetic finite state models,
8 families x 50 (deterministic chains, retry loops, preference conflicts,
budget branches, indirect hazard, adaptive branches, convergence,
and randomized cyclic transitions). Each evaluated with 2 objectives
x 2 hazard settings, yielding 1,600 cases; these are not 1,600
independent transition models. An independent exhaustive contingent-tree
oracle enumerates even suboptimal future choices, retains distinct
terminal distributions by root action, and compares every Bellman row
and alternative. An independent selected-policy history walk checks
all reach probabilities and terminal mass. It is intentionally limited
to small benchmark worlds.

- 1,600/1,600 exact policy comparisons; 1,554 feasible certificates,
  46 certified no-safe-policy cases.
- 96,144 Bellman rows and 31,660 alternative records checked.
- 2,370 distinct root-action terminal distributions counted across case
  roots; 186 cases with multiple reached decision states including a
  probabilistically reached decision row.
- 14 worlds with different initial optimal-action sets under different
  objectives, 36 with different sets under the hazard constraint;
  12 initial tied-action cases.
- 100/100 horizon, budget, objective and hazard grid checks.
- 30/30 malformed inputs refused.
- 5,200/5,200 certificate/input mutations rejected (13 families x 400).
- Stress: 16 states, horizon 8, budget 24, 3,600 rows; repeat fair
  transition gives goal probability exactly 255/256; max cost 8;
  verified and abstained under both deliberately exhausted budgets.
- 46 new standard-library unit tests.

The committed JSON report is replayed by the dedicated CPU workflow.
The ZIP contains reference code, sample certificates and measured output.

## Limitations

This is bounded fully observed finite-state planning with a fixed,
declared exact transition law. No uncertain transition robust MDP,
partially observed model, continuous state, learned reward, open-ended
natural-language strategy, long-horizon learning, general autonomy,
real-world causal or safety validation. No real-world action execution;
`productionReady=false`, `sourceTruthVerified=false`. A hard zero-hazard
constraint is only as meaningful as the states and transitions supplied.

## Local regression and replay

All 554 tests in 22 selected regression groups passed, including 46
new planning unit tests. Replaying the study with PYTHONHASHSEED=1337
produced byte-identical report and sample certificates.
