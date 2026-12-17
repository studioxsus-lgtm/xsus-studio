# XSUS AI V4 — VIII.21 Multilingual Semantic Representation & Evidence Corpus

## Scope and reproducibility

Experimental offline study on the feature/xsus-ai-core branch only. No public
runtime, XSUS AI deployment configuration, or other core has been modified.
No external language-model weights or LLM APIs are used by training or inference.

The actual parallel-source corpus has 1,636 aligned SQ/EN/FR triplets (4,908
texts): Jitsi 616, DELTA application 608, DELTA content 412. Data came from
the pinned upstream Git commits recorded in provenance.json; see the original
Apache-2.0 licences and ATTRIBUTION.md. Alignment uses stable message IDs,
with strict filtering and exact normalised deduplication per language. The
split uses source-and-namespace groups, not shuffled individual strings:
1,178 training (48 groups), 188 reserved calibration (35 groups), and 270
challenge (32 groups); the middle set was not used for fitting or thresholding
translation retrieval. This is localisation data, not a general language or
human-certified translation corpus.

Fresh evidence-source manifest: 16 individually sourced topics, 6 calibration
and 10 challenge, with original paraphrases in the three languages, direct and
reworded questions, unsupported questions and plausible rival answers.
54 previously sourced topics are reused exclusively in development: 40 for
evidence encoder adaptation and 14 for verifier training. Challenge consists
of 270 retrieval views (180 answerable, 90 unsupported) and 180 evidence-proposal
pairs. These are multi-view observations clustered over just ten topics, not
independent trials. Source URLs are recorded; factual paraphrases, translations
and labels were not independently reviewed.

## Trainable representation

A from-scratch NumPy encoder with 4,096 hashed subword identifiers, 32 embedding
dimensions, up to 40 tokens, three-position contextual transform, tanh,
learned attention and L2-normalised embeddings: 134,208 trainable parameters
per encoder. Manual gradients tested against finite differences. Symmetric
contrastive InfoNCE + Adam; seeds 17 and 41 independently trained for 12
epochs (600 updates) on parallel translations. Training loss decreased from
2.53157 to 0.103895 and 2.49199 to 0.10210 respectively. Two adapted
checkpoints and two scratch evidence controls were then trained for 36 epochs
(108 updates each) on the 40 development topics. Six independently saved
encoder checkpoints and twelve fitted binary verifier checkpoints.

For each of six variants, retrieval and proposed-answer verifiers were fit
only on the 14 reserved verifier-development topics. Threshold and margin
were locked on six separate evidence-calibration topics before challenge
evaluation. Reject-all is a permissible outcome. Candidate retrieval is NOT
answer generation or factual entailment; the offline runtime returns a
candidate document or abstains, and always flags sourceTruthVerified=false
and productionReady=false.

## Frozen challenge results

Translation columns count correct first and within first five of 270
candidates x six directed language pairs. Factual retrieval is raw top-1
of 10 candidates for the 180 answerable views. Accepted evidence is measured
after the pre-locked verifier policy; unsupported queries count as errors
if accepted. Pair classification uses 180 candidate proposals.

| Variant | Translation top-1 /1620 | Top-5 /1620 | Evidence top-1 /180 | Cross-language /120 | Correct accepted | Wrong accepted | Proposal correct /180 | False supported /90 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Lexical | 640 | 900 | 145 | 89 | 0 | 0 | 131 | 17 |
| Random encoder | 106 | 239 | 47 | 22 | 0 | 0 | 127 | 17 |
| Parallel | 714 | 1064 | 43 | 19 | 12 | 0 | 125 | 16 |
| Scratch evidence | 105 | 239 | 55 | 28 | 0 | 0 | 123 | 18 |
| Adapted | 648 | 1004 | 50 | 25 | 7 | 1 | 127 | 18 |
| Fixed hybrid | 771 | 1104 | 70 | 31 | 0 | 0 | 127 | 18 |

Hybrid translation retrieval improves over the lexical baseline by 131
correct first matches (+8.09 percentage points). Parallel encoder improves by
74. These gains do not transfer to factual retrieval: the lexical baseline is
substantially stronger. The parallel policy accepts 12 correct evidence
documents across six topics with zero observed wrong, while abstaining on
168 answerable and all 90 unsupported views. Even under an independence
assumption, the one-sided 95% diagnostic upper bound for topic-level error
is 39.3%; this assumption is not established by this study. Adapted accepts
one wrong candidate, and the other four policies accept none. Proposed-answer
verifiers still produce false positives.

## Validation and limitations

Local validation: 82 passing tests (22 semantic, 16 consistency, 13 grounding,
18 evidence, 13 contextual); actual held-out accepted-document and missing
evidence replay passed after checksum-verifying the experimental weights.
See comparison-report.json for direction-specific results, input hashes,
checkpoint checksums and locked policies. CI recreates checkpoints and full
predictions. Dataset audit identifies exact split disjointness, not conceptual
independence. Short localisation strings, hash collisions, 40-token
truncation, small candidate pools, and possible shared concepts between
source topics limit generalisation. Pair labels do not establish logical
entailment. No independent factual or translation review. This phase is a
real representation-learning experiment, not evidence that XSUS AI is now
a general language model or a safe factual answer generator.

## Promotion decision and next phase

**Do not promote.** VIII.22 should develop domain-aligned contrastive evidence
learning and hard-negative verification, using a larger traceable, legally
reusable factual corpus with source/topic-disjoint challenge data. Deliberately
test confusable passages and multilingual paraphrases; retain lexical and
scratch controls, independent verification, abstention and no production
promotion without meaningful coverage and independently reviewed evidence.
