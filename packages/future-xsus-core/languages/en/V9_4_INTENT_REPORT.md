# V9.4 — explicit intent timeline and conversational state

Base commit: `79c029447c9f527036ec9e1ceebf1c07b6a77eff`.
Experimental only. V7, V8 and V9.1 checkpoint regression gates remain open.

The tracker reuses the English V6 intent classifier and V9.2 project-state
extractor. It records an ordered event for up to 100 retained historical user
messages: first complete explicit task, same intent type, changed intent type,
question, unresolved/clarification, cancellation signal or continuation
signal. The most recent complete explicit task is only a candidate, not an
active job. Questions and unrecognized messages do not silently replace it.
An explicit cancellation clears this candidate, without cancelling any real
work. Continuation requires clarification. A cancellation question is not a
cancellation. Each event has an absolute revision and previous/candidate task
revision. Structured issue identifiers, unmatched updates and contradictory
assertions are surfaced without inferring an issue's actual completion.

`ContextReaderV9.intent_timeline` shares existing owner/project/session scope,
excludes assistant turns, and rechecks authorization before returning.
Output is historical evidence, not execution authority; no work is performed,
no new persistence or production routes exist, and no external API is used.
English only. The host must enforce authenticated binding and atomic revocation.

## Verification

```sh
python -m languages.en.evaluation.context_intent_v94
python -m unittest languages.en.tests.test_context_intent_v94
```

Ten original format-controlled synthetic dialogues compare the V6 latest-only
classifier with the historical tracker. Labels describe explicit task candidates,
not confirmed user intent or actual task lifecycle. The benchmark is small,
authored, and not independently annotated. No new model was trained.

| Metric | Latest only | V9.4 timeline |
|---|---:|---:|
| Candidate intent matches | 4/10 | 10/10 |
| Candidate source revision matches | 4/10 | 10/10 |
| Clarification matches | 8/10 | 10/10 |
| Exact combined matches | 4/10 | 10/10 |
| Elapsed time, ten cases (s) | 0.000295 | 0.000799 |

Traced Python allocation peak: 4,175 bytes, not total process RSS. Timings
exclude the session service. General implicit goals, multi-intent tracking,
full task/target identity, intent calibration, temporal reasoning, learned
contextual representations and independent validation remain open. No open-domain
or production-readiness claim is made. V9 is incomplete.
