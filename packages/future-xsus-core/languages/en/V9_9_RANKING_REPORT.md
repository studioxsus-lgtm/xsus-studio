# V9.9 — temporally directed learned lexical tie-breaking

Base commit: `3f89798530a8213a4d57cad5fa757ac49e53068d`.
Experimental only. V9.1/V9.5 ranking regressions motivated this experiment.

The model preserves strict lexical Jaccard ordering. A scalar trained with
pairwise logistic optimization changes only the ordering of exact lexical
ties for explicit earliest/original/initial/first versus current/latest/most
recent cues. Mixed or absent cues preserve the baseline recency order.
"Previous" is not equated with earliest. Earlier/later means exchange order,
not verified event time. No external API or runtime integration is introduced.

Six original authored training scenarios and eight newly authored held-out
scenarios are checked for exact tokenized overlap with both frozen V9.1 and
V9.5 evaluation sets. All are synthetic format-controlled fixtures; semantic
contamination and independent annotation are not established.

```sh
python -m languages.en.evaluation.context_rank_v99 --output /tmp/xsus-context-v99.json
python -m unittest languages.en.tests.test_context_rank_v99
```

| Suite (8 cases each) | Metric | Lexical | V9.1 | V9.5 | V9.9 |
|---|---|---:|---:|---:|---:|---:|
| New | Top-1 accuracy | .625 | .625 | .625 | 1.000 |
| New | F1@3 | .545 | .545 | .545 | .545 |
| V9.1 | Top-1 accuracy | 1.000 | .875 | .875 | 1.000 |
| V9.1 | F1@3 | .545 | .424 | .485 | .545 |
| V9.5 | Top-1 accuracy | .625 | .625 | .625 | .875 |
| V9.5 | F1@3 | .500 | .500 | .500 | .500 |

Training took 0.00234 s. V9.9 retrieval for V9.1's eight cases took 0.00975 s
versus lexical 0.01013 s. Traced Python allocation peak for the experiment was
291,952 bytes, not total process RSS. Timings are local and exclude the
session service. No meaningful latency superiority is claimed.

Checkpoint SHA-256: `c4d97e309c1151c4c2a1815ebb7ad3f4cbfafdf7a8e0a576d7c2137a77dff50c`.
The candidate was serialized and restored before evaluation and remains in
the experimental evaluation directory. It passed the narrow fixture gate
(new top-1 improvement, no top-1/F1 regression on frozen suites). It is NOT
promoted to production: lexical ties, quoted/metalinguistic cues, event time,
natural-language ambiguity, large independent dialogues and broader
generalization remain unverified. V7/V8 unresolved gates remain open.
V9 is incomplete; further independent quality and safety evaluation is needed.
