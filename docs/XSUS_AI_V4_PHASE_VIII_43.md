# XSUS AI V4 VIII.43 — Knowledge gaps and multilingual clarification

This experiment derives clarification questions from a structured app
brief. The four fields are Platform, Storage, Access and Language.
The caller supplies complete candidate profiles and any known facts.
A missing field becomes a gap when plausible profiles disagree about it.
Agreement across remaining profiles marks a field as implied within the
catalog. It does not confirm the user's actual preference.

## Example

Run from the experiment root with PYTHONPATH=training/xsus.

```python
from clarification_model import reason, verify
from clarification_study import example

brief = example()
r = reason(brief, 'sq')
assert r['question'] == 'Për cilën platformë e dëshiron aplikacionin, Android apo iOS?'
assert verify(brief, 'sq', [], r)
history = [['Platform','iOS']]
next_turn = reason(brief, 'sq', history)
assert next_turn['selected'] == 'BuildB'
assert next_turn['implied'] == {'Storage':'Cloud'}
assert verify(brief, 'sq', history, next_turn)
```

The example pairs iOS with cloud storage in one synthetic profile.
This association is specific to the example. No platform implies a
particular storage technology in the engine itself.

## Contract and assumptions

Provide a dictionary with these six keys.

- profiles maps one to eight symbolic profile IDs to complete field maps.
- costs maps each included field to an integer from 0 to 24.
- known maps confirmed fields to canonical option IDs.
- payoffs maps one to eight terminal decisions to rational payoff strings
  for every profile, following the VIII.42 contract.
- horizon allows zero to four clarification turns.
- budget allows zero to 24 cost units on each path.

| Field | Option IDs |
| --- | --- |
| Platform | Android, IOS, Web |
| Access | Personal, Team, Public |
| Language | SQ, EN, FR |
| Storage | Local, Cloud |

Profiles compatible with known facts receive equal weight. Each generated
question reveals one field deterministically. VIII.42 evaluates all available
sequences, subtracts question costs and chooses an optimal decision or
question. Ties favor stopping, then symbolic order among informative
questions. A free question may become redundant when correlated fields
have already been answered. The renderer skips such tied choices.

The result exposes gaps, implied fields, surviving profile IDs, remaining
budget, chosen decision or question, localized options and the reason
for stopping. The language argument is sq, en or fr. History is an ordered
list of selected field and answer pairs in the same locale. Supply canonical
IDs or localized labels. The parser normalizes Unicode, case and spaces.
Unrecognized answers, out-of-order replies, incompatible facts and failed
policy verification yield abstention. An exhausted budget can leave gaps.

The verifier checks the original policy with the VIII.42 verifier and
reconstructs the localized response using the shared renderer. A separate
partition-based reference computes utilities directly from profile groups.
No open-text intent extraction, arbitrary question generation, external
messaging, learned priors or production routing is included.

## Measurements

Seed 843031 generated 400 distinct synthetic briefs with four profiles
and two fields per brief. Each brief was rendered in three languages.
All 1,200 initial comparisons passed. There were 438 questions and 762
stops, 876 first-answer continuation checks and 3,600 rejected output
mutations. The language variants share underlying briefs. These checks
cover the controlled catalog and do not measure unrestricted conversation.
All 23 dedicated tests and 622 previous tests passed locally. A second
hash seed produced byte-identical reports and sample certificates.
