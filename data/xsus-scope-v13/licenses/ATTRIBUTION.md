# Licensed source data and attribution

This directory and the selected QA data are distinct from independent XSUS code.
The extracted QA material is distributed under [Creative Commons
Attribution–ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/),
including the original dataset-derived material, selected and transformed
as described below. Keep attribution and share-alike terms with any adapted
redistribution.

* **SQuAD 2.0** — Pranav Rajpurkar, Robin Jia, Percy Liang, and Wikipedia
  contributors. [Project and data licence](https://rajpurkar.github.io/SQuAD-explorer/).
  [Exact upstream file](https://github.com/rajpurkar/SQuAD-explorer/blob/eee5fdbf62f8613a7812b03419e6b29617b74fd1/dataset/dev-v2.0.json).
  The publisher states CC BY-SA 4.0. Original context, question, answers,
  plausible answers and answer offsets are retained; selected articles,
  paragraphs and questions are a new internal article-disjoint split of
  the public development data, not official SQuAD benchmark evaluation.
  Original Wikipedia credit can be resolved using the stored article title
  at https://en.wikipedia.org/wiki/ and the corresponding article revision
  history. Article/paragraph indices and original QA IDs are retained.
* **PIAF v1.0** — Etalab/PiAF and French Wikipedia contributors.
  [Publisher dataset page](https://piaf.netlify.app/dataset/) specifies
  CC BY-SA for the data, distinct from repository source-code licence.
  [Exact file](https://github.com/etalab-ia/piaf-code/blob/86948a73b26498948e70ad92e4b9b0231eac81f7/piaf-v1.0.json).
  Original French article titles and question IDs are retained, connecting
  the material to the corresponding French Wikipedia article and revision
  history at https://fr.wikipedia.org/wiki/. Source HTML title tags are
  metadata, not rendered UI.
* **UD Albanian-TSA** — Marsida Toska, Uppsala University, Universal Dependencies,
  Albanian Wikipedia contributors.
  [Upstream treebank](https://github.com/UniversalDependencies/UD_Albanian-TSA/tree/455dae266d93bcbc6e8ff2f6cd30b5a5c39f9967),
  [documentation](https://universaldependencies.org/treebanks/sq_tsa/).
  CC BY-SA 4.0. Original source CoNLL-U file, license and README retained,
  exact Git blobs verified. Source sentences have grammatical annotation,
  not pre-existing QA labels. XSUS selected 35 sentences and authored
  questions, span answers, rival proposals and unsupported questions;
  these new annotations are not independently reviewed.
* The fresh known-catalog records come from the already pinned CLDR 49
  Unicode-3.0 data files in VIII.22 (see its original attribution and
  licences). Only data, not the restricted UTS #35 specification.
  Missing SQ or FR display labels reuse the source English label and
  are explicitly marked. Source records are a snapshot, not official
  or guaranteed current data.

The selection algorithm, exact original Git blob SHAs, source file paths,
selection indices and changes are recorded in ../provenance.json and
training/xsus/scope_extract.py. Excluded articles and full SQuAD/PIAF
upstream files are not redistributed. The source subset is independently
replayable with the original files. No claim of author endorsement,
verified current-world truth or independently reviewed derived QA.
