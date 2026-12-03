# V10.22 — bilingual learned source-span extraction

Base commit: `c08abd2167720110865803a199e718bbefe38cca`.
Experimental only. Both learned heads are **rejected for promotion**.

## Architecture and data

The V10.21 generative weights are frozen. A new trainable linear softmax
head ranks every contiguous span of up to five source words, including
an explicit no-answer candidate. It uses seven lexical/position features
and two vectors derived from the corresponding frozen backbone: mean
contextual hidden state of the span and its elementwise interaction with
the separately encoded question. A lexical-only trained head is an
ablation, with the neural-vector coefficients kept exactly zero. The
other baseline always abstains (all logits tied at zero).

Byte-level BPE offsets are mapped back to source character offsets;
selected fragments are returned verbatim with start/end evidence indices.
The inference function never receives reference answers. A literal source
span is not proof of answer correctness or external factual truth. The
head can also select the explicit null candidate and return no answer.
No public routes, registry activation, external model APIs or paid compute.

Existing V10.21 source-grounded synthetic corpus is reused without
modification: 12 train, 4 validation, 4 holdout per language; the exact
source/answer digests are retained. The head fits only the training split;
validation chooses the trained epoch; holdout is scored after selection.
Data and learned coefficients are isolated by language, and the head
checkpoint verifies the corresponding language and backbone SHA-256.
This is not independent annotation or evidence of open-domain accuracy.

## Reproducible CPU training

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.grounded_span_experiment_v1022 --language en --output /tmp/en-span.json
OPENBLAS_NUM_THREADS=1 python -m languages.grounded_span_experiment_v1022 --language sq --output /tmp/sq-span.json
```

Full-batch gradient descent minimizes negative log probability of annotated
span(s) or abstention, with L2 regularization 0.01 and step size 0.08.
Selection uses validation marginal negative log likelihood. The two
heads and their lexical ablations each perform 160 optimizer updates.

| Metric | EN | SQ |
|---|---:|---:|
| Frozen backbone parameters | 1,083,268 | 164,996 |
| New learned coefficients | 391 | 135 |
| Best learned epoch | 3 | 11 |
| Learned validation loss | 2.7330 | 3.2142 |
| Lexical validation loss | 3.0697 | 2.7308 |
| Measured total CPU seconds | 0.651 | 0.531 |
| Peak traced allocations | 8,106,486 B | 2,004,770 B |

## Holdout results

| Metric | EN null | EN lexical | EN learned | SQ null | SQ lexical | SQ learned |
|---|---:|---:|---:|---:|---:|---:|
| Exact decisions (4) | 1 | 1 | 1 | 1 | 1 | 0 |
| Mean token F1 | 0.250 | 0.583 | 0.417 | 0.250 | 0.417 | 0.292 |
| Correct abstentions (1) | 1 | 0 | 1 | 1 | 1 | 0 |
| Total abstentions | 4 | 0 | 3 | 4 | 3 | 0 |
| Marginal loss | 4.1075 | 2.9606 | 3.2520 | 3.9060 | 3.2697 | 3.5241 |

The English learned head correctly abstains on missing information but
does not beat either baseline on exact decisions; the Albanian learned
head regresses. Partial token F1 also trails the lexical ablation in both
languages. No correct complete supported answer was extracted by either
learned head. The four-case holdout is small and repeatedly used in
V10.21/V10.22; these results do not establish independent generalization.
Neither learned head meets the promotion criteria. The architecture is a
working supervised pilot, not a reliable generative or extraction system.

## Artifacts

| Head | SHA-256 |
|---|---|
| EN `evaluation/v1022-span-experimental.json` | `82dc3fc242b81fa2efe471a668090ba02eb20427e15c5cc8137eed154e0e9b29` |
| SQ `evaluation/v1022-span-experimental.json` | `609c691550c83ccf49b46082f523bf9c10dc34760972ac8758ade9bc84237772` |

The corresponding `v1022-span-report.json` files contain actual metrics,
selected epochs and raw sourced fragments. Tests cover Unicode offsets,
span boundaries, gradients updating only the head, digest verification,
cross-language rejection and explicit abstention. Next: collect a larger,
human-reviewed source-question-answer dataset with independently selected
holdouts before scaling this head. No other cores or main branch changed.
Local regression: 3,155 English, 340 Albanian, 11 contracts and 554
integration tests passed (4,060 total).
