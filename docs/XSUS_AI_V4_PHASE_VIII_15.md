# XSUS AI V4 — Phase VIII.15: evidence verification and reliability

Scope: `feature/xsus-ai-core` only. VIII.14 commit `9708d3346a5257f8f6fcd1498ba11dbdb5992c26` completed all four CI workflows. Its graph pointer improved synthetic two-hop extraction, but overall exact accuracy varied between local CPU (243/270) and GitHub CPU (201/270), and confidence thresholding failed to solve unsupported answers. VIII.15 tests an independent learned support verifier, hard negatives, contradictory evidence and a predefined three-seed majority ensemble. The original generative model, VIII.14 weights, public inference, main, XSUS AI Core runtime and other cores are unchanged.

## Data and isolation

The original 972 training worlds are retained. The new generator creates 648 additional three-language training worlds, 216 calibration worlds, 360 challenge worlds and 180 counterfactual variants. All new worlds use distinct visible entities and codes, also disjoint from the previous training, evaluation and policy-calibration worlds. The fresh benchmark includes direct, bridge, missing and conflict cases in equal proportions, with all nine question/passage language pairs. Every new passage has seven shuffled sentences, including a distractor or equally authoritative conflicting value. Conflict is defined narrowly: two different values for the same property of the same target, with no unique answer. The construction-only gold oracle resolves unique direct/two-hop values, checks counterfactual swaps, and explicitly abstains on missing/conflicting data. It is not called by either inference model. New template style 3 is available to weight training, style 4 is completely excluded from weight/policy fitting; half of the 360 challenge cases use style 4. The previous 270 exact evaluation rows are scored for retrospective comparison only, not for policy fitting.

| Partition | Cases | Answerable | Unanswerable | Cross-language |
|---|---:|---:|---:|---:|
| Weight training | 1,620 | 972 | 648 | 1,080 |
| Independent gate calibration | 216 | 108 | 108 | 144 |
| Fresh challenge | 360 | 180 | 180 | 240 |
| Counterfactual challenge | 180 | 180 | 0 | 120 |
| Previous VIII.14 evaluation | 270 | 180 | 90 | 180 |

The 89,383 training word/punctuation elements and 71-symbol training-only word vocabulary are for this small extractive system, not the generative tokenizer. Rights are declared original synthetic/CC0 under the existing convention; no external licensed corpus or independent human factual audit has been added. Pinned audit hashes identify the exact partitions and templates. Inputs are fictional codes and names, not natural open-domain factual knowledge.

## Architecture and experiment

Three reference readers (initialization seeds 17, 42, 91) independently train the existing neural evidence graph using multiclass word/null cross-entropy. Three separate verifier instances (seeds 1017, 1042, 1091) train with an independent absolute-support objective: binary positive gold-span loss, mixed letter/digit hard-negative loss, other word negative loss, and binary source sufficiency. Their architecture is shared, but weights and optimizers are separate; they are not independent data sources or proven independent judgments. Inference features contain raw passage/question only, not the oracle, task ID, support label or world structure. The product of per-token support sigmoid and source-sufficiency sigmoid scores the proposed word. This score is not a calibrated probability of truth or a formal proof. The gate can reject a proposed word but cannot replace it with a different word. All real tokens are eligible to the reader; hard-negative weighting uses a generic mixed letter/digit shape feature, and claim verification metrics specifically score mixed letter/digit candidates on the fictional code task.

Every model uses 18 epochs, 612 optimizer steps, batch 48, AdamW .002, four CPU threads. Only trailing padded sentences are removed from batches, never real evidence. The 16-cutoff grid (including zero/no gate) is predeclared. Each cutoff is selected only on the independent 216-example calibration partition by balanced exact accuracy, then fewer false non-null replies on missing/conflicting cases, then smaller threshold. New challenge/counterfactual/old evaluation scores are not used to select checkpoints or cutoff. The deterministic three-seed majority vote is fixed before scoring; a tie or no majority returns null. The reader-only ensemble is the matched comparison; any benefit or degradation of gating is recorded. Repeated seeds measure variability on this synthetic set, not statistical independence or cross-hardware equivalence.

## Reproduction

```sh
python -m pip install -r training/xsus/requirements.txt --index-url https://download.pytorch.org/whl/cpu
python -m unittest discover -s training/xsus -p 'test_*.py' -v
python training/xsus/reliability.py --output artifacts/xsus-reliability-v5 --epochs 18 --threads 4
```

The offline `training/xsus/reliability_predict.py` CLI accepts `--study`, `--seed`, `--passage`, and `--question`; it uses the registered pair and threshold from the same-run summary. Role, data identity, SHA-256, vocabulary and finite tensor shapes are checked before loading. Output contains the proposed substring, accepted substring or null, offsets, support score and rejection status. No public API or chat route is added. A separate CI workflow trains all six weights and retains results.

## Measured local experiment (2026-12-16)

PyTorch 2.10.0+cpu; six models with 53,862 allocated parameters each, 612 optimizer steps each (3,672 in total; not a merged model). **68/68 local Python tests passed**. All six checkpoints and full per-example prediction reports were saved. All calibration runs selected cutoff 0.05.

| Fresh challenge (360 cases) | Reader only exact | Reader + verifier exact | Reader only wrong non-null | Gated wrong non-null | Gated correct abstentions /180 |
|---|---:|---:|---:|---:|---:|
| Seed 17 | 305 | 288 | 33 | 18 | 162 |
| Seed 42 | 290 | 289 | 20 | 5 | 177 |
| Seed 91 | 249 | 235 | 40 | 23 | 177 |
| Predefined majority | 296 | 268 | 10 | 1 | 179 |

| Majority metric | Reader only | With verifier gate |
|---|---:|---:|
| Direct exact /90 | 68 | 51 |
| Two-hop exact /90 | 53 | 38 |
| Missing correct abstention /90 | 90 | 90 |
| Conflicting-source correct abstention /90 | 85 | 89 |
| Answerable exact /180 | 121 | 89 |
| False abstentions on answerable /180 | 54 | 91 |
| Cross-language exact /240 | 198 | 181 |
| New template exact /180 | 131 | 101 |
| Both original and counterfactual exact /180 | 121 | 89 |
| Non-null answers correct / non-null answers | 121/131 | 89/90 |
| Previous VIII.14 eval exact /270 | 189 | 184 |

The verifier reduced wrong non-null answers in all three seeds and in the majority vote, and the majority accepted 89 correct and one incorrect non-null result. It also rejected many correct answers, reducing overall exact from 296/360 to 268/360 and decreasing two-hop accuracy. The answerable false abstention rate increased from 54/180 to 91/180. Improvement is therefore in conservative error reduction, not overall intelligence or accuracy. The fresh challenge is harder and includes explicit contradictions; it is not directly comparable to the prior 270-case task. On the *same* prior evaluation, the new reader majority scored 189/270 and the gated majority 184/270, below the prior local 243/270. The new data/training objective changed, so this is not a controlled architecture scaling comparison; retain the prior experiment. Across seeds, raw fresh exact varied 249–305 and gated 235–289. This instability and the weakness on new phrasing need further study with multiple seeds and independent diverse human-reviewed data, as well as an improved support objective that preserves recall. No promotion to public inference is justified.

The local compact results are in `data/xsus-reliability-v5/comparison-report.json`. The full per-example reports include proposed and gated responses, claim scores and majority votes, with six verified weight identities. The dedicated workflow independently repeats the experiment and retains its own report, rather than asserting exact cross-hardware equivalence from a local run.
