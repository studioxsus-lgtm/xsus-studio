# XSUS AI V4 VIII.45 — Multi-intent recognition for app requests

This experiment maps Albanian, English and French phrases to operations
and features. Call reason with a list of one to eight user turns and the
desired response locale. The optional brief uses the VIII.43 catalog.
When supplied, VIII.44 handles platform, storage, access and language.
The experiment never performs the requested operation.

## Example

Run from the experiment root with PYTHONPATH=training/xsus.

```python
from intent_model import reason, verify
from dialogue_study import example

brief = example()
turns = ["Krijo aplikacion Android me porosi dhe klientë, pa pagesa"]
r = reason(turns, "sq", brief)
assert verify(turns, "sq", r, brief)
assert [x["target"] for x in r["requested"]] == ["app","orders","clients"]
assert r["prohibited"] == [{"operation":"add","target":"payments"}]
assert r["context"]["selected"] == "Storage"
assert not r["actionsExecuted"]
```

## Interpretation

The six operations are create, add, remove, edit, test and publish.
The twelve feature groups cover tasks, orders, clients, menu, bookings,
payments, notifications, reports, login, search, inventory and export.
The app itself can be the target. A bare feature defaults to an addition.
A bare app mention defaults to creation. These defaults are assumptions
and should be reviewed before any downstream use.

The parser normalizes accents and case, matches a bounded synonym lexicon,
and tracks local verbs, negation, conjunctions, uncertainty and correction
phrases. It records spans in normalized text. Requested operations and
prohibitions are separate. Opposing operations on the same target or
explicit alternatives can trigger a clarification. A bare feature can
complete one missing verb target or select a pending alternative with
a common operation. Repeated equivalent mentions are collapsed.

The output includes requested and prohibited lists, unresolved issues,
optional question and brief context, and a trace bound to the input.
Verification replays the same rules and checks normalized phrase evidence.
This can detect output edits. It cannot certify the user's actual intent.

## Local checks

The synthetic study combines ordered pairs of twelve distinct features
with five phrase frames in three languages. All 1,980 cases passed,
including 396 alternative follow-ups. All 3,960 output mutations were
rejected. Three additional examples connect to VIII.44. The report and
sample outputs matched across two Python hash seeds. The 25 dedicated
tests and 670 previous tests passed locally.

## Limits

This is a dictionary and rule-based prototype. The benchmark reuses fixed
sentence patterns. It does not measure general semantic understanding.
Unknown words may be ignored inside recognized requests. Complex negation,
quoted examples, ambiguous pronouns and overlapping alternatives can
be misclassified. A clarification may require a new explicit correction.
The operations carry no authorization, and a parsed response should never
be used directly as executable instructions. No training or production
integration is included.
