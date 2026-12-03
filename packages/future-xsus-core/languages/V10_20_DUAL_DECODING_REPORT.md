# V10.20 — answer-blind bilingual neural decoding comparison

Base commit: `7ca0514a797019cceb6d9f3c2ca82a05e6defbc6`.
Experimental only. The new decoder is **not approved for promotion**.

## Implementation

The V10.19 English and Albanian checkpoints remain byte-identical. This
phase changes inference research code, not weights or active registries.
The existing numerical architecture and byte-pair tokenizer are reused.
The new bounded beam decoder adds incremental strict UTF-8 validation,
filters nonprinting control characters, forbids duplicate token trigrams,
rejects an empty or incomplete EOS response, and never truncates the
prompt to make room for an output. It returns no draft if no complete
candidate survives. It retains original neural log probabilities, without
renormalizing the distribution after filtering. It is not a factuality
verifier; repeated token trigrams can also occur in legitimate language.

The decoder receives only the tokenized prompt and its language-specific
model. Reference answers, required phrases, and expected JSON are used
after generation only. No target-conditioned reranking or rule-based
answer substitution. No external model APIs or paid resources.

## Evaluation protocol

Parallel CPU runs used V10.19 EN (1,083,268 parameters, 388 tokens) and
V10.19 SQ (164,996 parameters, 644 tokens), with the original 8-case
instruction holdouts and the 4-case V10.19 holdouts. All are authored,
not independently annotated. Fixed 64-token generation cap, beam width
4, length normalization exponent 0.6, no-repeat order 3. No tuning on
the holdout or production activation. Greedy generation is the native
baseline; the second comparator is the existing unconstrained V10.12
beam. The evaluation counts completed, nonempty, valid-UTF-8 answers
only for accuracy. A JSON object must parse strictly and match all
expected key/value types and values to pass the structured check.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.neural_decoding_experiment_v1020 --language en
OPENBLAS_NUM_THREADS=1 python -m languages.neural_decoding_experiment_v1020 --language sq
```

## Measured results (12 cases per language)

| Metric | EN greedy | EN old beam | EN new beam | SQ greedy | SQ old beam | SQ new beam |
|---|---:|---:|---:|---:|---:|---:|
| EOS-completed | 8 | 12 | 12 | 11 | 12 | 12 |
| Nonempty output | 12 | 12 | 12 | 12 | 11 | 12 |
| Repeated token trigram | 9 | 2 | 0 | 6 | 1 | 0 |
| Valid JSON object | 0/2 | 0/2 | 1/2 | 0/1 | 0/1 | 0/1 |
| Exact JSON structure | 0/2 | 0/2 | 0/2 | 0/1 | 0/1 | 0/1 |
| Exact answer | 0/12 | 0/12 | 0/12 | 0/12 | 0/12 | 0/12 |
| All required text terms | 0/10 | 0/10 | 0/10 | 0/11 | 0/11 | 0/11 |
| Total measured seconds | 2.471 | 6.343 | 5.315 | 0.327 | 1.080 | 0.656 |

All three profiles produced valid UTF-8 in these cases; empty output is
valid UTF-8 but does not count as eligible. The new beam eliminates repeated
token trigrams and produces 24/24 completed, nonempty drafts. It was faster
than the old beam in this local run but slower than greedy; output lengths
differ, so this is not a controlled throughput benchmark. The one valid
English JSON object had incorrect content. No practical improvement in
answer correctness or factual reliability was demonstrated. Neither
language passes the promotion gate.

## Verification

Raw per-case generations, elapsed timings and source/checkpoint SHA-256
digests: `en/evaluation/v1020-decoding-report.json` and
`sq/evaluation/v1020-decoding-report.json`.
New tests exercise Unicode continuation, control/invalid byte rejection,
determinism, bounds, no-repeat behavior, strict JSON and SQ isolation.
Local regression: 3,148 English, 335 Albanian, 11 contracts and 554
integration tests passed (4,048 total). No active registry, public routes,
Hyper XSUS Core, XSUS AI Core or main branch changes.

Next: improve the instruction data and trained neural representation.
Decoding constraints alone cannot compensate for missing language knowledge.
