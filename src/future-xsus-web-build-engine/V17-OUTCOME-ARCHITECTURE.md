# XSUS Web V17.2 — whole-system outcome architecture

Build a guided visitor path from **what the visitor must accomplish**, not
from hard-coded sector pages. The V17.1 explicitly scoped visitor stories
remain the authoritative action and page contracts. The architecture compiler
resolves them to actual generated routes, builds a named directed graph and
produces working links. Multiple lines with the same quoted journey name
express branches. A named calculator or interactive component can be referenced
using `function "Name"` (SQ `funksioni`, FR `fonction`).

Example (each line is one independent instruction):
```
Create a professional website for an optical repair studio. With exactly 4 pages: Home, Estimates, Visits, Instruments.
Visitors should be able to request a quote on page "Estimates" and request a consultation on page "Visits" and browse the products and prices on page "Instruments".
The owner needs to review quote requests and confirm booking requests and manage inventory.
Customers should not be able to submit an order request.
No online payments.
Outcome journey "Plan a repair": "Home" → browse the products and prices → request a quote → request a consultation
```

SQ uses `Rrugëtim i rezultateve "Planifiko riparimin": "Kreu" → shohin
produktet dhe çmimet → kërkojnë një ofertë`; FR uses `Parcours de résultats
"Planifier": "Accueil" → consulter les produits et les prix → demander un devis`.
The destinations are resolved from existing stories; the compiler asks for
clarification if a story lacks a unique declared destination, is prohibited,
owner-only or unsupported. It rejects loops, mixed architecture declarations,
and conflicting navigation. The same named architecture source verification
runs after compilation, before saving and at both publication boundaries.
The owner can still edit and restore versions; drift is detected via the
existing owner-only named architecture memory and blocks publication.
This does not grant authorization, submit a form automatically, create an
unrequested workflow transaction, expose private records or enable payments.
No external infrastructure or cost changes.

## Verification
```sh
node --test tests/v17-outcome-architecture.test.mjs
node tests/v17-outcome-architecture-browser-pilot.mjs
node scripts/run-regression.mjs
node --test tests/browser/*.test.mjs
```
Local pilot uses the real HTTP gateway, storage and Chromium with controlled
identity and upstream core transport fixtures; production is verified separately.
