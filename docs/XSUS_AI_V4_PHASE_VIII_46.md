# XSUS AI V4 VIII.46 — Conversational references

The experimental adapter resolves short references to app features in
Albanian, English and French. It reuses the explicit mention parser from
VIII.45. No action is executed. All context is supplied in the input.

## Example

Run from the experiment root with PYTHONPATH=training/xsus.

```python
from reference_model import reason, verify

turns = ["Shto porositë dhe klientët", "Testoje"]
r = reason(turns, "sq")
assert r["decision"] == "clarify" and r["intents"] == []
assert r["options"] == ["orders", "clients"]
turns.append("E dyta")
r = reason(turns, "sq")
assert r["intents"] == [dict(operation="test", target="clients", polarity="requested")]
assert verify(turns, "sq", r)
turns.append("Ndrysho tjetrën")
assert reason(turns, "sq")["intents"][0]["target"] == "orders"
```

## Interpretation

Supply one to 24 user messages and an explicit response locale sq, en
or fr. Each message uses the VIII.44 normalization and length limit.
The most recent explicit positive feature list establishes an ordered
group. Prohibited features are excluded. If an app and its features are
mentioned together, the features take precedence for later references.
A new explicit list replaces the old group. A reset clears all active
references, but earlier turns remain in the replay trace.

A singular reference requires a unique focus. The first, second and last
select from a group of at least two. Both requires exactly two. Other
requires one selected member of a pair. All selects a plural group.
A follow-up such as “same for orders” inherits the previous operation
and polarity only if unambiguous. A pending question can be answered
using a recognized feature or an ordinal. Unresolved references return
a clarification without executable actions. Unsupported combinations,
including complex corrections, can yield abstention.

The output includes only the latest interpreted intents, with earlier
events in the certificate. Origin indices are zero-based. The verifier
replays the rules and checks that references are grounded in prior
mentions or inherited actions without crossing a context reset.

## Evaluation and limits

The synthetic study covers 132 ordered pairs of distinct features,
nine short dialogue patterns and three locales. All 3,564 cases passed,
1,188 per locale. The verifier rejected 7,128 modified outputs. The
28 new tests include a 24-turn replay, clitic forms, negation, reset,
ambiguity and invalid histories. The prior 695 tests passed locally.
Reports and sample certificates matched across two Python hash seeds.

This is a bounded phrase-based feature resolver. It does not infer general
pronoun agreement or handle arbitrary indirect language, external memory,
or cross-session persistence. The generated benchmark reuses phrasing
and cannot establish real-world language accuracy. The resolver is
separate from production routing and confers no authority to run actions.
