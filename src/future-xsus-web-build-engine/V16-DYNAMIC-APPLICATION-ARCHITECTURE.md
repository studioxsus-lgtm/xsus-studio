# XSUS Web V16.2 – Dynamic Application Architecture
The visitor can specify the exact existing destination of a supported business
function rather than accept a sector template or implicit home-page fallback.
Example: "As a visitor, I want to obtain a quotation on page \"Estimates\"."
Equivalent SQ "Si klient, dua të kërkoj një ofertë në faqen \"Vlerësimet\"."
and FR "En tant que visiteur, je veux obtenir un devis sur la page \"Estimations\"."
An explicit plain or structured page list is required. The compiler binds
contact, booking and catalogue (including offline order requests when explicitly
permitted) to the selected page before generating the source. It preserves
declared page names and sections; ambiguous, missing or conflicting destinations
are rejected rather than guessing or silently moving an existing functional
section. Catalogue/order share their actual operational surface; there is no
invented per-page access policy. Owner management stays in the authenticated
existing dashboard. A scoped catalogue does not activate orders by implication.
The original page name and exact generated route are persisted in the existing
scenario memory. Each saved revision recomputes coverage from the actual source,
including exclusion and unique placement. A moved or duplicated feature blocks
new publication and does not change the previous release. The Studio verifies
this evidence independently and shows the named route even when review is needed.
Legacy V16.1 unscoped stories remain compatible. Online payments remain off.
No database, external service, quota or hosting plan is changed.

## Verification
`node --test tests/v162-dynamic-architecture.test.mjs`: six multilingual
placement cases, invalid destinations before core calls, and persistent
source drift/publication guard. `node tests/v162-architecture-browser-pilot.mjs`:
six isolated real HTTP/Chromium projects, 72 views, 288 functional presence and
absence checks, 48 backend controls, 24 localhost routes withdrawn. Core
transport fixture responses are used in local runs; live testing is separate.
