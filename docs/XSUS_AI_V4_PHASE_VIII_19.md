# VIII.19 — Natural Context Transfer & Knowledge Grounding

**Branch:** feature/xsus-ai-core. **Status:** implemented, tested offline; natural factual transfer failed the reliability objective. **No production promotion.**

## Scope and reproducibility

This independent CPU experiment removes the previous protected-code answer format. It ranks literal 1–5-word spans in the supplied text plus an abstention candidate. Exact Unicode character offsets establish traceability to the supplied passage, not factual truth. No external inference, pretrained proprietary model, answer dictionary or generated answer.

The first study uses 1,080 authored fictional training rows (540 worlds), 67 eligible prior training cards, 288 calibration rows, 432 held-out fictional challenge rows, 216 linked paraphrase and 216 counterfactual rows, 32 older knowledge cards (retrospective), and 117 source-based factual challenge rows across 13 topics. Factual rows are original authored paraphrases and translations with recorded URLs, not an external natural-language corpus. No independent human review. All material is in SQ, EN and FR with same-language passage and question; not a cross-lingual evaluation. Related views and translations are correlated. Three requested first-training rows were skipped because the gold span was unavailable; 1,144 fit rows.

A fixed heuristic and two learned architectures (linear 106 parameters, MLP 2,569 parameters; three seeds each, 18 epochs) compare candidate ranking. Group softmax loss, CPU NumPy Adam; 105 engineered lexical, shape and local-context features. Fit candidate subsampling includes the gold; inference enumerates bounded candidates without gold. A calibrator locks support and margin on fictional calibration, enforcing at most two wrong non-null outputs there. The score is not a calibrated probability of truth or a safety guarantee. All 216 challenge and 78 first factual gold spans were available, so answer selection, not candidate coverage, limits those results. 27/32 retrospective spans were available.

## First study — observed results, not estimates

Counts below are exact source answer match, wrong non-null answer, and incorrectly withheld answer (false abstention). Correct abstention is tracked separately in the JSON.

| Variant | Fictional correct / 216 | Wrong | False abstain | Factual correct / 78 | Wrong | False abstain |
|---|---:|---:|---:|---:|---:|---:|
| Heuristic | 0 | 0 | 216 | 0 | 0 | 78 |
| Linear | 17 | 4 | 199 | 11 | 3 | 64 |
| MLP | 86 | 0 | 130 | 0 | 0 | 78 |

MLP correctly abstained on all 216 fictional missing/conflicting cases, but withheld all factual answers. Both paraphrase versions were correctly answered in 36/216 linked cases; 85/216 counterfactual pairs were correctly answered. Linear correctly answered both factual versions for 3/39 pairs. No evidence of reliable open-domain knowledge.

## Follow-up — fresh source-domain adaptation

After seeing first-study failure, a second study was designed with 15 different source topic groups (distinct recorded URLs from first study): 6 train topics (54 rows), 4 calibration topics (36), 5 held-out challenge topics (45). Same architecture, fresh training from three seeds; 54 new training rows weighted 12x, not 648 independent observations. 1,201 requested unique rows, 1,795 weighted requested rows, 1,768 usable weighted fit rows. Three prior exclusions and two fresh source rows repeated 12x account for exclusions. All 30 fresh challenge gold spans are available. Original factual and fictional tests are retrospective now. Source calibration allows at most one wrong answer across 36 correlated rows; policy locked before fresh challenge scoring. Compare frozen old policy, frozen weights with fresh calibration, and source-adapted weights with fresh calibration.

| Variant | Fresh factual correct / 30 | Wrong | False abstain | Both correct / 15 pairs | First factual retrospective correct / 78 | Wrong |
|---|---:|---:|---:|---:|---:|---:|
| Frozen locked | 0 | 0 | 30 | 0 | 0 | 0 |
| Frozen recalibrated | 0 | 0 | 30 | 0 | 0 | 0 |
| Source adapted | 5 | 3 | 22 | 1 | 17 | 20 |

The adapted model abstained correctly on 15/15 fresh missing cases. It answered 113/216 fictional cases correctly and produced one wrong answer, compared with frozen 86 correct and zero wrong. The source-adapted threshold (.35 support/.30 margin) is less conservative than first MLP (.98/.50); adaptation and calibration differ, so the comparison does not isolate a causal effect of training. Five source topics, repeated language/topic views, written translations and lack of independent review materially limit generalization. Exact span extraction cannot prove a passage is true, relevant, complete, or uncontradicted. The 3/8 wrong accepted fresh answers are unacceptable; retrospective results are worse. No production integration.

## Run locally

```bash
python -m pip install -r training/xsus/requirements-semantic.txt
python -m unittest discover -s training/xsus -p 'test_grounding.py' -v
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python training/xsus/grounding.py --output artifacts/xsus-grounding-v9/first
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python training/xsus/grounding_transfer.py --parent-study artifacts/xsus-grounding-v9/first --output artifacts/xsus-grounding-v9/transfer
python training/xsus/grounding_predict.py --study artifacts/xsus-grounding-v9/first --stage first --variant mlp --passage "The coordinator is Mira Reed." --question "Who coordinates the event?"
```

Pinned corpora audits, compact aggregate reports (complete calibration grids and language-level results), dedicated CI, and checksum-checked non-pickle NPZ loading are included. Full predictions, summaries and nine fitted checkpoints are separate experimental artifacts. Never expose the offline CLI as public inference. Existing main, API, production runtime and the other cores remain unchanged.

## Next phase VIII.20

Evidence Calibration & Open-Context Reliability: require measured answer/evidence alignment on diverse genuinely natural source passages and questions, separate unsupported/contradicted cases, improve candidate scoring and independent held-out calibration, compare selective coverage and wrong-answer rates by language, and retain the no-promotion decision until broader independent evidence supports release.
