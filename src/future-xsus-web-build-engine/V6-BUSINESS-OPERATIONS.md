# XSUS Web V6: integrated stock and reservations

Version 5 collection contracts add bounded capacity rules to the existing typed relational and business-logic declarations (EN/SQ/FR):

- `Reserve Quantity from Product using Stock`
- `Rezervo Sasia nga Produkti sipas Stoku`
- `Réserver Quantité depuis Produit selon Stock`

In a private request collection, declare the quantity as a required positive integer, a required reference to an approved row in another private collection, and the target capacity as a required nonnegative integer. Up to two allocations per request can consume separate resources (e.g. product stock and seats in a specific slot). Price lookups, calculated totals and business guards still run server-side.

The authoritative capacity balance is the immutable approved target quantity minus **all approved allocations referencing that row and field** across active and archived schemas of the same owner/project. Pending and rejected requests consume nothing. Approval checks every resource in the same serialized persistent-store write. Insufficient capacity leaves every resource and the pending row unchanged. Concurrent requests use optimistic revisions and cannot oversell. Cancellation is an owner-approved transition retaining the cancelled record and releasing every allocation exactly once; approved/cancelled allocation rows cannot be deleted. Referenced targets and immutable approved source records remain protected. Unique constraints continue to cover retained history. Capacity is measured in whole units, not payment currency, time intervals or perishable stock. A slot row uses an explicit unique code/date/time supplied by the owner; no automatic timezone or scheduling inference.

The owner dashboard displays total, used and available quantities, and the employee portal displays availability only for explicitly granted linked private collections. Employees may review pending requests; only the owner may cancel an approved allocation. Client role cannot use private foreign keys; public visitor forms remain unchanged. No new backend, external payment flow, stock synchronization with the separate legacy commerce catalog, or direct public authentication is implied. The persistent disk remains single-writer as before. Records are not embedded in generated or published HTML. Existing v1–v4 contracts and records are unchanged; after writing v5 records, rolling back to a reader that only supports v1–v4 is not compatible without a deliberate migration.

Example with four linked collections and two pages is in tests/fixtures/v6-capacity-fixtures.mjs. HTTP regressions run the stock and slot lifecycle in Albanian, English and French, including multi-resource failure, concurrent approval, cancellation, permissions, restart and public-data exclusion.
