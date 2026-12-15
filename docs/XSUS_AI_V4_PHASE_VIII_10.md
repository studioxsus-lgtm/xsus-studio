# XSUS AI V4 — Phase VIII.10: Model Scaling & Professional Training Infrastructure

An offline, separate PyTorch tensor backend trains XSUS-owned weights from random initialization. It uses pre-normalized causal scaled dot-product attention, GELU, residuals, learned positions and language embeddings, tied token/output weights, AdamW and gradient clipping. Default reference configuration: 4 decoder layers, 4 attention heads, width 64, FFN 128, context 64 BPE tokens, 160,000 trainable parameters. Configuration and attention/checkpoint/token budgets are bounded. The Python byte-BPE trainer learns only from the training partition and reproduced the exact existing 96 merge rules. JSON and bounded JSONL ingestion enforce declared original CC0 provenance, distinct record IDs, normalized exact deduplication, language balance and optional split-exclusive source groups. Data is still loaded into memory, not a distributed streaming pipeline. No external license ownership or semantic leakage verification is claimed.

## Reproduction

Run from the branch root in an isolated Python environment:

```sh
python -m pip install -r training/xsus/requirements.txt --index-url https://download.pytorch.org/whl/cpu
python -m unittest discover -s training/xsus -p 'test_*.py' -v
python training/xsus/scale.py --output artifacts/xsus-scale --stop-after 6
python training/xsus/scale.py --output artifacts/xsus-scale --resume
```

The local run used Python 3.13.5, PyTorch 2.10.0+cpu, 2 CPU threads, 108 existing synthetic training records and 27 held-out records. It trained six epochs, then resumed to twelve, 168 optimizer steps total. The report stores measured loss and free-generation diagnostics. A separate bounded test proved bit-for-bit equivalence of weights and optimizer tensors between interrupted and uninterrupted CPU runs. Atomic epoch-boundary checkpoints preserve plan, dataset/tokenizer identity, model, moments and progress; trusted local files only, one process per output directory. Incomplete epochs replay. `weights_only=True` is used on load; this is not cryptographic authentication. Full binary checkpoint is generated locally rather than tracked in Git. The new CPU-specific workflow verifies tokenizer parity, dataset validation, masking, resume, and backend selection.

For an already provisioned compatible CUDA host, install the matching PyTorch CUDA build using the official installation instructions; then add `--device cuda` and optionally `--precision bf16` to both training and resume commands. CUDA is explicitly required when selected, and BF16 requires device support. GPU performance, parity and stability remain unverified; no GPU or paid instance provisioned. The source does not use external pretrained weights or APIs. Node production runtime and the other XSUS cores remain unchanged. The small synthetic corpus is inadequate for reliable chat, as the held-out greedy generation results show. A larger properly licensed dataset, distributed data loading, long-context evaluation, GPU validation and meaningful held-out instruction benchmarks remain required before deployment as a chat model.
