# V14.6 — Natural relationship and approval intelligence

The existing V14 natural collection compiler now accepts explicitly named relational
fields, authoritative numeric lookups, inventory/capacity reservations, composite
uniqueness and approval-triggered successor records in English, Albanian and French.
A collection requires its name, access, typed fields, count limit and destination
page; plain foundational tables need not contain an artificial calculation.

Example (inside a private collection):
- Record Product as a required reference to Products by Code.
- Derive Unit price from Price through Product.
- Reserve Quantity from Product using Stock.
- Calculate Total by multiplying Quantity by Unit price.
- After approval of Request, create this record.
- Copy Product from Product.
- Copy Quantity from Quantity.

The target display field must be required unique text/email; the source numeric
value is server-owned. Reservation uses a required positive integer quantity and
nonnegative integer capacity. Approval creates one pending successor, not an
automatic approval. Every required destination input must be mapped. Existing
schema fingerprints, validation, transaction, authorization, idempotency, lookup,
capacity and workflow contracts are reused. Unknown fields, cycles, incompatible
maps and public references fail closed before generation. No database or external
service is added; no payment is executed. Scope remains at most four collections
and eight fields per collection. A dependent record may prevent cancellation
until its relationship is resolved; no automatic deletion is performed.

Tests: multilingual four-table requests / products / orders / dispatches,
exact equivalence to the established V6 schemas, authenticated HTTP review,
oversell rejection, replay, role scope, protected records, persistence, invalid
declarations, and automatic isolated collection QA.
