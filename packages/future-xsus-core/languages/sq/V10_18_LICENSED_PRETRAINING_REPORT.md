# V10.18-SQ — licensed Albanian text and tokenizer comparison

Base Future XSUS Core commit: `88851773d110430ad72514568e2db3ca3b1e9044`.
Experimental only. Both candidates are **rejected for promotion**.

## Licensed corpus

Mozilla Common Voice community sentence collector, pinned source
https://github.com/common-voice/common-voice at revision
`54ca0b89dc9fee419a8a40f5fe122bffbee74805`, file
`server/data/sq/sentence-collector.txt` (4,656 lines). The data-directory
license at `server/data/LICENSE` is CC0 1.0 Universal. Source and license
SHA-256 are checked against the manifest; both extracted split files were
reproduced byte-identically.

The selected 1,600 sentences are a constrained subset: alphabet/punctuation
and length filters, selected sensitive-topic exclusions, exact normalized
and sorted-word deduplication, and deterministic hash-based split. Original
source line numbers are retained. No audio, speaker metadata or user history
was imported. The public source license is documented, but there is no
independent audit of each contributor's rights, personal identifiers,
linguistic quality, document-level overlap or semantic contamination.
The text is not a verified factual knowledge base.

| Split | New licensed sentences | Words | Earlier authored prose |
|---|---:|---:|---:|
| Train | 1,444 | 10,616 | 20 |
| Validation | 156 | 1,145 | 4 |

The existing 48/8/8 instruction train/validation/test splits remain unchanged.
The extraction excludes all exact and sorted-word matches to known prior
data. The external text validation is sentence-level, not source-document
level; no independent annotation or human review is claimed.

## Two trained candidates

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.sq.training.experiment_v1018 \
  --output /tmp/sq-v1018-fixed.npz --pretrain-epochs 3
OPENBLAS_NUM_THREADS=1 python -m languages.sq.training.experiment_v1018 \
  --output /tmp/sq-v1018-bpe.npz --pretrain-epochs 3 --new-merges 384
```

Both start with random weights, use the same two-block width-64 architecture
and train from 1,464 prose/sentence documents, 160 validation documents,
then run response-masked SFT on the existing Albanian instructions.
Candidate A uses the original 388-token SQ tokenizer; B refits a 644-token
byte-pair tokenizer exclusively on training documents and instructions.
No English learned weights or corpus used. Validation selects weights.

| Metric | A: fixed tokenizer | B: refitted tokenizer |
|---|---:|---:|
| Parameters | 131,972 | 164,996 |
| Pretraining targets/epoch | 42,783 | 30,514 |
| Pretraining selected epoch | 3 | 3 |
| Pretraining updates | 4,392 | 4,392 |
| Pretraining validation loss at selected epoch | 3.4482 | 4.4012 |
| SFT selected epoch | 2 | 1 |
| SFT updates | 240 | 192 |
| Training loop time (CPU) | 24.05 s | 23.96 s |
| Peak traced allocations | 11,860,655 B | 11,355,892 B |

Different tokenizers have different token lengths, so token loss and
perplexity alone are not directly comparable between A and B. Use bits per
response byte plus EOS for the common authored holdout. B also has more
embedding/output parameters; this is not a tokenizer-only ablation.

## Frozen instruction holdout

| Metric | V10.17-SQ prose | V10.18 A | V10.18 B |
|---|---:|---:|---:|
| Loss/token | 4.7379 | 3.7387 | 4.4137 |
| Perplexity | 114.19 | 42.04 | 82.57 |
| Response tokens | 180 | 180 | 140 |
| Bits/response byte plus EOS | 3.8329 | 3.0246 | 2.7771 |
| Exact matches | 0/8 | 0/8 | 0/8 |
| All required terms | 0/8 | 0/8 | 0/8 |

For A, the licensed validation loss with the fixed tokenizer moved from
4.9488 (prior model) to 3.4098 after pretraining, then 3.6194 after SFT.
The rise after SFT demonstrates partial forgetting. B's tokenization makes
its licensed per-token losses non-comparable with the previous model.
Both candidates improve byte-normalized likelihood, but neither improves
actual response accuracy. The unchanged promotion gate rejects them.
The eight authored cases are too small to establish practical intelligence.

## Artifacts

| Checkpoint | Bytes | SHA-256 |
|---|---:|---|
| `evaluation/v1018-sq-experimental.npz` | 494,542 | `cef9ada8f9f3409d7cafb89ff96bdcc4075b0d024f5c011faf9cad0a4ec20a5d` |
| `evaluation/v1018-sq-bpe-experimental.npz` | 618,025 | `6957c6795e65ef896941d8864d5108be27872025276aadd56a643fd396b2d213` |

Matching JSON reports contain measured epoch history and raw generations.
The fixed-tokenizer run was measured before the byte-normalized reporting
field was added; its value above is derived from the recorded token loss
and shared response byte count. Both archives use the isolated SQ format.
Local CPU only; no paid resources, public routes, active registry, English
engine, Hyper XSUS Core, XSUS AI Core or main branch changes.
Local regression: 3,141 English, 330 Albanian, 11 contracts and 554
integration tests passed (4,036 total).

Next: expand and review Albanian instructions and test data independently;
baseline generation quality is the limiting factor, not token loss alone.
