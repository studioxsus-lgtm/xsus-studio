# XSUS AI V4 — Phase VIII.16: grounded answer recovery

Scope: `feature/xsus-ai-core` only. VIII.15 (`5b6316ec95f2f7e00b52785d62e4e07c8ce7050a`) completed all four CI workflows. Its conservative ensemble made one wrong non-null response on the previous 360-case synthetic challenge but declined 91 answerable cases. VIII.16 evaluates answer recovery only when that ensemble declines; an accepted parent answer, correct or not, is never replaced. The public assistant, main, previous weights, generative tokenizer/model and other XSUS cores remain unchanged. No promotion or general knowledge claim.

## Experiment A: frozen-score rankers

The six original VIII.15 parent models and each seed's registered gate are loaded after validating their same-run report, weight hashes, role, vocabulary and policy. All parents are frozen. An original fictional benchmark has 648 isolated training worlds, 288 policy-calibration worlds, 432 new challenge worlds and 216 counterfactual variants. There are four tasks (direct, two-hop, missing and contradictory evidence), all nine SQ/EN/FR question/passage language combinations, 7–9 shuffled source sentences and extra distractors. Fresh worlds do not reuse visible entity names or codes from earlier phases. New style 5 is completely excluded from fitted worlds and policy calibration; 216 challenge rows use it. Prior style 4 is allowed in new fitting worlds, not reused previous held-out rows. The gold oracle is a data-construction check, never an inference step.

Each real source word and null is scored by the parent readers/verifiers. The 39 feature dimensions contain permutation-invariant mean/min/max of ten frozen score features, eight generic surface features and a null indicator. They contain no gold labels or structured world facts, and probabilities are not calibrated truth. Three independent 8,193-parameter context-pooling MLP rankers (seeds 19, 43, 97) train on the new 648 rows, each 25 epochs/525 updates, then average the candidate softmax scores. A nonlearned mean-reader-times-mean-verifier normalized score is the control. Every actual source token is eligible; no code-only candidate filter or relation solver. The candidate must beat null and pass both a probability and mean verifier support threshold. Accepted baseline outputs are preserved. Each policy selects from 40 fixed cutoff pairs plus disabled recovery using only the 288 calibration rows, maximizing correct recoveries subject to at most two additional wrong non-null replies on calibration (not a guarantee on the new challenge). Challenge and counterfactual scores are evaluated only after policy selection. A policy which cannot recover safely remains disabled.

### Measured local experiment A

The rankers trained successfully, but the constrained ranker policy selected **disabled**. The baseline, learned gate and heuristic gate all produced 251/432 exact on the challenge, 42/216 answerable exact, 209/216 correct abstentions, 8 wrong non-null answers and 173 answerable abstentions. No correct or incorrect recovery occurred on the fresh challenge. The ranker standalone had 280/432 exact vs 256/432 for the heuristic standalone, but that metric alone does not establish safety. The previous frozen ensemble answered 0/108 answerable cases on style 5, indicating that score-only postprocessing cannot reliably repair a reader's blind spot. The heuristic's calibration-selected cutoff 0.995/0.0 made no recovery on the new challenge. This is a negative experiment result, not a phase-A quality improvement.

## Experiment B: raw-text context recovery

Motivated by experiment A's failure, a separate follow-up trains one new contextual evidence-graph reader and one independently initialized verifier on 2,916 training worlds: 1,620 VIII.15 training rows, 648 experiment-A training rows, and 648 newly generated supplemental rows. Some supplemental worlds use style 5; no exact earlier held-out rows appear in fitting. A distinct 288-world calibration partition, 432-world new challenge and 216 counterfactual variants are isolated from all earlier worlds and each other except the designated counterfactual parents. A new style 6 is withheld completely from both training and policy fitting and appears in half the new challenge. The earlier experiment-A challenge is checked retrospectively only; it motivated the follow-up, so it is not the independent final benchmark. Core data remains original synthetic single-word fictional codes, declared CC0 without independent legal/human quality review. The vocabulary of 136 training-only word symbols is for this extractive module, not the generative tokenizer.

The raw-text reader and verifier start from random weights (seeds 62 and 1062), use existing evidence-graph architecture and different objectives, 20 epochs, batch 48, AdamW .002 and four CPU threads. The verifier learns independent supported/unsupported and sufficiency scores. The frozen parent baseline remains unchanged; the context pair may propose a new candidate only when the baseline abstains. The same 40-pair risk-constrained policy is fitted exclusively on the new 288-world calibration. The final challenge is never used to choose cutoff or weights. A single context pair does not prove multi-seed robustness. The fixed risk allowance concerns added wrong answers only and does not correct existing false accepted parent replies.

