# XSUS AI V4 VIII.42 — Active information acquisition

This experiment chooses a question or stops with a terminal decision.
It assumes a fixed hidden hypothesis, supplied answer likelihoods and
conditionally independent answers given that hypothesis. Each question
can be used once. Learning here consists of updating a probability
distribution. There is no model training or natural-language generation.

## Contract

Use the VIII.41 dictionary format with prior, actions, decisions, horizon
and budget. Each action ID names a candidate question. For each hypothesis,
each kernel event must keep next equal to the current hypothesis. Its signal
names a possible answer and its probability is the conditional likelihood.
Changing the underlying state is rejected because the question is intended
only to provide information. The bounds inherited from VIII.41 include
eight hypotheses, eight questions, eight terminal choices, six steps and
24 budget units. Each question cost is a nonnegative integer deducted
from both the path budget and terminal utility. All utilities and
probabilities are represented as exact rational strings.

Run with PYTHONPATH=training/xsus from the experiment root.

```python
from information_model import reason, follow
from information_study import complementary

m = complementary()
r = reason(m)
assert r["decision"] == "ask" and r["selected"] == "First"
assert r["expectedNetUtility"] == "8"
cert = r["certificate"]
assert follow(m, cert, [["First","A"]])["selected"] == "Second"
assert follow(m, cert, [["First","A"],["Second","B"]])["selected"] == "Different"
```

Four equally likely hypotheses encode pairs AA, AB, BA and BB. A correct
equal/different decision pays 10. Either question reveals one letter at
cost 1. Stopping now has expected utility 5. Asking once and stopping
gives 4. Asking both gives 8. This demonstrates why looking ahead can
matter even when no individual question improves the immediate choice.

## Metrics and verification

At each node, stopValue is the maximum expected payoff over terminal
decisions. perfectInformationGain is the expected payoff with fully
revealed state minus stopValue, an upper bound on achievable improvement.
For each available question the certificate records these quantities.

- informationGain measures expected improvement in best immediate payoff
  after observing the answer, before costs, in utility units.
- oneStepNetGain subtracts the question cost from that improvement.
- adaptiveNetGain allows optimal additional questions after each answer
  and subtracts all future costs. It determines the optimal policy.
- impurityReduction is the expected decrease in Gini impurity, defined
  as one minus the sum of squared probabilities. It measures uncertainty
  reduction separately from decision value.

Stop when the best attainable adaptive gain is zero. Keep all ties and
select a terminal decision first, then use sorted symbolic IDs.
The certificate includes each posterior, positive-probability answer
branch and all available alternatives. follow verifies the certificate
and accepts an ordered list of selected question and answer pairs.
It rejects impossible signals and deviations from the selected policy.

The solver uses normalized posterior distributions. The verifier propagates
unnormalized history masses and recomputes utilities, disagreement mass
and perfect information bounds independently using the shared parser.
Each path has a separate work cap of 250,000 units. The tree is limited to
4,096 nodes and can exhaust its budget before reaching six questions.
Verification or inference failure yields abstention.

## Measured results

Seed 842031 generated 400 distinct synthetic models with two hypotheses,
two candidate questions and a two-step horizon. Exhaustive enumeration of
22,792 policy trees agreed with the solver in every case. The study
verified 4,089 nodes and rejected 4,984 mutations. In 87 cases the initial
choice was a question. In 85 of these the next choice varied by answer.
In 313 cases the preferred action was to stop. These counts describe the
synthetic inputs only. There were 23 dedicated tests plus 599 prior tests.

The engine has no production routing and sends no questions externally.
It relies on calibrated inputs supplied by the caller and makes no claim
that those inputs represent real-world outcome frequencies.
