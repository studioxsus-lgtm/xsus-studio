# XSUS AI V4 — VIII.27 Advanced Evidence Verification & False Acceptance Reduction

## Scope and trust boundary

Independent experimental XSUS AI training and source verification on `feature/xsus-ai-core`; no change to main, public AI runtime, Hyper XSUS Core or Future XSUS Core. The previous VIII.26 is preserved. Its 4/4 workflow controls passed on 46049b6. In VIII.26 the text verifier wrongly accepted 5 unsupported cases on its own CLDR domain. This phase measures a **different** entity-disjoint domain and cannot claim a numerical same-benchmark improvement over that result.

Two distinct capabilities are built:

1. Learned **text-only matching** of a requested field, explicit entity marker, and quoted evidence. It estimates alignment, does not verify provenance, and only returns review/abstain.
2. **Fail-closed source proof** of an explicitly typed entity + field + literal candidate, against a separately initialized, immutable trusted registry. Each supplied record must exactly match a selected source snapshot record, including immutable revision, file path, Git blob SHA, JSON pointer, key/value selector and value. Duplicate/conflicting records, missing target evidence, unknown scope or any untrusted record cause abstention. The returned proof attests to that snapshot only; it does not assert universal factual truth. No arbitrary file fetch from user input, no execution of strings. Trust relies on the checked-in manifest, repository integrity and exact pinned-source replay.

An additional closed-grammar interface verifies that the **displayed question and displayed passage** are exact supported renderings of the verified typed target and all authenticated records. Text mutations or extra lines cannot reuse an otherwise valid proof. The explicit supported renderings are authored; this deterministic contract is not a general natural-language verifier, and arbitrary paraphrases safely abstain. No model is deployed or promoted to public answering. The rendered-proof diagnostic was added after the initial text study; the second run kept all training settings and weights exactly unchanged.

## Independent source and partitions

Verified nine new CLDR locale-display JSON files (English, French, Albanian × languages, scripts, territories) and original Unicode v3 license against their official immutable Git blob metadata at unicode-org/cldr-json commit 7d2b9cb11cec08f4d333ad73209deb3df0711c3b. Exact deterministic selection replay passes. 220 source entities, 880 exact key/name fields; 110 entity pairs split 65/22/23. Three languages of prompts and evidence; source locale independent from evidence prose language. Mixed-language and same-language evidence occur in every split. No entity crosses the splits; source domain and prose style retained in the audit. Questions/wording and all negative cases are constructed, not independently human-labelled QA.

| Split | Entities | Source fields | All authored scenarios | Source-supported |
|---|---:|---:|---:|---:|
| Train | 130 | 520 | 28,080 | 3,120 |
| Calibration | 44 | 176 | 4,752 | 528 |
| Challenge | 46 | 184 | 9,936 | 1,104 |

Eight negative families per requested field: wrong entity, wrong field, both wrong, removed target, forged value, forged provenance, conflicting target, duplicate target. All candidate values occur as exact quoted spans in the document (including negatives). The last source-authentication negatives can be textually indistinguishable from valid answers; never treat those as independently learnable from text alone.

## Learned heads and evaluation

- Four persisted new CPU heads, 68,724 stored float parameters (including normalizers), verified shape/hash and no-pickle NPZ. Field classification: four-way char/word hashed logistic model; exact entity key masks and 43 text-only features, trained group-out-of-fold. No source metadata, gold target fields or labels used as claim inference features.
- 6,240 query/line field training instances. Train claim heads only on 21,840 visible cases, 3,120 positive and 9,360 same-document contrastive pairs. Three entity-group disjoint folds, refit field and IDF on all training groups. One logistic head, two 43→32→1 shared-logit MLPs with 140 Adam updates: seed 827 loss 1.72648→.02457, pair .96748→.000155; seed 1827 loss 1.71363→.03295, pair .98305→.000191. Independent exact checkpoint reload and repeated training produced equal SHA-256 for all four heads.
- VIII.26 reference is reconstructed only on its preceding train groups, **recalibrated on new calibration** for transfer comparison, not tuned with challenge. All text thresholds locked on calibration before challenge; visible policy excludes forged-value/provenance negatives, separate full calibration tests whether the same text-only models can safely accept claims in the presence of provenance attacks.
- Held-out field classifier: 2,208 authored query/line instances (736 per language), 100% within the controlled template set. This is not a measure of general linguistic understanding.

### Held-out visible text matching

1,104 supported + 6,624 visibly constructed unsupported cases. AUC is raw score discrimination; strict acceptance thresholds locked on visible calibration.

| Model | AUC | Strict accepted correct / unsupported |
|---|---:|---:|
| VIII.26 out-of-domain reference | .6450 | 0 / 0 |
| Span-only | .5000 | 0 / 0 |
| Keyed lexical anchor | .7898 | 0 / 0 |
| Keyed field alignment | .8211 | 0 / 0 |
| Linear binding | 1.0000 | 0 / 0 |
| Contrastive | .9944 | 364 / 0 |
| Guarded contrastive | .9944 | 547 / 0 |

Guarded coverage 49.55% (EN 243/368, FR 137/368, SQ 167/368), with zero wrong acceptances in this visible subset. Linear ranks the constrained examples extremely well but its strict calibration rejects them all; no promotion. **Full challenge** when source-authentication negatives are included: guarded contrastive with visible policy accepts 547 correct and 858 wrong (547 forged provenance + 311 forged values); full-policy calibration forces every text-only variant to abstain. This is direct evidence why text-only confidence cannot authenticate claims; report all outcomes, not only favorable subset.

### Source snapshot verification (deterministic, not learned)

Same 9,936 challenge scenarios, given explicit typed requests and trusted snapshot registry: 1,104/1,104 supported accepted for review and 8,832/8,832 unsupported rejected. No false acceptance in the designed contract. A further 3,128 typed proof stress cases (17 fixed mutation families over 184 challenge source fields) reject every case. The rendered proof additionally rejects 1,472 text-only modifications (8 mutation families) while preserving the original 1,104 supported and 8,832 unsupported decisions. These correlated cases are not independent population samples; 23 entity-pair challenge groups. The group-level descriptive upper-bound diagnostic for zero error groups is .1221; zero observed errors is not a guarantee of zero future errors.

The registry contains all selected source facts by definition as an authorized lookup, whereas learned model fitting sees only training group text. Thus source proof and model evaluation measure different capabilities. The authored cases assume the pinned snapshot is authoritative for its own literal labels. No claim is made about current facts, arbitrary source credibility, human answerability, or adversarial natural prose. The registered API remains experimental review-only, with no generated answers.

## Reproduction

`python training/xsus/proof_replay.py --download` (immutable source verification).
`python -m unittest discover -s training/xsus -p test_proof.py -v`.
`python training/xsus/proof_study.py --output artifacts/xsus-proof-v17`.
Dedicated Actions pipeline checks pinned scientific dependencies, all relevant prior regressions, exact source replay, fitted checkpoint reload, and the typed/rendered proof contract. General CPU discovery works without scientific packages: standard-library source-proof tests still run. Full training metrics, thresholds, predictions and model weights are retained in the separately verified checkpoint. See `data/xsus-proof-v17/comparison-report.json`.
