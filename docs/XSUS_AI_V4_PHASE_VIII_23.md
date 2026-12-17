# XSUS AI V4 — VIII.23 Advanced Domain Intelligence & Factual Verification

## Scope

Offline, feature/xsus-ai-core only. Parent VIII.22 commit
c25f51362a9165ac372d72752bc8d77c83af64a6 (its dedicated domain workflow
succeeded; Render live). No public runtime changes, external model APIs,
external pretrained weights or merges of independent XSUS cores.
The previous phase found serious errors under source shift, so this phase
separates catalog-scope routing from natural-document claim verification.

## Authentic natural-language corpus and independent partitions

Exact source Git blob hashes reproduced from the pinned SQuAD v2.0 public
development file and PIAF v1.0; Python extraction replay reproduces all
442 selected paragraph records. Original source text, question IDs, human
answer annotations and validated character offsets are preserved.
SQuAD includes crowd-authored impossible questions with plausible spans.
PIAF contains answerable human annotations, so its rival and missing-document
examples are constructed experimental negatives, not human-negative labels.
Select non-attack-specific general topics and filter bounded exact spans.
All data material remains attributed under the respective CC BY-SA terms;
see source manifest and licence directory. Wikipedia source titles/IDs retained.

| Data | Actual source paragraphs | Human QA annotations | Articles |
|---|---:|---:|---:|
| SQuAD EN | 225 | 1,350 (675 answerable, 675 impossible) | 25 |
| PIAF FR | 217 | 1,075 answerable | 96 |
| Total human QA | 442 | 2,425 | 121 |

Albanian test-only: 35 actual Wikipedia-derived sentences from UD
Albanian-TSA, with 35 authored QA probes, rivals and missing questions;
8 conservative thematic clusters, NOT known originating article IDs.
Source grammatical annotation is authentic, but QA labels are authored
experimental annotations, not independently human-reviewed. Full original
CoNLL-U source and notices are retained and Git blob verified. No AlbEval
or Belebele data used. This is a new internal evaluation, not an official
SQuAD or PIAF benchmark score.

Natural source article groups isolated across train (66 groups, 1,453
human QA annotations), calibration (28 groups, 486), and held-out challenge
(27 groups, 486). No SQ probe enters training or calibration. Positive
claim examples use a human-annotated answer span. Negative examples include
human-impossible plausible spans, another annotated answer to a different
question in the same paragraph (filter overlapping spans/aliases), and a
wrong document from another article within the same split where the
answer span is absent. These are evidence-support labels, not guarantees
about real-world factual truth. Wrong-document pairs and conceptual
overlap create dependence between groups.

Fresh in-scope challenge: 199 language entities not present anywhere in
VIII.22 corpus, 597 facts, original CLDR snapshot fields and names.
Exact parent source blobs verified; Python extraction reproduced the new
entities. Missing SQ/FR labels reuse the original English source label,
marked as fallback, not claimed translations. New natural wording and
near-scope questions in all three languages. The previous CLDR and city
challenge is now explicitly development/regression, not a new blind
challenge. Source-held-out SQ also tests unknown-catalog gating.

## Two independent mechanisms

### Catalog-scope gate

Positive scope is precisely known VIII.22 CLDR relations, not arbitrary
text about languages, geography, or factual truth. Unknown examples are
prior Natural Earth city relations (split by city country group), actual
natural questions/passage pairs, and confusable unsupported catalog
relations (population, capital, etc.) with genuine catalog evidence.
Training: 7,476 examples, 3,714 known / 3,762 unknown. Calibration:
1,621 (588 known / 1,033 unknown). Two fitted logistic gates (separate
question and document 8,192-dimensional hashed-character vectors,
with/without frozen relation-probability distribution, agreement and
entropy). Baseline: prior relation head max confidence. The gates never
see source identifiers, relation labels or answer keys as features.

### Natural claim verifier

Fixed parent and hard-negative independent XSUS encoders, no new external
weights. Text-only overlapping 26-word evidence windows, whole-span
matching, question and proposed-answer lexical/semantic alignment,
question relevance at span-bearing windows versus best other windows,
and relative rank/gap features. No gold offsets, IDs, labels, source or
split membership at inference. Compare span presence, 18-feature lexical
logistic, 33-feature hybrid logistic, and two independently trained
33→24→1 tanh MLP heads (841 learned weights/biases per head, excluding
normalisation statistics), class-weighted BCE, Adam and finite-difference
tested gradients. 80 epochs, 4,480 updates per seed on 3,548 candidate
claims (1,048 supported, 2,500 unsupported).

| Seed | Initial loss | Last loss |
|---|---:|---:|
| 823 | 0.57509 | 0.40192 |
| 1823 | 0.59450 | 0.39656 |

