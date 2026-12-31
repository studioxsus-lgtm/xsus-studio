# XSUS Web V18.4 — Advanced Backend Generation

The server now compiles the bounded numeric macro vocabulary from V17.3 and
V18.3 for generated collection rules. It computes tiered prices, interval
allocations, scale conversions, rounding and named dependent results on the
server, before any write. Clients submit only declared input fields; forged
derived values and disallowed records are rejected atomically.

Natural SQ/EN/FR formulas preserve compact canonical macro calls through the
second compiler pass. Structured business rules accept the same vocabulary.
The resulting saved schema has only the prior audited postfix operators; no
new runtime code, arbitrary SQL, I/O, payments or executable prompt text.
Existing interval proof, typed domains, dependency DAG, expansion limit,
guards and source fingerprints still apply. Legacy non-macro formulas retain
their previous generation path. Conditional branch macro calls are not
supported; calculate a separate named result and use it in the condition.

Owner-only generated APIs additionally understand a full prose declaration,
for example:

    Create a private API named "Approved quotes" from collection "Print requests" returning fields "Code" and "Total" for approved records, sorted by "Total" descending, with 2 records per page.

Equivalent localized prose is supported in Albanian and French. The exact
collection, projection, status, sort and limit are required. The legacy
pipe-delimited syntax remains valid. Both forms bind the same immutable
V17.4 contract, permission checks, pagination and owner dashboard references.
Public/write/ambiguous declarations are not generated.

Example server workflow: create a private collection with typed Quantity,
Rate, Fee and Budget inputs, then calculate Subtotal with
`progressive(Quantity, 10, 3, 30, 2, 1)` and Total with
`roundto(Subtotal * Factor + Fee + band(Quantity, 10, 30) + rescale(Rate, 1, 50, 0, 49), 2)`.
Declare Factor and accept only when Total <= Budget. At 31 units, Rate 11,
Fee 5 and Factor 0.9, Subtotal is 71 and Total is 98.90. Approved records
feed the projected API, grouped report and owner dashboard without exposing
private records. No online payment processing is involved.

Verification: `node --test tests/v18-backend-generation.test.mjs` and
`XSUS_MAIN_DIR=/path/to/main node tests/v17-generated-dashboard-browser-pilot.mjs --v18-backend`.
The pilot uses actual main collection UI, authenticated loopback HTTP,
durable writes, approval, dashboard refresh, three devices and public
withdrawal in a disposable local environment.
