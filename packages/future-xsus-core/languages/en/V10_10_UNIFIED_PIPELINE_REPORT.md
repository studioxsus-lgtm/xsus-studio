# V10.10 — experimental V7/V8/V9/V10 unified draft pipeline

Base commit: `f635ba2a28fdeed3255b97acd4e192d1ebb1e632`.
Experimental only. The V7/V8/V9 and V10 quality/production gates remain open.

`plan_prompt` uses the existing V7 professional word-sense analyzer, V8
learned concept posterior and V9 selective retrieval. It adds only resolved
sense candidates, a classified concept and at most one bounded historical
excerpt to the neural prompt as explicitly unverified evidence. Each hint
family can be independently disabled. Truncated history or oversized
context evidence is not injected. The base and augmented prompts are real
inputs to the same V10.8 neural checkpoint, not a template response or
an external model. V10.9 literal verification is always applied.

`ContextReaderV9.unified_draft` reuses scoped owner/project/session history,
excludes assistant turns, and checks host authorization before reading,
before generation and before returning. It refuses prompts longer than the
model context instead of silently truncating the planned prompt. Generation
itself retains the existing rolling-window behavior. Rejected outputs yield
no draft, and all passing drafts require human review. The host must enforce
authenticated scope and atomic revocation. This is not a prompt-injection
defense: historical evidence may manipulate the neural model even if labelled
untrusted, and literal verification is not safety or factual certification.
No live routes, product integration, persistent memory or registry changes.
English only; Albanian and other cores remain unchanged.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.evaluation.unified_pipeline_v1010
python -m unittest languages.en.tests.test_unified_pipeline_v1010
```

Four separately authored synthetic conversations exercise actual V7 senses,
V8 classification trained from the original V8 fixtures, V9 retrieval from
scoped in-memory sessions, V10.8 neural generation and V10.9 test-oracle
literal contracts. No independent annotation or new training is claimed.

| Ablation | Literal-contract drafts | Prompt tokens | Retrieved context |
|---|---:|---:|---:|
| Neural only | 0/4 | 104 | 0/4 |
| All hints | 0/4 | 728 | 4/4 |
| Without V7 | 0/4 | 464 | 4/4 |
| Without V8 | 0/4 | 705 | 4/4 |
| Without V9 | 0/4 | 511 | 0/4 |

All 20 generated attempts failed the literal contracts. The components
changed actual model inputs and generated token counts, but none demonstrated
a quality benefit in this ablation. The neural model was not trained on the
augmented hint format. The full measured report is
`evaluation/v1010-pipeline-report.json`. Timing and traced allocation metrics
are local, not production throughput or total RSS. This is wiring validation,
not evidence of successful integrated language understanding. Train on
documented evidence-conditioned examples and evaluate independently before
any promotion. V10 is incomplete and is not authorized for production.
