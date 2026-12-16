# XSUS AI V4 — Phase VIII.14: grounded knowledge and reasoning training

Scope: `feature/xsus-ai-core` only. This experiment introduces a separate neural extractive reader. It does not replace the Phase VIII.13 generative weights or modify XSUS AI inference, public chat, main, Future XSUS Core, Hyper XSUS Core, or the App Build Engine. Both variants start from original random weights on CPU using PyTorch tensor operations (no external model weights or model APIs). The previous phase's four CI workflows completed successfully for `e73d86c43d90e8585550139d94969b201b3b9497`.

## Benchmark and separation

A deterministic source generator creates original fictional registry worlds with six shuffled sentences apiece, one question, and either a unique single-word answer span or a missing answer. Direct questions refer to one property, bridge questions require joining a named person to an assigned station and then to its label, and missing questions withhold the requested property or station label while retaining distractors. All nine passage/question language pairs (SQ, EN, FR) are represented. Random entity names and codes are disjoint between worlds; the counterfactual evaluation changes two same-property codes without changing the question or surrounding facts. It must extract the new correct code, not reproduce a memorized label. These cases are synthetic, use a small number of repeated templates, and are not an external/human-validated knowledge corpus. The declared CC0 source status is not a legal review.

| Partition | Cases | Answerable | Cross-language | Purpose |
|---|---:|---:|---:|---|
| Weight training | 972 | 648 | 648 | Original templates 0/1 only |
| Held-out worlds | 270 | 180 | 180 | 135 with unseen template style 2 |
| Held-out counterfactual | 180 | 180 | 120 | Swap the two codes in answerable held-out worlds |
| Independent policy calibration | 162 | 108 | 108 | Choose threshold without original eval/challenge |
| Independent challenge | 162 | 108 | 108 | Evaluate locked policy on new worlds |

The 1,422 original rows and 324 additional calibration/challenge rows are rebuilt from pinned deterministic sources. The training partition has 50,809 word/punctuation elements. The reader's 63-symbol word vocabulary contains training-frequency items only (rare entity/code tokens map to unknown); raw lexical equality and shape features retain local identity without learning a fixed identifier table. This vocabulary is for the extractive reader only, not a replacement for the generative tokenizer with 1,024 tokens. Audit JSONs pin partition hashes and templates. Source/target gold labels do not enter inference features. The calibration/challenge reuse the template families (including style 2), so challenge worlds are independent by world, not by template. No weight selection or threshold search uses the 270 held-out or challenge rows.

## Architecture and controls

`EvidencePointer` embeds surface tokens, combines word-shape and exact question overlap features, contextualizes tokens with small convolution layers, pools sentence and question representations, learns first-hop attention, and propagates learned messages between sentences sharing lexical tokens. The final head predicts a word index or a null/abstention class. All real passage words are eligible; no hardcoded relation solver or code-only candidate filter is called during inference. Output is an exact substring with character offsets, not open-text generation. Raw lexical edges encode repeated words (with frequency downweighting); they are not labeled reasoning paths or a proof of natural language understanding. The baseline uses the same allocated 53,478 parameters (graph-specific weights remain inactive), common input features, seed, order, optimizer and update count but disables cross-sentence graph messages. Both use batch 32, 20 epochs, 620 steps, AdamW learning rate .002 and four CPU threads. Bounds reject oversized inputs rather than truncate, padding is masked, checkpoint SHA-256 and finite tensor/provenance checks are enforced at offline inference.

## Actual local results (2026-12-16)

| Metric | No graph | Evidence graph |
|---|---:|---:|
| Overall held-out exact | 186/270 | 243/270 |
| Direct answer | 90/90 | 90/90 |
| Two-hop answer | 27/90 | 89/90 |
| Answerable exact | 117/180 | 179/180 |
| Correct missing-answer abstention | 69/90 | 64/90 |
| Cross-language exact | 123/180 | 167/180 |
| New template exact | 87/135 | 110/135 |
| Both original and counterfactual exact | 117/180 | 179/180 |
| Independent challenge exact | 119/162 | 153/162 |
| Challenge answerable exact | 72/108 | 107/108 |
| Challenge correct abstentions | 47/54 | 46/54 |

The result is a controlled improvement in single-word grounded extraction, especially in the artificial two-hop task. At the same time the graph model produces 26 false answers on 90 missing-answer cases (21 for baseline), with some errors near confidence 1.0. The independent policy calibration searches 12 fixed cutoffs using balanced accuracy across answerable and missing cases; for both variants it selected 0 (unchanged argmax policy). The 162 new challenge cases were then scored with the selected policy: thresholding did not improve rejection. The raw confidence is a softmax score, not reliability or a guarantee of truth. No calibration or model is promoted. The next phase should investigate hard negative supervision, explicit evidence sufficiency, independent diverse licensed passages, multiword spans and free generation; synthetic single-token exact scores cannot be generalized to open-domain reasoning or compared directly to the prior generative exact results.

## Reproduction

```sh
python -m pip install -r training/xsus/requirements.txt --index-url https://download.pytorch.org/whl/cpu
python -m unittest discover -s training/xsus -p 'test_*.py' -v
python training/xsus/reasoning.py --output artifacts/xsus-reasoning-v4 --epochs 20 --threads 4
python training/xsus/reasoning_calibration.py --study artifacts/xsus-reasoning-v4
```

The offline CLI `training/xsus/reasoning_predict.py` requires the checkpoint path and SHA-256 from the same-run report, plus raw `--passage` and `--question`. It returns an experimental result with the exact source substring, offsets and softmax confidence, or null. No service endpoint is created. The dedicated GitHub workflow executes training, calibration, contract tests and retains complete artifacts. The previous CI workflows remain intact. Compact measured results are committed in `data/xsus-reasoning-v4/comparison-report.json` and `calibration-report.json`; full prediction rows and weights are in the checkpoint archive and CI artifacts. Local training does not prove CI or Render status.

Local verification: **58/58 Python tests passed**. Both trained checkpoint SHA-256 values match the full report, and both were loaded successfully for the independent calibration/challenge evaluation.