## Reproduction

```sh
python -m pip install -r training/xsus/requirements.txt --index-url https://download.pytorch.org/whl/cpu
python -m unittest discover -s training/xsus -p 'test_*.py' -v
python training/xsus/reliability.py --output artifacts/xsus-recovery-v6/parent --epochs 18 --threads 4
python training/xsus/recovery.py --parent-study artifacts/xsus-recovery-v6/parent --output artifacts/xsus-recovery-v6/rankers --epochs 25 --threads 4
python training/xsus/context_recovery.py --parent-study artifacts/xsus-recovery-v6/parent --output artifacts/xsus-recovery-v6/context --epochs 20 --threads 4
```

The offline `recovery_predict.py` and `context_recovery_predict.py` CLIs require a registered parent study, the relevant current study and raw passage/question. They validate weight identities/provenance and the selected same-run policy; return source substring and offsets, baseline and proposal, recovery status and support score. They do not create an endpoint. Dedicated CI reproduces parents and both experiments in a new run and preserves its own results and checkpoints. Score equality across different hosts is not assumed.

## Measured local experiment B (2026-12-16)

PyTorch 2.10.0+cpu; the three rankers have 8,193 parameters each and completed 525 updates apiece; the two new context models have 56,982 parameters each and completed 1,220 updates apiece. All five are original experiments, not a merged model. The context primary policy selected probability ≥0.95 and support ≥0.0 (effectively no new verifier cutoff); the inherited parent veto remains active for baseline. It recovered 79 correct and two wrong responses on calibration. The support-positive diagnostic was specified after inspecting the primary challenge: it restricts the same calibration grid to support ≥0.05 (or disabled) and selects probability ≥0.95, support ≥0.1. It recovers 77 correct and two wrong on calibration. This exploratory restriction is selected from calibration only, but the challenge was already inspected, so its score is not a new independent confirmation or a basis for promotion.

| Fresh context challenge (432) | Frozen baseline | Primary context recovery | Strict exploratory context recovery |
|---|---:|---:|---:|
| Total exact | 223 | 291 | 293 |
| Answerable exact /216 | 7 | 77 | 77 |
| Correct missing/conflict abstentions /216 | 216 | 214 | 216 |
| Added correct responses | 0 | 70 | 70 |
| Added incorrect responses | 0 | 2 | 0 |
| False answerable abstentions /216 | 209 | 139 | 139 |
| Both original and counterfactual exact /216 | 7 | 77 | 77 |
| Style 5 answerable exact /108 (now present in training templates, not these worlds) | 0 | 70 | 70 |
| Completely unseen style 6 answerable exact /108 | 7 | 7 | 7 |

The strict exploratory policy eliminated the two new unsupported replies on this challenge while retaining 70 recovered correct replies. It did **not** solve the style-6 generalization failure: no correct response was recovered on that completely unfamiliar template. The primary context policy also introduced two wrong non-null answers on those style-6 rows. On the first (retrospective) challenge, the context policy recovered 108 correct answers and added two wrong answers, yielding 358/432 exact, vs the original 251/432; the strict diagnostic has the same aggregate score there. The raw context reader standalone scored 307/432 exact on the fresh context challenge and made 15 wrong non-null replies. On the frozen-score experiment the selected learned policy remained disabled. These findings show recovery can be learned for familiar linguistic structures in novel worlds, but not robust transfer to truly new wording. Since the new context pair uses one seed, and all corpora remain synthetic, external transfer and multi-seed reliability are unresolved. Do not activate publicly. Next phase should test broader templates/human-reviewed passages, semantic paraphrase representations and multi-seed context transfer before promotion.

Local full suite: **82/82 tests passed**. Artifact includes the three new ranker checkpoints, two context checkpoints, compact/full reports, and six frozen parent checkpoints with same-run parent summary so both offline CLI paths are reproducible. The first context report initially grouped style 5 under `unseenStyle`; corrected grouping to style 6 and kept style 5 separately, without changing any prediction, policy or aggregate result. Strict diagnostic was added as a separately marked analysis of the saved primary predictions; no weights were retrained or test rows used to fit a threshold. GitHub CI independently reproduces all experiments and saves its own artifacts. Local success does not imply deployment or CI success.
