# V10.25 — bilingual reasoning contrasts and selective uncertainty

Base commit: `d3599a6a6c64f9a11ffdb13d2e94f858cb28928b`.
Experimental only. **Neither candidate passes the promotion gate.**

## Data and method

Each language gains nine original fictional source groups (27 claims)
covering causal statements, chronological updates, permission scope and
missing evidence. The 12 new training claims join the 18 V10.24 training
claims. The six old validation claims select model weights. A distinct
six-claim calibration set selects temperature and abstention threshold;
the two nine-claim holdouts are never used for fitting or calibration.
Exact source-group isolation is checked within and across corpus versions.
The paired scenarios are authored, not independently annotated or a broad
reasoning benchmark. Data manifests pin hashes. No external model APIs.

The existing V10.24 three-class head is retrained with fixed L2
normalization of its two frozen neural representation blocks to restrain
scale differences across languages. Lexical features are unchanged.
The lexical-only ablation uses the same expanded training data.
The V10.24 checkpoint is evaluated using its original features.
Both new classifier variants perform 200 full-batch updates; validation
cross-entropy selects the epoch. Temperature is selected from 0.5, 1, 2,
4 by calibration-set log loss. The threshold maximizes calibration-set
coverage subject to at least two accepted examples and empirical accuracy
of at least 0.8. If no threshold meets those conditions, all decisions
are withheld. Abstention is distinct from the `insufficient` class.
Neither confidence nor truth is certified for production.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.claim_reasoning_experiment_v1025 --language en --output /tmp/en-reasoning.json
OPENBLAS_NUM_THREADS=1 python -m languages.claim_reasoning_experiment_v1025 --language sq --output /tmp/sq-reasoning.json
```

| Metric | EN | SQ |
|---|---:|---:|
| Head parameters | 1,182 | 414 |
| Training claims | 30 | 30 |
| Model-selection claims | 6 | 6 |
| Separate calibration claims | 6 | 6 |
| Selected epoch | 200 | 200 |
| Validation loss | .8488 | .7667 |
| Selected temperature | .5 | .5 |
| Selected confidence threshold | .5969 | .5980 |
| CPU experiment seconds | .597 | .423 |
| Peak traced allocations | 4,517,560 B | 1,282,700 B |

## Frozen results (without abstention)

| Suite | EN V10.24 | EN lexical | EN learned | SQ V10.24 | SQ lexical | SQ learned |
|---|---:|---:|---:|---:|---:|---:|
| Legacy correct / 9 | 3 | 6 | 6 | 7 | 6 | 6 |
| Legacy macro F1 | .167 | .556 | .556 | .783 | .639 | .639 |
| Reasoning correct / 9 | 3 | 4 | 4 | 4 | 4 | 4 |
| Reasoning macro F1 | .167 | .448 | .448 | .451 | .452 | .444 |

English improves over the previous neural head but ties its lexical
ablation; Albanian regresses on the legacy split and does not improve the
reasoning split. Neither meets the existing no-regression/improvement gate.

## Selective prediction and calibration failure analysis

| Split | EN accepted / cases | EN correct / accepted | SQ accepted / cases | SQ correct / accepted |
|---|---:|---:|---:|---:|
| Calibration | 3/6 | 3/3 | 2/6 | 2/2 |
| Legacy | 4/9 | 4/4 | 7/9 | 5/7 |
| New reasoning | 3/9 | 1/3 | 2/9 | 2/2 |

Calibration-set empirical accuracy does **not** carry over to holdout.
The English threshold accepts two wrong answers in the reasoning suite;
the Albanian threshold accepts two wrong answers in the legacy suite.
The Albanian reasoning 2/2 result has very low coverage and is not a
guarantee. Brier (sum over three classes), five-bin ECE and NLL are
computed before and after temperature scaling for every split. On the
reasoning holdout, EN Brier .594→.628 and ECE .136→.345 worsen; SQ Brier
.547→.544 improves slightly but ECE .128→.211 worsens. These small-sample
diagnostics show the risk of overinterpreting calibration. No claim of
reliable confidence, general reasoning or world truth is supported.

## Artifacts

| Head | SHA-256 |
|---|---|
| EN `evaluation/v1025-reasoning-experimental.json` | `222d4e92d1e44e417babd1f6b586f544953eb6d1680968da9c061bc2fc15ec22` |
| SQ `evaluation/v1025-reasoning-experimental.json` | `15a851cf9ffef54a3e787588de40b18dba8d9fc895ef298171aae0f34589d8a7` |

Matching reports contain confusion matrices, per-label recall, selective
coverage and raw decisions. Tests cover grouped split isolation, feature
normalization, fail-closed abstention and language/checkpoint binding.
No live routes, model registry, other cores or main branch changed.
Local regression: 3,164 English, 346 Albanian, 11 contracts and 554
integration tests passed (4,075 total).
