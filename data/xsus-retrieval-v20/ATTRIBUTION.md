# VIII.30 source provenance
QASC, Khot et al. (AAAI 2020), CC BY 4.0, same pinned train and validation
parquet and exact selected groups as VIII.29: see ../xsus-semantic-v19/provenance.json
and ../xsus-semantic-v19/ATTRIBUTION.md. No raw text redistributed by this phase.
No Belebele source opened or used. The frozen VIII.29 checkpoint includes
its earlier permitted training corpora. The new retrieval ranker and IDF
learn only from the QASC official-train training partition. Validation texts
are added as unlabelled facts to a shared closed retrieval collection only
after policy lock. Other evidence pairs are weak negatives: some can support
the answer without matching both annotated source sentences.
