# V10.5 — resumable neural training and optimizer-state verification

Experimental infrastructure; no production promotion.

`training/training_state_v105.py` supplies epoch-boundary continuation. It
stores model arrays, Adam first/second moments, optimizer update count,
architecture, tokenizer merges, fixed total epoch schedule, completed epoch,
seed and SHA-256 of the ordered encoded training rows. Epoch-specific seeded
shuffling permits deterministic continuation without storing Python RNG state.
The checkpoint is created atomically via a temporary file and an exclusive
hard link; existing files are not overwritten. Load disables pickle and
validates the corpus fingerprint, update count, array names/shapes/dtypes,
finite values and nonnegative second moments. This is a local trusted-artifact
format; untrusted remote archive ingestion and mid-epoch recovery are not
implemented. Filesystem crash durability is not independently verified.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.evaluation.training_resume_v105
python -m unittest languages.en.tests.test_training_state_v105
```

The reproducible experiment trains the real 99,204-parameter, four-head
model on all 216 existing training rows for four epochs, then repeats the
same run with a save/reload after epoch two. Both execute 864 Adam updates.
All final neural weights and both Adam moments are **bit-identical** on this
local CPU and numerical runtime. The temporary continuation checkpoint was
1,560,125 bytes; the uninterrupted run took 1.926 s versus 1.880 s for the
save/reload run. These are one-run measurements, not a speed claim.
The measured report is `evaluation/v105-training-resume-report.json`.
The temporary continuation state is not a promoted model. The utility has not
yet replaced the V10.4 training loop, and does not checkpoint validation-best
state or early-stopping counters. Cross-platform floating point identity,
GPU, distributed training and recovery at arbitrary steps remain unverified.
No external model, deployment, paid infrastructure or other core change.
