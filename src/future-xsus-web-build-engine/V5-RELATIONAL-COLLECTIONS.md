# XSUS Web V5 — Phase 3: relational collections

Private collections can link to actual approved records in the same project.
The generated schema contains the target collection fingerprint and unique
display field; row values contain only record UUIDs. In the authenticated
owner dashboard the choice is shown using that display field, not a copied
string. Supported fields use `Lidhje(Klientët|Email)`,
`Reference(Customers|Email)`, `Référence(Clients|Email)` or the equivalents
`lidhje me Klientët sipas Email`, `reference to Customers by Email`,
`référence vers Clients par Email`.

A target must have a required unique text/email field. Forward references
are resolved from declared collections and cycles, ambiguous names,
missing targets and references from public forms are rejected. Only an
approved target record can be selected. Every create/update checks the
same owner and project; linked records cannot be deleted while referenced
(including archived schemas). Revision and replay protections are unchanged.
Existing version 1 schemas and persisted data retain their identity. A
schema with reference fields uses version 2; the storage envelope is
unchanged. No external database, real payment or automatic stock deduction
is introduced.

Private reference schema and records are not included in public HTML or
public submission routes. Linking a public-request collection is permitted
only from an owner-only collection, and only after owner approval.
This phase establishes referential integrity; order totals, booking
capacity, stock mutations and cross-page visitor workflows remain separate
existing functions, not implied by a reference. The collections do not
automatically synchronize with the existing catalogue or reservation
subsystems. No payment processing is enabled.
