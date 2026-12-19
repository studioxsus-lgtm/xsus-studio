# XSUS AI V4 VIII.40 — Robust sequential planning

This CPU experiment extends the structured VIII.39 finite-horizon interface.
Call `robust_planning_model.reason(model)` with the same states, actions,
budget, horizon, objective, rewards and hazard flag as VIII.39. Each
outcome probability accepts a rational string or a pair of rational strings
such as `["1/4","3/4"]`. All bounds are inclusive. Every action must
satisfy sum(lower) <= 1 <= sum(upper) and each endpoint must lie in [0,1].
Zero probability is allowed, including an outcome forced to zero by the
other lower bounds. Malformed models and exhausted work limits abstain.

## Interpretation

After each observed state and selected action, the environment can choose
any distribution in that action's interval box whose entries sum to one.
It can choose again at every visit. This rectangular uncertainty assumption
excludes shared unknown parameters and correlated constraints between rows.
It can give conservative results for a fixed but unknown transition law.

The agent maximizes the lexicographically worst attainable expected vector.
Goal-first prioritizes higher goal probability, lower hazard probability,
higher net utility, lower expected cost, then fewer expected steps.
Utility-first puts net utility first, followed by lower hazard probability,
higher goal probability, lower expected cost and fewer expected steps.
The returned worstCaseMetrics describe a single adverse strategy. Only
the primary coordinate is an unconditional worst-case bound for that
criterion. Secondary metrics are evaluated subject to the preceding
priorities. For example, hazardProbability may be below the maximum
hazard probability over all allowed distributions. To exclude every
hazard path, enable avoidHazards.

The policy covers all reachable decision states under every allowed
transition law, including branches with zero mass in the reported witness.
It lists ties and uses the first symbolic ID for deterministic replay.
A path can time out or end without an affordable action. Such outcomes
receive the failure payoff. A feasible policy can have zero goal probability.
The cost cap holds along every path. With hazard avoidance enabled, any
positive attainable transition to an infeasible continuation rules out
that action. If all affordable alternatives are excluded, the model
returns a certified absence of a safe policy at that row.

## Verification

The solver starts with lower bounds and assigns remaining mass in ascending
order of successor preference. Moving mass from a better successor to a
worse one whenever capacity remains weakly decreases the vector in that
order. Repeating this exchange yields the greedy optimum. Time decreases
on every step, so backward induction works with cycles and zero costs.

A separate recursive verifier enumerates all distribution vertices.
At most one coordinate can be strictly inside its interval at a vertex,
since two such coordinates admit a small equal and opposite perturbation.
The verifier recomputes feasible alternatives, adverse distributions and
winner sets for every state, time and budget. Solver and verifier share
schema validation, row serialization and policy extraction. Exact
certificate comparisons include the input and formal hashes, every
row and the reachable policy. Equal adverse values favor larger mass
on earlier sorted destination IDs. The independent computation may
exceed its work budget on large, highly branching models. In that case
no policy is returned.

Inherited limits include 16 states, 6 actions per state, 8 outcomes per
action, 8 steps, 24 budget units and rational denominators up to 1,000.
Inference and verification use separate limits of 2,000,000 work units.

## Example

Run from the experiment root with PYTHONPATH=training/xsus.

```python
from robust_planning_study import example
from robust_planning_model import reason, verify

m = example()
assert reason(m)["summary"]["optimalActions"] == ["Risk"]
action = m["states"][0]["actions"][0]
action["outcomes"][0]["probability"] = ["1/2", "1"]
action["outcomes"][1]["probability"] = ["0", "1/2"]
r = reason(m)
assert verify(m, r["certificate"])
assert r["summary"]["optimalActions"] == ["Stable"]
assert r["summary"]["worstCaseMetrics"]["goalProbability"] == "2/3"
```

The nominal 3/4 chance of success outranks 2/3. With its lower bound
reduced to 1/2, the guaranteed 2/3 option wins under goal-first.

## Measurements

Seed 840031 produced 400 distinct synthetic models across eight families.
Two objectives and two hazard settings produced 1,600 cases. Each nominal
transition probability was widened by 1/4 on both sides, clipped to [0,1].
Some interval sets reduce to a single distribution.

- 1,600 fixed-law comparisons matched VIII.39 metrics and row decisions.
- 1,600 interval cases verified across 92,236 rows, including 56 with
  no safe policy and 1,544 feasible results bounded by the nominal value.
- Initial optimal action sets changed in 48 comparisons.
- 1,809 comparisons with exhaustive three-outcome grids in thirds passed.
- 1,600 certificate mutations and 384 altered witnesses were rejected.
- The eight-step retry test with success in [1/4,3/4] gave 58975/65536
  worst-case goal probability across a 3,600-row table.
- 22 dedicated tests passed using the standard library alone.

The study tests declared finite models. It includes no learned probabilities,
training, action execution, live service routing or real-world validation.
The experiment remains isolated on feature/xsus-ai-core.
