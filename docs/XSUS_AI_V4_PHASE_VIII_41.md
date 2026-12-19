# XSUS AI V4 VIII.41 — Adaptive planning with partial observability

The experimental planner selects a terminal decision or a further action
from the signals seen so far. Hidden state can change after each action.
Only the supplied signal is observable. All probabilities are fixed rational
numbers. This phase keeps VIII.40 separate and does not combine uncertainty
intervals with hidden states.

## Run an example

From the experiment root set PYTHONPATH=training/xsus and use Python 3.12.

```python
from belief_study import example
from belief_model import reason, follow

m = example()
r = reason(m)
assert r['selected'] == 'Inspect'
assert r['expectedNetUtility'] == '7'
assert follow(m, r['certificate'], ['red'])['selected'] == 'ChooseA'
assert follow(m, r['certificate'], ['blue'])['selected'] == 'ChooseB'
```

A and B start equally likely. A correct choice pays 10 and a wrong one
pays zero. The initial expected payoff of either choice is 5. Inspect costs
1 and reports the matching signal with probability 4/5. A red signal raises
the probability of A to 4/5. A blue signal raises the probability of B to
4/5. Following the signal yields an expected net payoff of 8 minus 1.
The value returned by follow excludes costs already paid.

## Model contract

Supply exactly five keys in a Python dictionary.

- prior maps one to eight state identifiers to nonnegative rational strings
  summing to one.
- decisions maps one to eight choice names to complete state payoff maps.
  A decision stops the process immediately. Payoffs may be negative.
- actions maps up to eight other names to cost and kernel. Cost is an
  integer from 0 to 24. The kernel maps every current state to 1–12
  events, each with next, signal and probability fields. Each row is a
  joint distribution of the next state and signal given the current state
  and action. List each pair once, with strictly positive mass. Every row
  sums to one. Several destinations may produce the same signal.
- horizon limits further actions to 0–6. budget limits total path cost
  to 0–24. Actions must be affordable before execution. Cost also reduces
  utility. The solver only computes recommendations.
- Symbols and rational strings use the VIII.39 validators. State, signal
  and choice identifiers are case-sensitive. Probability denominators
  are at most 1,000. Terminal utility numerators have magnitude at most
  100,000. There is no floating point conversion.

The planner computes the joint mass for each signal and successor,
sums over hidden source states and divides by the signal probability
to obtain each posterior. Every affordable action receives its expected
continuation value minus its cost. Stopping is always available. Ties
preserve every maximizing choice, with immediate decisions first and
symbolic names sorted within each group. The responder returns a verified
policy tree or abstains on invalid input, exhausted work or failed replay.
Use follow with the complete observed signal history for the selected
policy. Impossible histories and invalid certificates raise ValueError.

## Verification and limits

The solver uses normalized beliefs. A second recursion propagates
unnormalized history masses and constructs payoff vectors conditional
on hidden state, checking each choice, posterior, branch index, probability
and value. Both paths share the input validator. All choices for the same
observable history apply to the entire posterior. No access to the true
state is needed at decision time.

The solver caps the complete alternative tree at 4,096 nodes and limits
each of inference and replay to 250,000 work units. Branching can exhaust
these limits before six steps. Fixed known kernels and terminal rewards
are assumptions. This experiment provides no reward learning, real-world
calibration, language interface, hazard guarantee or action execution.

## Synthetic evaluation

Seed 841031 produced 400 distinct two-state, two-signal, two-step models.
The reference enumerated 45,196 deterministic policy trees and directly
compared the maximum payoff of each initial choice. All 400 matched.
Replay verified 5,051 nodes. The first choice was a nonterminal action
in 192 cases. In 51 cases different observed signals produced different
next choices. All 2,768 certificate mutations were rejected. A separate
unit test generated 127 nodes across six steps. The 23 dedicated tests
and 576 previous regression tests passed locally. A second hash seed
produced byte-identical reports and example certificates.
