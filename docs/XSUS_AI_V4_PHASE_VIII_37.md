# XSUS AI V4 — VIII.37 Probabilistic & Uncertainty Reasoning Intelligence

## Scope and input contract

Independent CPU-only experiment on `feature/xsus-ai-core`. No new neural
training, external language model/API, production routing or modifications
to main, existing AI runtime, Hyper XSUS Core, Future XSUS Core, App Build
Engine or previous research engines. Composes VIII.36's individually
certified factual/counterfactual structural states, adding exact rational
probabilities and parameter-sensitivity bounds.

The supplied structural model must be a finite acyclic Boolean SCM;
explicit equations, observations and simultaneous interventions use the
VIII.36 EN/SQ/FR controlled grammar. Add a distinct prior declaration for
**every exogenous input**; never infer or silently default missing priors.
Each probability is either a rational point or a closed rational interval:

| Language | Point prior | Interval prior |
|---|---|---|
| EN | Probability Rain = 1/3. | Probability Rain = [1/4, 3/4]. |
| SQ | Probabilitet Rain = 1/3. | Probabilitet Rain = [1/4, 3/4]. |
| FR | Probabilité Rain = 1/3. | Probabilité Rain = [1/4, 3/4]. |

Integer 0/1 and positive-denominator fractions supported; no floating
point, decimal, negative, NaN or out-of-range values. Denominator <=10,000,
leading-zero notation rejected; reduced canonical values stored. NFC
normalization and the previous symbolic identifier contract apply.
Duplicate, missing, endogenous, undeclared or reversed prior declarations
are refused. Mixed sentence-level modes supported; no language guessing
when a query is language-neutral. Empty observation/intervention sections
use empty strings.

## Exact probabilistic reasoning

Each exogenous bit is an independent Bernoulli **assumption** with stated
parameter p_i. For a complete original exogenous context u, the weight is

    w(u;p) = product_i p_i^(u_i) (1-p_i)^(1-u_i).

The VIII.36 source evaluator exhausts observation-compatible contexts and
pairs each with the alternative state after the declared intervention,
preserving the same original exogenous context. Zero-weight compatible
contexts remain in the structural certificate, but contribute no mass.

Compute exact rational evidence mass E, joint transition masses T00,T01,T10,T11
with sum E, and separate original-model conditioning masses C and C_true
for the factual states satisfying the intervention assignments. Then for
E>0:

- factual event probability = (T10+T11)/E;
- counterfactual event probability = (T01+T11)/E;
- probability of changed outcome = (T01+T10)/E;
- paired risk difference = (T01-T10)/E;
- each transition probability = T_ab/E;
- observational conditioning probability = C_true/C, only defined for C>0.

The observation likelihood and joint conditioning likelihood are also
reported. Probability is not inferred from unweighted context counts.
Structurally impossible observations or evidence with zero probability over
the entire declared parameter box cause abstention. If only some corners are
zero, the certificate flags possible impossibility and computes bounds over
defined positive-denominator parameter choices. If conditioning is impossible
everywhere, its result is null (not zero); the intervention may still be defined.

## Exact range argument

For arbitrary independent parameter choices in the declared box, each event
mass is multi-affine (affine in any single p_i with the others held fixed).
Such a mass equals a weighted sum of its corner values; the interpolation
weights are nonnegative and sum to one. For probability and risk-difference
ratios, the denominator D is nonnegative and numerator N is zero wherever
D=0. At any positive-denominator point:

    N(p)/D(p) = sum_v [lambda_v D(v)/D(p)] * [N(v)/D(v)]

over corners v with D(v)>0. These modified weights are nonnegative and sum
to one, so each exact lower/upper bound is attained at a defined corner.
This also holds for signed paired risk differences. Zero-denominator corners
are excluded from that ratio only, and included when bounding the evidence
mass. Thus corner enumeration provides exact individual sensitivity bounds
over the declared independent parameter box (not merely endpoint samples).
Different metrics' extrema need not be attained at the same parameter
assignment; do not combine their separate bounds as a joint distribution.
The bounds are not empirical confidence/credible intervals, uncertainty
estimated from data, or model calibration. Correlated exogenous priors,
learned distributions, unknown equations, continuous variables, general
Bayesian networks and statistical causal identification are out of scope.

