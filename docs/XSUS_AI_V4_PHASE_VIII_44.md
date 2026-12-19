# XSUS AI V4 VIII.44 — Text requests and contextual clarification

The experiment adapts short Albanian, English and French app requests
to VIII.43. It uses a multilingual phrase dictionary, bounded local
negation rules and explicit conversation replay. It requires the caller
to provide a validated app profile catalog, costs, decision payoffs and
limits using the VIII.43 contract. No production service is connected.

## Example

Run from the experiment root with PYTHONPATH=training/xsus.

```python
from dialogue_model import reason, verify
from dialogue_study import example

brief = example()
turns = ["Dua një aplikacion Android për detyrat."]
r = reason(brief, turns, "sq")
assert r["question"] == "Ku dëshiron të ruhen të dhënat, në re apo në pajisje?"
turns.append("E dyta")
r = reason(brief, turns, "sq")
assert r["known"] == {"Platform":"Android","Storage":"Local"}
assert r["decision"] == "stop"
assert verify(brief, turns, "sq", r)
```

The example provides four possible Android/iOS and cloud/local profiles.
The word for tasks does not create a task-management feature. The parser
only handles Platform, Storage, Access and Language.

## Behavior

Supply one to eight user turns in chronological order, each up to 1,500
characters. The language argument sets the reply locale. The phrase
dictionary accepts mixed-language terms, combining case folding,
accent normalization and word boundaries. An initial generic app request
can start a clarification without known preferences. Ordinal replies use
the previous rendered option order. Replaying a reply to a question spends
one step and its stated cost, including replies that correct another field.
No conversation is stored outside the request.

Positive facts remain separate from exclusions and profile implications.
Explicit correction phrases can replace earlier choices. Multiple competing
values or uncertainty cues trigger a localized confirmation when feasible.
Clarifying an explicit conflict takes precedence over utility ranking.
Contradictory or unsupported evidence, missing options and unresolved
conflicts without a question budget can cause abstention. Each turn rebuilds
the compatible profile subset from the full supplied catalog. VIII.43
selects utility-relevant questions among remaining fields. A stop decision
can still leave gaps when no question has positive net benefit.

Verification replays the same text rules, checks the dialogue binding and
compares the full result including the trace and hashes of underlying
policy outputs. This detects changes to the output but cannot independently
establish that a sentence was interpreted correctly. The underlying
VIII.42 policy uses its separate numerical verifier.

## Scope of evidence

The deterministic study covers 720 generated cases, 240 per locale, across
ordered pairs of fields, direct requests, exclusions, corrections, follow-up
answers and ordinals. All passed. It rejected 1,440 altered outputs. The
study uses fixed phrase combinations with two choices per field. Replaying
with a second Python hash seed produced identical reports and samples.
The 25 dedicated tests and 645 earlier regression tests passed locally.

This is a rule-based prototype. Unrecognized parts of a sentence can be
ignored if a known phrase is present. Quoting, long-distance negation,
complex alternatives, unfamiliar paraphrases and multiple simultaneous
preferences can be misread. The language is supplied by the caller.
There is no unrestricted language generation, model training, autonomous
execution or measured real-world dialogue accuracy.
