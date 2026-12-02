# V9.12 — learned token-association retrieval experiment

Base commit: `1e23f131db6054cb3b0f90e2875edcb442cbc6d4`.
Experimental only. V9.10 release gate remains closed.

The model extracts a single substituted term pair from annotated phrase
pairs that share at least one anchor. At least two distinct positive examples
and no negative example are required to learn a symmetric link. Duplicate
tokenized examples are rejected. The learned inventory is bounded to 256
links. At inference, the existing V9.11 lexical selection is preserved. Only
when it abstains for zero lexical evidence does the model compare learned
links; a unique best candidate with two distinct query-to-document matches
is required. Bipartite matching avoids counting one target word twice.
The fallback candidate explicitly requires clarification and is not a verified
answer, identity or semantic equivalence. No live routing is changed.

```sh
python -m languages.en.evaluation.context_association_v912 --output /tmp/xsus-association-v912.json
python -m unittest languages.en.tests.test_context_association_v912
```

Sixteen original annotated phrase pairs yielded six learned links. Eight
new synthetic retrieval cases use novel combinations of these learned terms;
exact tokenized phrase overlap is checked against the new and frozen V9.11
evaluation sets. This is compositional recombination of known substitutions,
not discovery of unseen semantics or independently annotated generalization.

| Suite | Metric | V9.11 | V9.12 |
|---|---|---:|---:|
| New (8 cases) | Candidate accuracy including abstention | .500 | 1.000 |
| New | Candidate coverage | .125 | .625 |
| New | Wrong candidate selections | 0 | 0 |
| Frozen V9.11 (12 cases) | Candidate accuracy including abstention | 1.000 | 1.000 |
| Frozen V9.11 | Candidate coverage | .500 | .500 |

Training took 0.000708 s; traced allocation peak 43,023 bytes, not total
process RSS. New-suite retrieval took 0.001179 s for baseline and 0.001490 s
for candidate. Coverage means a candidate was returned, not that a final
answer was authorized or verified. Checkpoint SHA-256:
`48ac35b8375a148d3c0664224855a372c566f37ee7e6a8fc74ec3664176f9574`.
It was serialized/restored and is stored only in evaluation. The narrow
fixture gate passed; no production promotion is authorized. Polysemy,
context-dependent substitutions, independent diverse corpora, natural
dialogues, Albanian V9 and V7/V8 unresolved gates remain open.
