# XSUS Web V9.6 — Integration Intelligence

Previously V9.3 typed input tools (bounded integer/decimal and numeric choice)
could not use the cross-page transfer functionality. They can now link to
other typed or ordinary tools using explicit field mappings in SQ/EN/FR.
The revised compiler verifies reciprocal identities, real distinct pages,
mapping keys and numeric domain overlap. A non-overlapping direct input
mapping is rejected before source is saved. The new versioned runtime checks
typed source inputs, then validates every incoming number against its
receiving field (including choice membership and integer/decimal bounds)
before assigning any mapped values. An invalid fragment is rejected as a
whole, not partially applied. In Studio preview, the destination definition
is checked before internal navigation as well. The original numeric transfer
and V9.3 calculator runtime bytes remain unchanged.

Example:
Interactive tool: Quote
Fields: Hours [integer 1..30]; Rate [choice Basic=10|Premium=20]
Results: Base = Hours times Rate; Total = Base times 1.2
Tool page: Home
Transfer to: Estimate review; Total = Quote amount; Hours = Duration; Rate = Selected rate
Interactive tool: Estimate review
Fields: Quote amount [decimal 0..1000]; Extra [decimal 0..50]; Duration [integer 1..20]; Selected rate [choice Basic=10|Premium=20]
Results: Subtotal = Quote amount plus Extra; Final = Subtotal plus Duration plus Selected rate
Tool page: Estimate

Existing project link editing uses the same checks. A domain change that
would make a mapped pair incompatible is rejected. Existing owner-scoped
business logic, reference/lookup, capacity and approval workflow contracts
remain enforced by the server.

Project analysis and memory → Project integrations shows the exact saved
numeric transfer, record reference, server lookup, capacity reservation and
approval workflow relationships, with field mappings and both page paths.
The summary is derived from canonical source and independently checked by
the client. It is not a runtime certification or a private record inventory.

A numeric visitor transfer is an editable local estimate only. It never
creates business records, supplies an authoritative catalog price, submits
an order, or enables payments. Backend relation tests demonstrate that
forged browser prices/totals are refused and the saved catalog value is
used for the server calculation. Private records never appear in page markup.

Tests include combined two-page typed transfers plus three related collections
in all three languages, valid and invalid fragments, tampered bindings,
cross-page proposal edits, workflows/capacity inventory, owner isolation,
server pricing, export/HTTP/private preview and actual Chromium with three
viewports. All temporary isolated publications are withdrawn.
