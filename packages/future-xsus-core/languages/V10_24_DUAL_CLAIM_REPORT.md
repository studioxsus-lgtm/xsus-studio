# V10.24 — bilingual source-relative claim verification

Base commit: `443ab1a57b887931bdd040b8aa240ead08406d42`.
Experimental only. No production authorization or external truth claim.

## Data and method

Each language has 11 original fictional source groups with three claims
per source (supported, contradicted, insufficient). The source groups,
not individual claims, are partitioned into 6 train, 2 validation, and 3
held-out groups. Thus each language uses 18/6/9 balanced claims, with no
shared exact source between splits. Manifest and corpus digests are pinned.
The paired bilingual scenarios are synthetic and not independently
annotated. They do not measure unrestricted logical reasoning or actual
world truth. No third-party data or external model API used.

Frozen V10.21 Transformer representations are reused independently for
each language. The trainable three-class softmax head uses ten lexical
features (including numeric and negation cues), plus absolute difference
and elementwise product of separately encoded source and claim hidden
means. The lexical ablation trains the same objective with the frozen
representation coefficients held at zero. The constant comparator
always predicts the first class. Each trained head runs 200 full-batch
gradient updates with step size .08 and L2 regularization .02. Validation
cross-entropy selects the epoch; the holdout is scored after selection.
These features cannot prove entailment, temporal scope or real-world
contradiction. The inference contract explicitly requires human review
and does not certify truth or calibrated confidence.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.claim_experiment_v1024 --language en --output /tmp/en-claim.json
OPENBLAS_NUM_THREADS=1 python -m languages.claim_experiment_v1024 --language sq --output /tmp/sq-claim.json
```

| Metric | EN | SQ |
|---|---:|---:|
| Frozen backbone parameters | 1,083,268 | 164,996 |
| Trainable head coefficients | 1,182 | 414 |
| Selected epoch | 1 | 200 |
| Validation loss, learned | 1.1398 | .6663 |
| CPU experiment seconds | .339 | .229 |
| Peak traced allocations | 3,282,594 B | 968,858 B |

## Frozen holdout

| Metric | EN constant | EN lexical | EN learned | SQ constant | SQ lexical | SQ learned |
|---|---:|---:|---:|---:|---:|---:|
| Correct (9) | 3 | 6 | 3 | 3 | 6 | 7 |
| Accuracy | .333 | .667 | .333 | .333 | .667 | .778 |
| Macro F1 | .167 | .556 | .167 | .167 | .639 | .783 |
| Supported recall | 1 | 0 | 0 | 1 | .333 | .667 |
| Contradicted recall | 0 | 1 | 0 | 0 | .667 | .667 |
| Insufficient recall | 0 | 1 | 1 | 0 | 1 | 1 |

The learned English head collapses to insufficient evidence and fails
the measured comparison. The Albanian head improves macro F1 and does
not reduce any per-class recall against the lexical ablation, satisfying
the narrow fixture comparison gate. It still misclassifies two of nine
claims and has no independent external validation. Neither candidate is
promoted. The small test resembles training scenarios; results cannot
establish broad claim verification capability or reliable factuality.

## Artifacts

| Head | SHA-256 |
|---|---|
| EN `evaluation/v1024-claim-experimental.json` | `3e437df6826316a9c9f467d719cedc82a874a1260685c64b45100bc97e57e19c` |
| SQ `evaluation/v1024-claim-experimental.json` | `e62b5f4183dbd661be77bd3a81725999e4244ccd4b93b2b5a3b0983c3bb6fc6e` |

Matching reports contain confusion matrices, precision/recall/F1 per
label, and per-case decisions. Tests verify grouped split isolation,
lexical ablation, language and backbone compatibility, and lack of truth
or production claims. Manifest validation was added after the initial
measured run without changing the exact digested corpus. No live routing,
active model registry, Hyper XSUS Core, XSUS AI Core or main changes.
Local regression: 3,161 English, 344 Albanian, 11 contracts and 554
integration tests passed (4,070 total).

Next: larger, varied human-reviewed claim corpora and independent
holdouts with temporal, causal and negation cases; do not treat these
fixtures as scientific proof of general reasoning.