## Independent verification

Original input hash includes prior text/order and language. Canonical
formal hash binds the original structural IR and reduced prior intervals.
The complete certificate retains the VIII.36 structural certificate plus
all parameter corners, exact rational joint masses and summary. The verifier
reparses, independently verifies every structural state via VIII.36 replay,
then enumerates the corners using binary masks. Its weights are products
of integer numerators under one common denominator per corner; it recomputes
all mass numerators and checks 0 <= C_true <= C <= E <= 1 independently of
the Fraction-weight solver. It compares all corner records, then independently
recomputes extrema and aggregate fields with strict JSON type equality.
Missing/extra/reordered/modified corners, altered structural states,
priors, mass, bounds, counts or input replay are rejected.

Bounds: inherited structural 12 exogenous inputs, 32 variables and 4,096
contexts; at most 8 varying interval parameters (256 corners), denominator
<=10,000, 4,000,000 charged units each for source solver/source verifier
and weight solver/weight verifier. Combined larger workloads can abstain
before the maximum dimensions are concurrently reached. No partial result on
budget exhaustion or failed verification. No wall-clock speed guarantee.

## Fresh reproducible experiment

Seed 837031, 480 distinct freshly generated synthetic SCM graph cases,
8 families x 60. Random lexical names and new graph instances, no earlier
scenario reuse. Each rendered in EN/SQ/FR and mixed source+prior text.
Independent gold uses the VIII.36 exhaustive equation-satisfaction oracle
for structural states and enumerates uniformly weighted integer microstates
for every small-denominator rational prior corner. This is separate from
the runtime Fraction product and verifier common-denominator multiplication.
Each result must match exact formal IR, complete structural states, all
corner probabilities, and every aggregate range, or correctly abstain.

| Metric | Result |
|---|---:|
| EN / SQ / FR / mixed graph cases | 480/480 each |
| Parallel graph cases correctly handled | 1,920/1,920 |
| Graph certificates | 1,688 |
| Graph zero-evidence abstentions | 232 |
| Cross-language invariance | 480/480 worlds |
| Certified parameter corners across modes | 5,888 |
| Exhaustive small prior/gate/observation grid | 1,296/1,296 |
| Grid certificates / correct abstentions | 1,038 / 258 |
| Non-corner interior parameter checks | 2,060 |
| Authored malformed controls rejected | 26/26 |
| Certificate mutations rejected | 4,642/4,642 |

Graph classification of 480 unique cases: 290 defined point results,
132 nondegenerate interval results and 58 zero-evidence cases. Four
renderings are not independent observations. The grid crosses six fixed
or interval priors for each of two inputs, three structural gates, four
observation cases and three languages (6*6*3*4*3 = 1,296).
For 2,060 interior grid points, independent microstate evaluation checked
all defined metrics against the exact bounds; 220 had zero factual
evidence mass (conditional quantities not evaluated there).

Stress: with twelve independent 1/2 inputs and one supplied OR outcome
clamped to false, 4,096 structural contexts are verified and change
probability is exactly 4095/4096. With six [1/4,3/4] inputs and OR
outcome, 64 parameter corners are verified and the exact probability
bounds are [3367/4096,4095/4096]. Tight weight inference or verifier
budgets both abstain.

Generated synthetic contract tests and manually authored adversarial
controls, not an external real-data calibration benchmark. No claim
of probability estimation from evidence alone, real-world prediction
quality, general causal inference, or production readiness.

## Reproduce

```sh
python -S -m unittest discover -s training/xsus -p 'test_probabilistic.py' -v
PYTHONHASHSEED=0 python training/xsus/probabilistic_study.py --output artifacts/xsus-probabilistic-v27
cmp data/xsus-probabilistic-v27/comparison-report.json artifacts/xsus-probabilistic-v27/comparison-report.json
```

Measured report and representative certificates are experimental evidence,
not deployed weights.
