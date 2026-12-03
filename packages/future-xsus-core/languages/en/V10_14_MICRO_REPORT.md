# V10.14 — licensed prose and XSUS-LM Micro CPU pilot

Base commit: `a5b3c5083933024b755ae94046c73389617b3280`.
Experimental only. Not a production release.

## Licensed corpus

Microsoft Writing Style Guide (Microsoft and contributors), adapted by XSUS:
https://github.com/MicrosoftDocs/microsoft-style-guide at commit
`c6945c32294e845a84b192a094fb1b7c2c452a6a`.
Documentation license: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Source license: https://github.com/MicrosoftDocs/microsoft-style-guide/blob/c6945c32294e845a84b192a094fb1b7c2c452a6a/LICENSE.
The source does not endorse XSUS. The corpus is an adapted subset: headings,
metadata, markup, fenced code, links, tables and identifier-like paragraphs
are filtered and whitespace/emphasis normalized. The manifest includes the
source revision, verified license hash, attribution and extracted file hashes;
each row records its source path and paragraph ordinal. Global exact
normalized deduplication and exact evaluation-field exclusion are applied.
There is no claim of independent third-party copyright review, comprehensive
PII removal or semantic contamination exclusion. Public names/product names
may remain. This is writing guidance, not a broad general-purpose corpus.

| Split | Paragraphs | Source documents | Words |
|---|---:|---:|---:|
| Train | 1,398 | 594 | 34,157 |
| Validation | 102 | 55 | 2,557 |

Document-level deterministic split with zero shared source paths and no exact
normalized paragraph duplicates. All 1,500 paragraphs are persisted with
provenance. These are prose paragraphs, not 1,500 independent instructions.

## First Micro profile (trained, not hypothetical)

1,083,268 trainable parameters; 3 causal Transformer blocks, 6 attention
heads per block, residual width 192, FFN width 384, context 256, existing
388-token training-only BPE vocabulary. All weights start from seeded random
initialization. One CPU pretraining epoch uses the 1,398 licensed paragraphs
split into 1,418 nonoverlapping target windows (136,509 next-token targets).
Then two supervised epochs use 144 original XSUS instruction/replay rows
and 36 validation rows. The model was not fine-tuned on the test suites.
The comparison changes architecture, corpus and training budget together;
it is not a controlled scaling ablation. The 1M scale is a bounded pilot,
not evidence that this data/parameter ratio is sufficient.

```sh
# Source checkout must be clean and at the exact pinned revision.
python -m languages.en.data.preparation.licensed_corpus_v1014 \
  --source /path/to/microsoft-style-guide --output-dir /tmp/new-corpus-dir
OPENBLAS_NUM_THREADS=1 python -m languages.en.training.experiment_v1014 \
  --output /tmp/xsus-micro-int8.npz --full-output /tmp/xsus-micro-float.npz \
  --pretrain-epochs 1 --sft-epochs 2
```

Pretraining train/validation loss 6.3819/6.3549 → 3.0589/3.1119; training
loop 60.135 s. SFT train/validation loss 4.4462/4.7420 → 2.4959/3.0841;
training loop 9.789 s. Traced Python allocation peak 68,002,767 bytes,
not total RSS. Local CPU only, one BLAS thread, no paid resources.

## Frozen generation evaluation

| Suite | V10.13 loss | Micro float32 | Micro int8 |
|---|---:|---:|---:|
| New corpus (8) | 3.5408 | 2.9212 | 2.9210 |
| V10 (8) | 3.8468 | 3.4840 | 3.4841 |
| V7 (12) | 3.8151 | 3.2365 | 3.2368 |
| Legacy (72) | 4.1005 | 3.5158 | 3.5152 |

Same tokenizer and prompt format permit token-loss comparison. All four
suites improved on likelihood, but **all three models produced zero exact
matches**. On the new corpus challenge, both Micro versions produced 0/2
valid JSON and 0/6 outputs containing all required phrases. The candidate
is **rejected for promotion**. The test sets are authored and not independently
annotated. No practical generalization, factuality or safety is established.

## Real model archives and quantization

| Archive | Bytes | SHA-256 |
|---|---:|---|
| Float32 | 4,025,508 | `8e3702dbad41bdcdf5b5d15d66b8afaa03501f8d43e5ec3a3a02dacfb6ba703c` |
| Int8 | 941,495 | `c1b59e45616c34a250471d28d043c9f6446b24e9339411f23afe11534acc98aa` |

Symmetric per-tensor int8, max absolute parameter error 0.0020542. The
loader restores float32 weights for NumPy inference; this is storage
quantization, not native int8 compute or demonstrated speed improvement.
On the new test Micro float32 measured ~162 tokens/s, int8-dequantized ~156
tokens/s, versus V10.13 ~1,714 tokens/s. This local run does not establish
production latency. Both archives are experimental and outside the registry.
Full metrics and generated output details: `evaluation/v1014-micro-report.json`.
No live routes or other cores changed. V10 remains incomplete.
