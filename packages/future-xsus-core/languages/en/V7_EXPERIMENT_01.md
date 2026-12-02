# V7 experiment 01 — offline corpus integrity and professional word senses

Status: experimental, **not approved for release**. Baseline branch commit
`4f51abfe9e610af36e317b6a96f98e85df0aa960` (2026-12-02).

## Audit

The five bundled English checkpoints match their declared SHA-256 digests.
The V5 manifest describes 2,573 training rows, 575 prepared rows, 256 BPE
merges, 40 hidden units, 64-token context and 32 epochs. The model uses a
position-weighted aggregation of token embeddings, not an attention transformer.
The Albanian engine has rule-based analysis but no bundled trained checkpoint.
Its code, profiles and routing are unchanged.

The V5 benchmark has 72 distinct prompts but all 72 reference responses
occur verbatim (after normalization) in the V5 training corpus. This is
target overlap, not evidence that identical prompts occur across splits.
The 72/72 historical result must not be interpreted as independent open-domain
generalization. Across the 2,593 combined training rows and 84 evaluation
rows, normalized conversation overlap was zero. Filtering rows with a shared
reference response left 433 rows, with zero normalized conversation overlap
and zero shared-reference evaluation rows. Semantic or paraphrase leakage
has not been ruled out; earlier checkpoint training provenance is not
independently authenticated.

The new files `data/v7-authored.jsonl` (20 rows) and
`evaluation/v7-holdout.jsonl` (12 rows) contain original, locally authored
examples intended for XSUS; no third-party corpus was imported. They span
lexical distinctions, morphology, tense, clauses, professional terminology,
ambiguity, constraints, correction and discourse. They are small fixtures,
not an independently annotated scientific corpus. The professional word-sense
module adds 8 polysemous words with explicit local evidence and abstention;
existing V1 behavior is preserved.

## Reproducible candidate

From the core package, with NumPy 2.3.5:

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v7 \
  --output /tmp/xsus-v7-candidate.json.gz --epochs 3
```

The experiment fine-tunes the native V5 model on 20 new examples and 64
seeded clean replay examples for three epochs, learning rate 0.002. The
tokenizer and context dimensions are unchanged for this controlled comparison.
The checkpoint is saved outside the production model registry and reloaded
for evaluation. No external model APIs are involved.

| Metric | V5 baseline | V7 experimental candidate |
|---|---:|---:|
| New holdout mean token loss (lower better) | 16.195578 | 15.430427 |
| New holdout normalized full-response matches | 0/12 | 0/12 |
| Legacy regression mean token loss | 0.004027 | 0.059251 |
| Legacy regression normalized full-response matches | 72/72 | 42/72 |
| New holdout evaluation time (s, one run) | 0.842 | 0.820 |
| Legacy regression evaluation time (s, one run) | 9.272 | 9.191 |

Training took 0.971 s; traced Python allocation peak was 1,393,571 bytes
(not total process RSS or native NumPy memory). Timing is hardware dependent.
Full-match is strict after NFKC, casefold and whitespace normalization and
does not measure semantic correctness. The candidate SHA-256 was
`6ae8c1c824ae0bc004ddf4665677685effc85fa740d62b45034f9cba504b237f`.
The baseline digest is
`911134441ed81f2fafb63aba624dc39191095781c9835e826da25e9c8586bad5`.
The candidate failed the comparison gate and is not included in the live
registry. The lowered holdout loss alone is insufficient to declare progress
in response quality; severe legacy regression also rules out promotion.

## Remaining work

Build licensed or original, independently reviewed and semantically disjoint
training/validation/test corpora for English and Albanian separately. Expand
coverage and benchmark all ten linguistic areas (including unknown vocabulary,
hierarchical syntax, document coherence, facts in rewrites and ambiguity).
Evaluate tokenizer and context architecture changes on separate development
sets, preserving a frozen final test set. Measure native process RSS, latency
distributions and human-reviewed factual quality. Train and compare further
candidates without tuning to the final holdout. No V7 completion or production
authorization is claimed.
