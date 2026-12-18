# VIII.32 source attribution
Tafjord, Dalvi, and Clark, *ProofWriter: Generating Implications, Proofs, and
Abductive Statements over Natural Language*, Findings of ACL-IJCNLP 2021,
https://aclanthology.org/2021.findings-acl.317/.
Original release V2020.12.3:
https://aristo-data-public.s3.amazonaws.com/proofwriter/proofwriter-dataset-V2020.12.3.zip.
Used pinned third-party parquet mirror alexdeath53/proofwriter-source,
revision ea98110c48c674c3f8c2b35b4c6b66b2146f7f8e. The mirror describes itself
as an unmodified representation of original AI2 data and lists Apache-2.0
inherited from RuleTaker. We verified each parquet SHA-256 against its pinned
LFS OID, not equivalence to the original zip. No raw source data distributed.
The OWA subsets use hard negation, not closed-world negation as failure
(see paper Appendix A.2); ~ in source body representation is audited as
explicit negative. Source labels and formal annotations are evaluation/audit
only. No source proof annotation supplied to the inference engine.
