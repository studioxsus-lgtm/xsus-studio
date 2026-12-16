# XSUS AI V4 — VIII.17: Semantic Generalization & Robust Paraphrase Understanding

Status: experimental implementation and local CPU studies completed, **not production-ready**. Prior VIII.16 commit 34cf18fe647b0c13d3eef48f118b676fa7bfcb14 had all four GitHub workflows successful before this phase. No edits to/integration with public runtime or other cores.

## Architecture and provenance

Two controlled experiments, each with two matched variants and three random seeds (17, 41, 83), for **12 learned linear classifiers** total. Training uses new CPU Python 3.12 environment (NumPy 2.3.5, SciPy 1.17.0, scikit-learn 1.8.0), no external inference or pretrained model. This environment lacks PyTorch: earlier torch-based regression tests cannot be re-run locally; previous CI is green. Dedicated CI uses the separate pinned dependency file. The legacy torch-only discovery may skip these optional tests if dependencies are absent; dedicated CI explicitly imports and verifies dependencies before running tests.

Features: hashed word unigrams/bigrams and character 2–5-grams, entity/value masking, linear logistic SGD, label-balanced updates, 35 epochs, averaged coefficients. First-study word variant 36,873 parameters/model; hybrid 73,737. Follow-up shape variant 73,737; concept variant 74,079. Training updates per model 453,600 in first and 680,400 in follow-up, recorded by sklearn. No claim these are neural language models or full language understanding.

Graph decoding works on raw passage/question, not hidden task, labels or answer. It requires unanimous seed decisions, valid candidate shapes, unique evidence path, conflict/absence rejection, exact source span, confidence policy calibrated independently. Missing/contradictory link/value, model disagreement, unsupported shape, or below-threshold predictions abstain. Negative evidence training includes expressly denied claims. First study intentionally records failures.

All examples are original synthetic CC0 declarations (no independent legal or human review); 3 languages SQ/EN/FR, all 9 language pairs, four tasks (direct, two-hop, missing, conflict). Entity and value namespace distinct from old synthetic registries; no prior worlds or exact previous evaluation rows in fitting. Only synthetic formatted entity and value tokens, not arbitrary names or answers. First dataset has 1,440 train, 360 calibration, 720 challenge (360 answerable), 360 counterfactual and 720 paired paraphrases. Novel styles 5–6 entirely withheld from training/calibration. Follow-up: 2,160 train, 360 calibration, 720 fresh world challenge, 360 counterfactual and 720 paired paraphrases. New style 7 calibration, 8–9 held out; earlier styles 0–6 fitted in fresh worlds, not exact previous eval rows. Paraphrases and counterfactuals share only their own challenge world's entities; paired outcomes are not independent samples. Follow-up designed after reviewing first results, not a replication of them.

## First study: failure

Both policies locked using calibration only and bounded to at most two wrong non-null predictions on calibration. The word threshold 1.01 is explicit disabled recovery; hybrid threshold .40 gave 5 correct/0 wrong on calibration. Fresh challenge:

| Variant | Exact including abstention | Correct answers | Wrong non-null | Correct abstention | False abstention |
|---|---:|---:|---:|---:|---:|
| word | 360/720 | 0 | 0 | 360 | 360 |
| hybrid | 348/720 | 13 | 33 | 335 | 339 |

The hybrid policy did not generalize its calibration safety bound. No promotion. Correct answers are exact source tokens, not language-generation quality.

## Follow-up: partial improvement, unresolved paraphrase robustness

Matched variants share identical new corpus, seed list, optimizer, shape gating and calibration process; concept adds 38 weighted manually authored features for seven broad multilingual semantic cue categories plus location/shape. No full-template pattern or answer lookup. Concept stems were authored after first failure, before new assessment, so findings are conditional on this designed synthetic task. Shape masking confines claim class to allowed entity/value counts; not general natural-language parsing.

Both complete policies selected before reading newer challenge. Shape threshold .60: 30 correct, 0 wrong in 360 calibration. Concept threshold .98: 138 correct, 0 wrong. On the fresh challenge:

| Variant | Exact incl. abstention | Correct answers | Wrong non-null | Correct abstention | False abstention |
|---|---:|---:|---:|---:|---:|
| shape baseline | 415/720 | 55 | 0 | 360 | 305 |
| concept | 470/720 | 110 | 0 | 360 | 250 |

Concept recovered 55 **net additional correct answers** relative to matched shape control (not necessarily same individual examples). 92 direct and 18 bridge correct, by question language SQ 36, EN 42, FR 32. Both correctly answered challenge/counterfactual in 110/360 paired answerable worlds compared to 55/360 for shape baseline. Critically, on paired paraphrase test, neither variant correctly answered BOTH formulations in any of the 360 answerable pairs. Concept standalone alternate paraphrase: 106 correct, 0 wrong, 360 correct abstentions. All 360 both-exact paraphrase pairs are unanswerable pairs; these must not be presented as answered robustness. Additional metric separation was added after the experiment for transparency, recomputed from unchanged predictions and no new fitting. Confidence gating too conservative / presentation-sensitive; bridge performance limited. No generalization to arbitrary texts, no stable paraphrase achievement, no public activation. Future work: matched independently reviewed natural text, stronger relational entailment and paired consistency training, calibration across paraphrases, preserve error bounds.

## Reproduction and verification

```bash
python -m pip install -r training/xsus/requirements-semantic.txt
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python -m unittest discover -s training/xsus -p 'test_semantic*.py' -v
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python training/xsus/semantic_generalization.py --output /tmp/v817-first
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python training/xsus/semantic_followup.py --output /tmp/v817-second
```

Local dedicated suite 22/22. Both CLIs tested on actual serialized checkpoints; concept successful source span (offset 36..43, confidence 0.994929) and conflict abstention. All twelve model checksums verified. NPZ loaders check input size/hash, archive entries, size, array shape/dtype/finite numbers and avoid pickle. Manifest checks bind study audit, roles/variant/seeds, thresholds, checksums; this is integrity validation, not authenticated remote attestation. Reports/weights remain experimental; new workflow reproduces them on CPU and uploads artifacts. Full per-row predictions and learned checkpoints kept in private study archive, Git contains reports and training code only.
