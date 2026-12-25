# XSUS Web V4 — grounded business intent (phase 1)
The visitor journey compiler interprets a bounded goal sentence into typed
actions, exact routes, real capability requirements and ordered forward links.
It does not generate arbitrary executable code, invent business data or run
transactions. The existing independent Future/Hyper review remains in the
generation pipeline; the source compiler checks the reviewed result.

## Example request
```
Krijo website për servis biçikletash. Pa pagesa online.
Klientët fillimisht shohin shërbimet në faqen "Shërbimet", pastaj kërkojnë rezervim në faqen "Takimet", në fund dërgojnë mesazh në faqen "Kontakt".
```
Equivalent English/French requests use "Customers first ... then ... finally ..."
or "Les clients doivent d’abord ... puis ... enfin ...". Supported action
families are viewing services, catalogue or gallery, requesting a reservation,
sending a contact message and submitting an order request. Names of pages
are optional when the target can be resolved uniquely. With no strict page
list, a missing route is created from the requested action or exact supplied
title. With a strict page list or structured layout, the compiler asks for
clarification instead of adding a missing page. Two to five distinct actions
are supported; repeated page names are allowed when two steps share a page.

For each step the compiler writes a real local anchor and, for operational
steps, the existing reviewed feature marker where required. Catalogues and
reservations require owner configuration; public contact, booking and order
requests use the existing server endpoints, not generated fake endpoints.
An order request does not charge a payment; owner confirmation and stock
validation remain server-side. The ordered links support navigation, not
automatic cross-page transfer of visitor data.

In Project analysis and memory, the Business journey report is derived from
the saved HTML. It shows steps, connected destinations and source-level
effects. A missing/broken step or feature is reported as incomplete. This is
not proof that an unpublished project or unconfigured service is live.

The generation gate rejects unsupported actions, conflicting exclusions,
ambiguous pages and incompatible strict scope. Quoted marketing copy or
explicit text/body fields do not activate a workflow. Tests use actual saved
source, immutable approval-based publication, isolated HTTP form submissions,
owner access, stock and reservation states.
