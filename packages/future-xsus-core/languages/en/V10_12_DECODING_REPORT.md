# V10.12 — bounded neural beam decoding and draft selection

Base commit: `044b178f6c4c5d6955f22d4166054d0652206c95`.
Experimental only. V10.11 generation quality gates remain closed.

The optional decoder generates multiple autoregressive candidates using the
existing neural logits. Beam width is bounded to 1–8 and decoding steps to
128; special role tokens are excluded, EOS terminates a candidate, and ties
use deterministic ordering. A fixed length normalization of 0.6 is used in
the experiment. The decoder refuses an oversized prompt and never drops the
original prompt to extend generation. Incomplete or invalid UTF-8 candidates
cannot pass. Completed neural drafts are checked in beam-score order against
the actual V10.9 literal contract; the first passing draft may be returned
for human review. Otherwise the result is null. No static answer, reference
response or fallback template is substituted. Literal checks do not certify
semantic truth, safety or complete factual consistency. No live route or
registry modification is introduced.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.evaluation.decoding_v1012
python -m unittest languages.en.tests.test_decoding_v1012
```

The fixed V10.11 checkpoint is compared with its original greedy decoder on
18 frozen authored cases. No new training or test-set parameter search.
Unit tests exercise deterministic decoding, multiple candidate completion,
strict context bounds and contract-based selection from actual neural logits
using a controlled small model. Those unit fixtures are not real quality tests.

| Suite | Greedy passing drafts | Beam passing drafts | Completed candidates examined |
|---|---:|---:|---:|
| Context (6) | 0/6 | 0/6 | 10/24 |
| Pipeline (4) | 0/4 | 0/4 | 8/16 |
| Instruction (8) | 0/8 | 0/8 | 26/32 |

The decoder retained 72 beam candidates and examined 44 completed sequences;
none passed. Greedy took 1.446 s total; beam took 8.043 s total in this
single local run. Traced Python allocation peak 7,330,116 bytes, not total
RSS. The measured report is `evaluation/v1012-decoding-report.json`.
No measurable generation-quality improvement or production readiness is
established. The result supports focusing on corpus scale, independent
linguistic review and neural training rather than further decoding heuristics.
V10 is incomplete, and production authorization remains false.
