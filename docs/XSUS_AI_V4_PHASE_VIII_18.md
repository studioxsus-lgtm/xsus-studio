# XSUS AI V4 — VIII.18 Advanced Semantic Consistency & Contextual Reasoning

Experimental CPU training and local evaluation completed. Prior VIII.17 commit 4ecf62acdbc37fb198285eabefa25e493649fd67 had all four GitHub workflows successful before this phase. No edits to previous source, public runtime, main or other cores. **Not production-ready.**

## Mission and architecture

VIII.17 achieved 110/360 correct answerable cases in its own second challenge but zero answerable paraphrase pairs correct on both views. VIII.18 targets independently answerable paraphrases, not simply consistency of abstention. This comparison uses fresh cases and a frozen VIII.17 model (prior local checkpoint bytes, manifest and cut-off .98 verified); prior metrics on different data are not comparable.

Two matched new variants, each with three seeds (17, 41, 83): independent and paired. Both use the same earlier word+character and manually authored concept features, shape-masked multiclass softmax classifier, full-batch Adam updates (260 per model), class-balanced training, L2 regularization, and support-local graph. 74,079 trainable linear parameters/model; 270 unique masked texts, 1,180 unique paired edges, 6 newly trained classifiers. In paired variant only, a .10 centered eligible-logit consistency penalty aligns each same fact/question across paired renderings while respecting relation orientation. Optimization and gradient finite-difference tested. CPU NumPy/SciPy/sklearn pinned as VIII.17; no pretrained model or external inference. This is not a neural generative language model.

The graph receives text and learned probabilities only. Across-seed lower confidence gates supporting query intent/links/facts; across-seed upper confidence identifies plausible alternatives. Only one supported candidate and no plausible different value/assignment accepted. Unrelated uncertain facts no longer globally veto an answer. Missing/ambiguous links, missing/contradictory values, malformed relevant evidence, conflicting query intent, absent/duplicate span fail closed. Exact source offsets returned. Shape-constrained synthetic formatted entity and value tokens only; not a natural-language theorem prover or safety guarantee. No hidden oracle used at inference.

## Data

Original synthetic CC0 declarations, no independent human/legal audit. Fresh entities and values isolated from both VIII.17 studies. All 9 passage/question language pairs (SQ/EN/FR); direct, bridge, missing, conflict cases plus new link-level missing/conflict and denied evidence. Deterministic pinned audit. 1,080 distinct training worlds with two renderings each (2,160 rows), styles 0–9; 360 separate calibration worlds with two renderings each (720 rows), style 10 paired with seen styles 7–9 in fresh worlds. 720 independently generated challenge worlds (360 answerable, 360 unanswerable), new styles 11–12 withheld. Style 11/12 mixed sentence-specific renderings and question templates. Paired paraphrase (720), value-swapped counterfactual (360), reorder (720), translated question + paraphrase (720) are correlated stress views of the challenge worlds, not additional independent worlds. No external factual corpus or human-reviewed general natural-language data.

## Policies and locked test

Before evaluating any challenge predictions, grid on the separate calibration maximizes both correct answers per pair then correct answers, with <=2 wrong non-null predictions. Independent chose support .90, ambiguity .10, 285/360 correct answers, 105/180 both-correct answerable pairs, 0 wrong. Paired chose support .75, ambiguity .30; 360/360 correct answers and 180/180 both-correct answerable pairs, 0 wrong. The latter fit better on this synthetic calibration; test not used for cutoff selection. Frozen VIII.17 policy unchanged.

| Variant | Exact (incl. justified abstention) /720 | Correct answers /360 | Wrong non-null | Correct abstention /360 | False abstention | Both-correct answerable paraphrase pairs /360 |
|---|---:|---:|---:|---:|---:|---:|
| Frozen VIII.17 | 541 | 181 | 0 | 360 | 179 | 128 |
| Independent | 642 | 282 | 0 | 360 | 78 | 209 |
| Paired | 675 | 315 | 0 | 360 | 45 | 271 |

On the same new challenge: paired vs frozen +134 correct; vs matched independent +33 correct, and +62 both-correct answerable paraphrase pairs. 271/360 = 75.28% paired-answer recall, not universal paraphrase reliability. 315/360 = 87.5% answerable primary recall. Paired alternative formulation alone 316 correct, cross-question + paraphrase 316 correct, reversed/reordered evidence 315 correct, counterfactual 315 correct; zero wrong non-null in each correlated view. Both-correct on reordered =315, translated-question + paraphrase =271, counterfactual =315. Per question language SQ 104/120, EN 106/120, FR 105/120; direct 150/180, bridge 165/180. All 360 unanswerable primary cases correctly abstained. 45 primary answerable cases and 89 paraphrase pairs remain unresolved. No confident error observed in these groups, but zero errors on this designed corpus is not a guarantee. New phrasing reuses known semantic concepts; arbitrary vocabulary/domains remain unverified.

Centered pair training loss reduced to ~0.034 (paired) vs ~1.83–1.85 (independent); not a direct natural-language performance metric. A **post-result experimental regression floor** was defined to ensure future CI does not silently regress on this benchmark: zero wrong answers across stress views, >=250 correct per view, >=200 both-correct answerable paraphrase pairs, better than both controls, and calibration bound honored. Floor is not pre-registered, does not certify external generalization or authorize production. The separate source report includes actual calibration grids, checksums, primary metrics, all stress totals and paired metrics; the study archive has full per-language/per-task stress reports and original per-row predictions. Additional subtask breakdown was computed from unchanged predictions after training.

## Reproducibility

```bash
python -m pip install -r training/xsus/requirements-semantic.txt
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python -m unittest discover -s training/xsus -p 'test_semantic*.py' -v
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python -m unittest discover -s training/xsus -p 'test_consistency.py' -v
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python training/xsus/semantic_followup.py --output /tmp/v818-parent
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python training/xsus/consistency.py --parent-study /tmp/v818-parent --output /tmp/v818
python training/xsus/consistency_gate.py --report /tmp/v818/summary.json
```

Local dedicated suite 16/16 plus 22/22 prior semantic regression. Earlier Torch tests not re-run locally (environment lacks Torch), prior workflow pass confirmed. Dedicated workflow installs pinned dependencies, retrains VIII.17 parent using previous data/calibration, then trains/evaluates both new variants and enforces fixed regression floor. CI same-run parent checksums may differ from frozen archive; identity and policy verified against same-run report. Local CLI tested checkpoint answer W725142 exactly at 476..483 and conflicting-link abstention. All six new and three frozen parent hashes checked. NPZ loaders check file size, checksum, archive members, uncompressed size, tensor shape, type, finite values, no pickle. Manifest integrity not a signed attestation. No public activation or deployment of trained weights to inferencing runtime.
