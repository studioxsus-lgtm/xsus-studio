# VIII.20 — Evidence Calibration & Open-Context Reliability

**Branch:** feature/xsus-ai-core. **Implementation:** complete offline. **Reliability objective:** not met. No production promotion, no changes to main, existing inference, or other cores.

## Design

VIII.19 showed severe source-domain transfer failure. VIII.20 tests whether a separate answer-correctness verifier and conflict-aware ranker improve selective extraction. The existing 105 span features are extended to 129 with weighted within-context question overlap, lexical proximity, shape, negation cues and a structural rival signal. The rival signal compares sentences that have the same normalized surrounding tokens and different spans; this catches some literal competing claims, not general semantic contradictions. Candidate answers still consist of at most five words, with exact offsets in the supplied text. The 3-seed, 24-hidden-unit MLP ensemble has 3,145 learned parameters per member. A separately fitted 138-parameter logistic verifier learns candidate correctness on disjoint development groups. The output score is not a probability of independent factual truth. No outside inference or pretrained model.

## Dataset and provenance

- Prior VIII.19 source topics (28) are reused only as development. 18 topic groups + 430 fictional worlds for ranker; 10 other source topics + 110 other fictional worlds for verifier. 1,184 ranker rows (2,156 weighted fits using weight 4 for source rows), and 400 verifier rows. Repetition is weighting, not new independent observations. Initial verifier receives 184 non-null proposals (138 correct, 46 wrong).
- First fresh calibration: six topic groups, 108 rows (54 answerable). Fresh first challenge: 12 topics, 216 rows (108 answerable). Each topic contributes three languages SQ/EN/FR and six related views: direct, paraphrase, altered distractor, unsupported question, removed evidence and synthetic contradiction. All gold spans available in candidate set.
- Source manifest has short original-language source excerpts (some edited), with translations/adaptations in the other two languages. Each original excerpt <=25 whitespace-delimited words. Questions, contradictory mutations and juxtaposed distractor passages are benchmark constructions. Publisher URLs and native language are recorded, not independent source truth attestations. The per-row `sources` field identifies the target and two possible distractor source URLs, not a list of claims actually present in every view. A contradictory artificial claim is never a genuine publisher statement.
- These are short, authored prompt/question benchmarks, not long-document, authentic user-query, native-language corpus evaluation. Translation, question labels and negative cases lack independent human annotation. Topic views are correlated, including distractor reuse across topics; no confident binomial model for real-world risk. The one-sided topic-level 95% bound is diagnostic only. At zero accepted topics it reports 100%, not zero risk.

## First study — locked zero-wrong calibration

| Model | Correct / 108 answerable | Wrong non-null | False abstentions | Correct abstentions |
|---|---:|---:|---:|---:|
| VIII.19 frozen | 0 | 0 | 108 | 108 |
| VIII.19 source-adapted | 12 | 23 | 86 | 95 |
| VIII.20 rank only | 0 | 0 | 108 | 108 |
| VIII.20 rank + verifier | 0 | 0 | 108 | 108 |
| VIII.20 raw rank, diagnostic only | 13 | 16 | 86 | 101 |

Both new locked policies selected .98 support and .50 margin; verified additionally .20 verification threshold and structural guard. Both correctly answered 2/54 calibration questions with zero wrong, but no fresh challenge answers. The unfiltered ranker's 13 correct and 16 wrong outputs are not a deployable policy. It rejected 36/36 literal conflicting challenge cases without policy filtering, but also failed most answerable questions. No evidence that this learned verifier improves retained factual coverage.

## Follow-up — conditional span extraction versus decision to answer

After first study failure, trained new 3-seed ranker only on answerable training rows (592 unique, 1,078 weighted) with the null candidate removed. Force each input to propose a span and train a separate verifier on all 400 verifier rows, including 138 correct and 262 wrong proposals. Test whether the same candidate is still selected when the supporting sentence is replayed alone, plus structural rival guard. Both strict (0 wrong) and diagnostic relaxed (<=1 wrong) calibration policies declared before new scoring on eight source topics not used in prior fitting/calibration/testing, 144 rows, 72 answerable. Prior VIII.20 challenge now retrospective. Calibration reused, so this is not a new independent calibration sample.

| Model | Correct / 72 answerable | Wrong non-null | False abstentions | Correct abstentions |
|---|---:|---:|---:|---:|
| VIII.19 frozen | 0 | 0 | 72 | 72 |
| VIII.19 source-adapted | 14 | 8 | 54 | 68 |
| Conditional rank, strict / relaxed | 0 | 0 | 72 | 72 |
| Conditional verified, strict / relaxed | 0 | 0 | 72 | 72 |
| Forced raw conditional, diagnostic only | 41 | 103 | 0 | 0 |

Forced conditional rank obtained 41/72 correct on answerable rows (56.9%), but it must output a candidate even on all 72 negative rows. Consequently 103/144 total proposals were wrong. Neither calibration budget retained any correct response. All locked policies disabled acceptance (support 1.01); the separate verifier and replay are insufficient to distinguish correct from wrong proposals. The strict public-facing result must be no activation, not a claim of dependable knowledge.

## Reproduction

Use the pinned CPU dependency file and VIII.19 training pipeline. The CI reproduces both VIII.19 checkpoints from their original training data, then both VIII.20 experiments. All weights loaded from size-, SHA-256-, archive-, dtype-, shape- and finiteness-checked non-pickle NPZ. Experimental CLI returns exact source offsets and the supporting sentence when a candidate is accepted, with sourceTruthVerified=false. Runtime is offline only.

```bash
python -m pip install -r training/xsus/requirements-semantic.txt
python -m unittest discover -s training/xsus -p 'test_evidence*.py' -v
python training/xsus/grounding.py --output /tmp/v819-first
python training/xsus/grounding_transfer.py --parent-study /tmp/v819-first --output /tmp/v819-transfer
python training/xsus/evidence.py --parent-first /tmp/v819-first --parent-transfer /tmp/v819-transfer --output /tmp/v820-first
python training/xsus/evidence_followup.py --parent-first /tmp/v819-first --parent-transfer /tmp/v819-transfer --output /tmp/v820-followup
python training/xsus/evidence_followup_predict.py --study /tmp/v820-followup --passage "The coordinator is Mira Reed." --question "Who coordinates the event?"
```

Git contains source manifests, fixed audit hashes, aggregate reports and checksums of full reports/calibration grids. The separately retained artifact has all eight new fitted checkpoint files, full reports/predictions and local test logs. CI success confirms implementation/reproduction, not model quality. Render deployment of branch source does not enable these weights or a new inference endpoint.

## VIII.21 — Multilingual Semantic Representation & Evidence Corpus

Change strategy rather than continuing to tune the same lexical features or lowering abstention thresholds. Build a larger legally reusable, topic-diverse evidence corpus with independent multilingual annotation, real supported/unsupported/contradicted questions, held-out source and document groups, and a trained contextual representation rather than handcrafted overlap and shape alone. Evaluate candidate selection and evidence entailment separately; test selective risk with enough independent accepted topics and paired consistency. Keep production unchanged and do not claim readiness based on synthetic success or refusals.
