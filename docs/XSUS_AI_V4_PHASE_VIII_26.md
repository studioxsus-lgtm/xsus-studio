# XSUS AI V4 — VIII.26 Grounded Query–Relation Alignment & Multilingual Evidence

Experimental CPU research, only the XSUS AI Core feature branch. Parent VIII.25 remains unchanged. No public runtime, production service configuration, Hyper/Future Core or main integration.

## Two independent supervision tasks

1. **Direct syntactic relation alignment**: selected genuine Universal Dependencies EN EWT, FR GSD, SQ STAF sentences. Every annotated role is aligned to a contiguous exact raw surface token. Given an explicit predicate word index and requested nsubj, obj or obl relation, score every other word. If a direct role is annotated but its token cannot align, discard that query rather than treat it as absent. Inputs contain no gold role offsets, gold POS, source identifier or annotated dependency tree. Absent-role negatives mean the requested *direct* role is absent in upstream syntax; they are not semantic negation.
2. **Structured evidence relation binding**: pinned Unicode CLDR data with 220 entities and 743 exact source fields (currency code, fraction digits, unique open-ended tender-region code, narrow symbol where explicit; unit identifier, base unit and literal factor). Queries and structured evidence lines with quoted values are authored multilingual patterns. Two entities per passage. Construct unsupported exact-span negatives from wrong entity, wrong relation, both, or removal of target evidence. All positives correspond to source record fields; not independently human-labelled QA or independent factual entailment. Values are not asserted as current monetary information or executable conversions.

Source attribution, immutable commits, original licences, Git blob fingerprints and extraction code are in data/xsus-relation-v16. Local exact source replay verified. The UD selection contains 1,341 sentences (train 772, calibration 297, challenge 272), 5,123 directly annotated links, and 86 Albanian sentences (52/17/18). Official EN/FR partitions, normalized text and document/proxy-group isolation; French proxies do not establish original article-level isolation. Albanian author isolation yields only 4/1/1 author groups. No independent reader annotation or broad SQ benchmark. Source/domain/phrase style/entity splits are fixed before fitting.

## Model fitting and checkpoint

- 5,256 relation text examples from 438 train source fields, 12,696 train claims (2,628 source-supported) and 7,440 same-document claim pairs. Three entity-group folds: downstream features built from out-of-fold relation classifier and IDF, final relation model and IDF refit on all train groups. Six-class hashed char/word logistic classifier (values removed from evidence text); 30-feature query/evidence local line association. Compare exact span, lexical, learned-relation heuristic, linear and two-seed shared-logit contrastive MLP ensemble. Each 30→32→1 MLP fits genuine unary + same-document pairwise loss for 140 updates; total loss 1.11866→.07325 and 1.43428→.07832. Pair loss .48068→.00618 and .70654→.00686.
- UD: 5,028 train queries (2,802 present, 2,226 absent), 111,307 candidate rows, 2,985 positive tokens, 11,940 constructed hard-negative pairs from annotated other-role tokens and nearby distractors. Compare nearest, 30-feature dense logistic, sparse context (32,768 hashed dimensions + numeric), and sparse context with symmetric contrastive pairs. Only surface context, requested role and language exposed.
- Seven new persisted NPZ heads with 166,260 stored float parameters including non-trainable normalization arrays, train-only IDF, per-array shape and SHA256 checks, no pickle, exact local reload score equality. Experimental prediction APIs are explicitly review-only/abstain; no generated answers or source-truth verification. Locked policies calculated only on calibration, written before challenge scoring. Strict zero calibration wrong acceptance; diagnostic permits <=2% calibration negative acceptance, not a held-out guarantee.

## Local challenge observations

Six-class authored query/evidence relation classification: 1,884 records, 87.10% accuracy, EN 92.36%, FR 83.76%, SQ 85.19%.

UD has 1,775 holdout queries, 973 with a present role, 802 absent. Ranking metrics are on present queries only.

| Variant | Top-1 | Top-3 | MRR | Strict correct/wrong |
|---|---:|---:|---:|---:|
| Nearest | 21.69% | 44.09% | .4048 | 0/0 |
| Dense surface | 34.84% | 71.02% | .5603 | 0/0 |
| Sparse context | 69.48% | 87.67% | .7969 | 0/0 |
| Contrastive sparse | 69.27% | 89.00% | .7993 | 0/0 |

Sparse context top-1 EN 72.73% (649 present), FR 63.56% (247), SQ 61.04% (77). Contrastive top-3 EN 89.98%, FR 88.66%, SQ 81.82%; SQ top-1 drops to 58.44%. Both strict and diagnostic policies abstain on every UD challenge query; the ranking gains do not prove calibrated answerability.

Structured claim challenge has 4,536 records (942 supported, 3,594 constructed unsupported) and 2,652 same-document pairs; counts below are correct / unsupported accepted.

| Variant | AUC | Pair ranking | Raw .5 | Strict | Diagnostic |
|---|---:|---:|---:|---:|---:|
| Exact span | .5000 | 50.00% | 942 / 3594 | 0 / 0 | 0 / 0 |
| Lexical anchor | .8545 | 86.76% | 939 / 1815 | 0 / 0 | 0 / 0 |
| Relation heuristic | .8605 | 93.40% | 909 / 2206 | 0 / 0 | 0 / 0 |
| Linear binding | .8993 | 92.85% | 825 / 1083 | 0 / 0 | 0 / 0 |
| Contrastive binding | .8638 | 90.91% | 874 / 2292 | 62 / 5 | 153 / 29 |

Contrastive strict coverage 6.58% of supported claims and five false acceptances across five groups. Strong relation/literal structural artifacts cannot justify general language understanding. The linear baseline has the best observed AUC and relation heuristic the best pair ranking; contrastive heads do not dominate. No model selection or threshold adjustment from this inspected challenge. These results explicitly fail production-promotion criteria. Continue with new independent multilingual negative evidence, role absence detection and calibrated acceptance without tuning to this challenge.