New checkpoints: two gates, two logistic claim heads, two MLP claim heads.
Frozen parent six encoders and relation classifier loaded with their
original audit information. All persisted checkpoints use safe NPZ
tensors, shape and SHA checks. Claim acceptance requires an exact whole
span, so the engine is an extractive proposal review, not free-form
entailment, answer extraction, generation or factual verification.

## Locked policies and results

Calibration only; strict threshold maximises correct acceptance subject
to zero wrong acceptance in calibration (reject-all possible). Secondary
diagnostic policy permits at most 2% negative acceptance in calibration,
not a production safety guarantee. Neither policy was tuned on challenges.
Group-level error bounds assume independent groups (not established).

### Scope, strict acceptance

| Variant | Prior-domain + held-out natural challenge: known /930; wrong /1156 | Fresh CLDR known /1791; wrong /597 | SQ natural wrong /70 |
|---|---:|---:|---:|
| Relation-confidence baseline | 360; 0 | 269; 0 | 0 |
| Text gate | 0; 0 | 0; 0 | 0 |
| Hybrid gate | 800; 1 | 1203; 0 | 0 |

Hybrid gate strict threshold .60, diagnostic .35, locked before challenge.
The hybrid accepts 67.17% of newly introduced in-scope catalog views
and no near-scope unknown among 597 in this specific challenge. It rejects
all 486 held-out natural EN/FR questions and all 70 SQ natural views from
the catalog route, but accepts one previously observed city-domain
unknown case in the mixed challenge (1/1,156 unknown overall).
Improvement over max-confidence baseline is coverage, not an error-free
OOD guarantee. Relation classifier confidence may capture technical
wording; scope gate is specific to these six catalog relations, not a
general domain classifier. Source shift and true free-form SQ remain
significant unknowns.

### Natural extractive claim, challenge

351 supported / 837 unsupported (1,188 total); SQ test 35 supported /
105 unsupported (140 total). Counts below are true/false accepted.

| Variant | EN/FR raw @.5 | EN/FR strict | EN/FR diagnostic | SQ raw @.5 | SQ strict |
|---|---:|---:|---:|---:|---:|
| Span presence | 351 / 486 | 0 / 0 | 0 / 0 | 35 / 70 | 0 / 0 |
| Lexical logistic | 230 / 161 | 0 / 0 | 17 / 12 | 0 / 0 | 0 / 0 |
| Hybrid logistic | 227 / 162 | 0 / 0 | 29 / 14 | 0 / 1 | 0 / 0 |
| Hybrid MLP | 291 / 249 | 0 / 0 | 33 / 12 | 34 / 19 | 0 / 0 |

MLP ROC AUC is 0.838 on internal EN/FR challenge and 0.937 on authored SQ
probes, but mixed easy absent-span negatives inflate AUC. Strict policy
(.95) accepts one correct claim in calibration, none in either challenge.
Raw threshold .5 incorrectly accepts 112 of 135 human-impossible SQuAD
proposals. Diagnostic threshold .90 still accepts nine of those 135 and
12 wrong claims overall; it is unsafe for factual generation. The SQ raw
34/35 correct support candidates coexist with 19 wrong accepted; the
strict policy refuses all. No production readiness. Natural QA passages
are genuine but source snapshot may be inaccurate or outdated.
No independently reviewed SQ QA or constructed-negative annotations.

## Validation

97 previous tests plus 16 new scope tests (113 local tests). Includes exact
source/test grouping, unseen catalog entities, provenance, source span
integrity, raw-text feature invariance to metadata, true wrong-document
guard, MLP gradient and updates, checkpoint tamper detection and
calibration-only split guard. The offline runtime loaded checksum-verified
checkpoints and replayed the actual fresh-known acceptance, SQ unknown
routing rejection, and SQ claim score. It never outputs a generated answer,
always flags experimental, productionReady=false, sourceTruthVerified=false.
The scope gate does not assert source truth; natural claim verification is
diagnostic independently of catalog routing.

CI reconstructs parent encoders on CPU using pinned dependencies, reruns
all regression tests, fits and calibrates the new mechanisms, scores
frozen challenges and exercises the runtime. Numerical differences across
CPU/BLAS builds are possible. Upstream dataset extraction replay run
locally against pinned raw sources; CI uses the committed verified subset
and pinned hash audit without upstream network downloads. CI integrity
success does not establish model quality.

## Promotion and next phase

**Do not promote.** VIII.23 improves narrow catalog routing, not general
factual reasoning. The natural-prose claim model cannot distinguish many
human-impossible questions from supported claims; strict abstention has
zero usefulness on both challenges. VIII.24 should train an answerability
and proposition-alignment mechanism explicitly on independent human
impossible/hard-negative QA, with source/article isolation, stronger
contrastive sentence-level supervision, separately held-out multilingual
QA and domain-shift calibration. Preserve diagnostic coverage/error
accounting; do not activate experimental models without credible
independent validation.
