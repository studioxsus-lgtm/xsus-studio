# XSUS natural evidence VIII.28 — source attribution

Test only: Bandarkar et al. (2024), *The Belebele Benchmark: a Parallel
Reading Comprehension Dataset in 122 Language Variants*, ACL 2024,
pp. 749–775: https://aclanthology.org/2024.acl-long.44/.
Dataset: https://huggingface.co/datasets/facebook/belebele.
Pinned release: https://huggingface.co/datasets/facebook/belebele/tree/c8e56b6fb6e58e7000e648ffb8828375ac7c059b.
Dataset card license CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/.
Under the authors' test-only designation, none of its records enters training,
feature fitting, threshold selection or model selection. No benchmark passage,
question or option text is checked into this repository or checkpoint archive.
The manifest identifies a fixed, parallel, benign-topic subset (813 items);
the resulting accuracy is **not** the full official Belebele score. Prediction
artifacts contain only hashed question/group identifiers, option indices,
scores and candidate window offsets; these are evaluation outputs, not training data.

Training/calibration: pre-existing XSUS partitions of SQuAD 2.0 English,
PIAF French, and Universal Dependencies Albanian STAF. See
../xsus-contrast-v15/ATTRIBUTION.md, ../xsus-scope-v13/ATTRIBUTION.md and
../xsus-relation-v16/ATTRIBUTION.md for upstream sources, licenses and decisions.
Albanian syntactic-role questions are authored from annotated dependency
edges, not natural human reading-comprehension annotations. Candidate choices
and their weak negative labels are XSUS-derived; they may be ambiguous.
