# XSUS AI V4 — VIII.38 Decision Theory & Robust Action Selection

## Scope

CPU-only experimental decision analysis on `feature/xsus-ai-core`.
No model training, external language model, API integration, production
routing, actual action execution, or edits to previous engines. Uses
VIII.36 structural certification and VIII.37 exact independent-prior
reasoning. Distinct from general-purpose autonomous planning.

## Contract

The caller supplies an acyclic Boolean structural model, explicit priors
for every exogenous input, factual observations, candidate interventions,
additive objectives, robust chance constraints and optionally a cost budget.
Model, prior, observation, intervention and query sentences use the existing
controlled EN/SQ/FR or mixed-language grammar. Action names are symbolic
identifiers. The remaining fields use a fixed structured contract. No
automatic invention of preferences, alternatives, constraints or priors.

```python
from decision_model import reason, verify

args = (
    "Input Coin. Rule Success = Coin.",
    "Probability Coin = [1/4, 3/4].", "",
    [{"name":"Risky","interventions":"","cost":"0"},
     {"name":"Safe","interventions":"Set Success = true.","cost":"8"}],
    [{"query":"Success?","whenTrue":"12","whenFalse":"0"}],
    [], None, "en",
)
result = reason(*args)
assert verify(*args, result["certificate"])
assert result["summary"]["maximin"] == ["Safe"]
assert result["summary"]["minimaxRegret"] == ["Risky"]
```

All utilities and costs are exact rational strings (absolute numerator
<=1,000,000; denominator <=10,000). Costs and cost budgets must be
nonnegative; objective payoffs may be negative. Chance constraints
are dictionaries such as {"query":"(not Success)?","maxProbability":"0"}.
Hard constraints require every defined parameter corner to satisfy
the cap, inclusively; they are not soft utility penalties.
Up to 8 actions, 4 objectives and 3 constraints; inherited bounds
12 exogenous inputs, 8 uncertain priors, at most 256 corners. The explicitly
bounded inference and independent verification work budgets are per-action
1,000,000 structural units and 4,000,000 aggregate decision units each.

## Semantics

All actions are compared on the same original observation-compatible
exogenous contexts. Action interventions replace structural equations
in the counterfactual world, not in the factual observations. For a
context u and intervention a, utility is the sum of each objective's
declared true/false payoff, less the declared action cost.

Expected utility and risk are conditional on the original evidence:
each uses the sum of its weighted counterfactual values divided by
the common positive evidence probability. For independent priors in
a closed parameter box, each joint utility or risk numerator and the
evidence denominator is multi-affine. Interior values with nonzero
evidence are weighted averages of the positive-evidence corner ratios,
using interpolation weights multiplied by the corner evidence mass.
The same reasoning applies to paired action utility differences
(not differences of independently selected extrema). Consequently these
corner bounds apply over the whole defined box. Zero-mass corners are
marked undefined, reported in evidence bounds and excluded from
conditional metrics; all-zero evidence yields abstention.

Feasible actions satisfy all robust chance/cost constraints.
Maximin maximizes the minimum conditional expected utility.
Minimax regret minimizes the maximum paired utility loss against
any other robust-feasible candidate over the same parameters.
Weak robust dominance requires at least one strict improvement and
no worse expected utility anywhere on the defined parameter box.
Pointwise optimal actions have zero worst-case regret.
Every tie is retained. Consensus is the intersection of maximin
and minimax-regret winners, which can be empty. Rankings are not
computed for infeasible actions.

The example above has Risky utility 3..9, Safe utility 4..4,
worst regrets 1 and 5 respectively. They disagree under the two
criteria; neither preference is selected automatically.

## Certificates, verification, failure behavior

The result binds exact input and canonical formal hashes, prior
definitions, action settings, structural certificates for every action,
all parameter corners/evidence masses/utility/risk records and the
complete decision summary. The verifier independently replays the
structural certificates, confirms identical factual contexts, evaluates
Boolean goals with separate arithmetic, uses common-denominator integer
weights, reconstructs all corners and computes pairwise regret/dominance
and winner sets independently. Any mismatch fails verification.

Return `verified-conditional-action-analysis` only with a valid certificate.
Return `verified-no-feasible-action` with certificate for an empty
robust-feasible set. Malformed assumptions, incompatible observations,
zero evidence everywhere, exceeded work budgets or verification failures
yield explicit abstention, not an invented ranking.

## Measured synthetic evidence

Fixed seed 838027, 400 distinct original synthetic graphs, eight
families of 50 each; four controlled-language renderings (not 1,600
independent graphs). Independent exhaustive rational microstate reference
calculations and separate structural truth-table evaluator.

- 1,600/1,600 language cases correct (400 each EN/SQ/FR/mixed).
- All 400 cross-language formal/corner/summary invariants.
- 285 feasible, 91 certified no-feasible-action, 24 correct zero-evidence
  abstentions per language; 1,504 verified certificates.
- 4,976 certified corner records across all language cases.
- 8 worlds with differing maximin and minimax sets; 29 with ties;
  165 with dominance; 322 defined interior checks.
- 432/432 parameter-grid comparisons; 26/26 malformed controls refused.
- 4,512/4,512 tampered certificate/input combinations rejected across
  12 mutation families and 376 certified English worlds.
- Stress: 12 inputs, 4,096 contexts, 3 actions; exact baseline risk
  1/4096; only Safe feasible under zero-risk cap; verified certificate
  and inference/verifier-budget abstention.
- 41 dedicated standard-library-only unit tests.

The committed JSON report is replayed by the dedicated CPU workflow.
The ZIP contains reproducible Python, experiment data and sample
certificates. No real-world dataset, learned decision policy or
calibration is evaluated here.

## Limitations

Conditional exactness under supplied assumptions is not proof of
real-world outcome, safety, probability accuracy, causal validity,
preference correctness or general autonomous reasoning. Finite Boolean
acyclic graph; independent prior box; static candidate list; additive
utilities in supplied units; no temporal policy, correlated priors,
learned preferences or resource allocation over trajectories. No actions
executed; productionReady=false and sourceTruthVerified=false.

## Local regression and replay

All 508 tests in 21 regression groups passed (including the 41 new
decision tests). The full study was repeated with PYTHONHASHSEED=1337;
both comparison report and sample certificates matched byte-for-byte.
