# V10.9 — literal response verification and reviewed drafts

Base commit: `db07eb5f1f5b40026d32778c853388e7fe2b7759`.
Experimental only. V10.8 failed all generation-quality gates.

`ResponseContract` defines bounded explicit literal requirements, forbidden
phrases, an optional allowlist of numeric literals, and/or an exact JSON
object supplied by the caller. The verifier checks the output against these
constraints, using strict JSON with duplicate/non-finite number rejection,
depth limit and recursive type-sensitive equality. It rejects missing
checkable contracts and over-limit/empty drafts. It does NOT prove that a
sentence is true, that all facts are preserved, that the input contract is
authorized, or that a result is safe. Numeric checking is lexical only;
phrase matching cannot understand negation, paraphrases, units, context or
implicit facts. A passing result requires human review.

`generate_verified_draft` is an opt-in wrapper over the existing neural model
and tokenizer. It returns a draft only if the literal contract passes and
returns `draft=None` otherwise. It never substitutes a reference answer or
fabricated template; no live routes, model registry or execution path is
changed. The trusted host must supply appropriate authorization, data scope
and contract constraints. No external API or new model training is used.

```sh
python -m languages.en.evaluation.response_verification_v109
OPENBLAS_NUM_THREADS=1 python -m unittest languages.en.tests.test_response_verification_v109
```

Twelve original synthetic output/contract pairs cover valid and invalid
literal requirements, numeric substitutions and exact structured outputs.
They are format-controlled fixtures, not independently annotated factuality
or safety tests. The baseline accepts any nonempty output.

| Metric | Nonempty baseline | V10.9 verification |
|---|---:|---:|
| Accuracy | 0.500 | 1.000 |
| Precision | 0.500 | 1.000 |
| Recall | 1.000 | 1.000 |
| F1 | 0.667 | 1.000 |
| False accepts | 6 | 0 |
| False rejects | 0 | 0 |

Applying test-oracle contracts to the eight actual frozen V10.8 generations
rejected all eight. This reveals the quality gap; it does not improve the
underlying model. The actual neural wrapper is also exercised against an
invalid JSON generation from the saved checkpoint. The measured report is
`evaluation/v109-verification-report.json` (local timings, traced Python
allocation only, not RSS). No independent factuality, hallucination,
robustness or real-world safety certification is established. V10 remains
incomplete and not production-authorized.
