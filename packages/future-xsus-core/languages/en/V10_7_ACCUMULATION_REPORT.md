# V10.7 — token-weighted gradient accumulation and recovery

Experimental infrastructure only. V10.5's epoch-boundary training state now
supports stacked models and accumulation groups of 1–64 examples. Each
example's mean masked gradient is weighted by its supervised target count,
then divided by the total target count before the clipped Adam update.
The final partial group is flushed. Accumulation=1 preserves the original
single-example path. Restored state includes block count and accumulation
size, with backwards-compatible defaults for earlier states. Update count
must match completed epochs and the number of groups per epoch.

```sh
OPENBLAS_NUM_THREADS=1 python -m languages.en.evaluation.training_resume_v105 \
  --layers 2 --accumulate-steps 4
python -m unittest languages.en.tests.test_training_state_v105
```

The experiment uses all 216 existing encoded training rows, the actual
131,972-parameter two-block model, four epochs and four examples per group.
Both uninterrupted and interrupted-after-epoch-2 runs perform 216 optimizer
updates. Neural weights, first moments and second moments match bit for bit
after reload on the local CPU/runtime. Unit tests independently compare the
accumulated update with the token-weighted reference gradient and exercise
partial groups and checkpoint recovery. Checkpoint recovery and gradient
accumulation are epoch-boundary utilities, not a live service or mid-epoch
recovery mechanism. The temporary continuation file was 2,183,864 bytes;
continuous run 2.407 s and resumed run 2.504 s. No speedup is claimed.
Measured report `evaluation/v107-accumulated-resume-report.json`.
No additional generative candidate or quality improvement is claimed for
this infrastructure phase. V10 remains experimental and not production-ready.
