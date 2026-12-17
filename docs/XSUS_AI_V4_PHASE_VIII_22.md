# XSUS AI V4 — VIII.22 Domain-Aligned Contrastive Evidence Learning

## Scope and reproducibility

Offline experiment on feature/xsus-ai-core only. Parent VIII.21
(880dd002030265dc70f66957837fbec30bbc3e5c) completed all four GitHub
workflows; the Render service remained live. No external language-model
weights, third-party model APIs, public runtime changes or merges of
independent XSUS cores. Experimental weights are not installed into the
production runtime.

### Real factual data

17 upstream Git blobs (including licence notices) were independently
replayed from the exact content hashes pinned in provenance.json. The
source extractor reproduced **891** selected entity records byte-for-value
from those snapshots. Sources: Unicode CLDR 49 localisation and supplemental
data (Unicode-3.0 data-file licence; not the UTS #35 specification), and
Natural Earth's public-domain populated-place attributes. Full attribution
is retained. City names in SQ use the original Natural Earth name, not a
human-certified Albanian translation. The data are source snapshots, not
guaranteed current facts. CLDR likely subtags represent default locale
maximisation and do not imply that a language is confined to a territory or
script. A territory currency is included only when a single active tender
is recorded as of 2026-12-17 in the pinned snapshot.

Raw selection: 257 territory, 430 language, 204 city entities. Six city
entities with an exact name alias shared with a CLDR entity are excluded
from evaluation. Each usable entity has two or three supported snapshot
facts. No fabricated negative documents: each distractor is a true
source-derived statement about another relation or another entity.

| Split | Entities | Facts | Groups | Role |
|---|---:|---:|---:|---|
| Train | 414 | 1238 | 269 | Encoders and relation classifier |
| Verifier development | 103 | 307 | 69 | Ranker and verifier fitting (54 and 49 entities, respectively, group-disjoint) |
| Calibration | 66 | 196 | 46 | Lock abstention policies |
| Challenge | 104 | 310 | 69 | Unseen CLDR entities and held-out text templates |
| Source challenge | 198 | 594 | 158 | Natural Earth, all city relations unseen in training |
| Total included | 885 | 2645 | 611 | Six exact alias matches excluded |

Territory splits isolate entire subregions, language splits isolate entities
but not language families. Source challenge is independently sourced and
not used for optimisation, ranker fitting or calibration. Common geographic
concepts, names as relation values and repeated multilingual views can
still overlap. Templates are authored SQ/EN/FR realisations of selected
source facts (not independently human-audited); the four template patterns
are distinct but relation labels are reused between train and challenge.
Data licences, exact upstream file IDs, selection Python implementation
and a frozen corpus hash are committed. The accompanying checkpoint
contains the original 17 upstream files for local source replay.

## Genuine training and verification

Initialise independent seeds 17 and 41 from the two checksum-verified
VIII.21 parallel encoders (134,208 parameters each). Train an ordinary
in-batch contrastive control and a hard-negative variant, each for five
epochs, 260 updates and 6,190 positive-group visits; the hard-negative
variant additionally sees three distractor documents per visit. Same
positive schedule; no challenge samples in the optimizer. The hard
objective combines symmetric in-batch InfoNCE with row-wise positive
versus hard-negative log-softmax; manual gradients are finite-difference
tested. No external pretrained weights.

| Seed | Ordinary initial → last loss | Hard initial → last loss |
|---|---:|---:|
| 17 | 1.71145 → 0.53232 | 1.33261 → 0.39775 |
| 41 | 1.72204 → 0.50204 | 1.32424 → 0.38818 |

Loss scales differ between objectives; ranking outcomes, not loss magnitude,
determine relative performance. Six encoder checkpoints (two parent and
four adapted), an independently fitted multilingual relation classifier
(8,192 hashed character features), a sentence ranker, ten binary
verification checkpoints (five retrieval and five candidate-claim heads).
The hybrid ranker learns from lexical character overlap, parent/ordinary/
hard semantic scores, relation-probability agreement and token overlap.
The ranker and verifiers fit on disjoint groups of the verifier-development
split, separate from encoder and relation training. Features come from
input text and language equality, not hidden entity/relation IDs or gold
answer keys.

Each case uses four shuffled candidate documents with two true source
statements each. Hard negatives include same entity/wrong relation, other
entity/right relation, and other entity/wrong relation. For missing-evidence
cases the only relevant document is removed (three candidates remain).
For candidate-answer support, rivals may appear verbatim in an irrelevant
sentence, and a correct source answer may lack support in a wrong document.
Models score sentence alignment and proposed-answer matching, never
generate authoritative answers. The verifier threshold and retrieval
margin are locked on the calibration split, aiming for zero observed
wrong acceptance. Reject-all is allowed. All variants' policies are frozen
before either challenge.

## Frozen challenge outcomes

Raw retrieval top-1 is the relevant document in first position before
abstention. Nine directed language pair views per fact; each case also
has a missing-evidence counterpart.

| Variant | CLDR top-1 /2790 | Cross-language /1860 | CLDR correct / wrong accepted | Natural Earth top-1 /5346 | Natural Earth correct / wrong accepted |
|---|---:|---:|---:|---:|---:|
| Lexical | 1817 | 1133 | 229 / 4 | 4699 | 4013 / 2280 |
| VIII.21 parent | 1139 | 685 | 140 / 5 | 2621 | 623 / 133 |
| Ordinary adaptation | 1790 | 1024 | 0 / 0 | 2928 | 0 / 0 |
| Hard-negative adaptation | 1847 | 1080 | 12 / 0 | 2969 | 65 / 42 |
| Learned hybrid | 2406 | 1521 | 270 / 2 | 3734 | 901 / 976 |

On the in-domain challenge the hybrid improves raw top-1 from 65.13%
(lexical) to 86.24% (+21.11 percentage points), including 1,521/1,860
cross-language matches (81.77%). Hard-negative adaptation also improves
over the ordinary control by 57 correct top-1 selections, demonstrating a
modest measured benefit from the hard-negative objective itself. The hybrid
combines multiple learned and lexical signals; improvement must not be
attributed solely to the neural encoder.

Transfer to the unseen city source is weak: hybrid raw top-1 is 69.85%,
below lexical 87.90%. Hybrid locked verifier accepts 976 wrong documents,
out of 1,877 acceptances; its in-domain zero-wrong calibration does not
guarantee valid out-of-distribution performance. Hybrid CLDR accepts 270
correct and 2 wrong; hard-only accepts only 12 correct, none wrong, high
abstention. None is suitable for promotion. At the group level the hybrid
errors occur in 2 of 55 accepted CLDR groups and 157 of 158 accepted city
groups, so observations are not independent; report's 95% diagnostic
bounds assume independence and are not safety guarantees.

Candidate claims: 11,160 CLDR (2,790 supported, 8,370 unsupported) and
21,379 city (5,346 supported, 16,033 unsupported). On the CLDR challenge
hybrid raw classification at threshold .5 is 9,917/11,160, exceeding the
all-negative baseline 8,370/11,160. However, the separately locked claim
policy rejects **all** proposed answers, including every supported one.
On city the hybrid raw classification is 15,231/21,379, below the
all-negative baseline 16,033/21,379; locked policy also rejects all.
No claim of factual entailment, generation or reliable answer verification.

## Validation

97 local tests passed: 22 semantic, 16 consistency, 13 grounding, 18
evidence, 13 contextual, 15 domain evidence. Test coverage includes
source digest, group/source separation, all directions, hard-negative
structure, the grouped gradient, real optimizer update, checksum and
shape guards, calibration leakage guards and offline runtime. A genuine
held-out accepted case and missing-evidence version reproduced saved
retrieval probabilities and claim diagnostics from loaded checkpoints.

The CI workflow recreates all weights and the two challenges using pinned
CPU dependencies and parent VIII.21 parallel training. Exact source data
selection was reproduced locally from the pinned snapshots; CI checks
the committed selected corpus hashes without upstream network dependencies.
Numerical variation across CPU/BLAS builds is possible. Workflow integrity
success does not establish model quality. Full detailed predictions and
report in the checkpoint, compact per-direction aggregates and hashes in
comparison-report.json.

## Promotion decision and next step

**Do not promote.** Small controlled candidate pools and fixed language
templates favour matching. Real free-form evidence and independent
annotation have not been tested; underlying 32-dimensional representation
and 40-token input limit remain restrictive. Source-derived truth
is distinct from verified real-world truth, and city relations were unseen
during fit. Runtime accepts exactly the evaluated 3–4 candidates with two
sentences each and never emits a generated answer; all results marked
experimental, productionReady=false, sourceTruthVerified=false.

VIII.23 should prioritise source/domain-shift detection and independently
calibrated evidence/claim verification, with a new disjoint corpus of
natural-form documents and genuinely confusable facts, independently
reviewed labels where feasible, explicit rejection of unknown domains,
matched coverage/error metrics and no activation before a credible
blind challenge.
