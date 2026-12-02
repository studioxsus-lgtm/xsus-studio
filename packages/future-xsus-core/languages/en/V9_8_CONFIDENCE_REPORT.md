# V9.8 — experimental reference confidence and presentation adaptation

Base commit: `e74d505ea52005b4735a3f30f3c9c680a33f8bea`.
Experimental only. V7, V8, V9.1 and V9.5 candidate gates remain open.

The reference layer reuses V9.3 candidate results. A two-stratum calibration
model learns correct/total counts for explicit and singleton-unverified
reference candidates; Laplace smoothing estimates `(correct+1)/(total+2)`.
At least three calibration samples are required per stratum. Ambiguous,
conflicting, truncated or unsupported references do not receive a score.
An estimate cannot override an existing clarification requirement or verify
an identity. `PresentationProfile` restricts preferences to allowlisted
detail and domain metadata; it does not persist preferences, alter authorization,
change candidate rankings, or generate domain-specific knowledge.

`ContextReaderV9.reference_confidence` reuses existing scoped reference
retrieval and rechecks authorization before returning. Host-authenticated
preferences may be passed in; they are not a source of policy authority.
English only. No external API or production route is introduced.

## Verification

```sh
python -m languages.en.evaluation.context_confidence_v98 --output /tmp/xsus-reference-v98.json
python -m unittest languages.en.tests.test_context_confidence_v98
```

Eleven separately authored calibration cases and eight holdout cases test
synthetic singleton reference correctness, with exact tokenized overlap
checked. The baseline uses 1.0 for explicit hints and 0.5 for singleton
pronoun hints; it is deliberately simple and overconfident on explicit hints.
The candidate Brier score (lower is better) was 0.219388 versus 0.250000.
Training took 0.00123 s and evaluation 0.000825 s. Traced Python allocation
peak: 18,121 bytes, not total process RSS. Timings are local and exclude
session service overhead.

Checkpoint SHA-256: `a75b765fb3025f61dd66350ca65aeac019aa4645e580213b9cc7f111e3913fa6`.
It was serialized and restored before evaluation and remains in the
evaluation directory only. This small improvement does not establish
real-world calibration, reliability or production readiness. No independent
linguistic annotation or general domain adaptation is established. Larger
disjoint evaluation sets, reliability plots, calibration error and selective
risk/coverage under distribution shift remain necessary. V9 is incomplete.
