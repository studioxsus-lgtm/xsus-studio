# XSUS Web V15.3 — Generative Code

The multilingual natural calculation compiler now generates explicit numerical
choice controls, explicit named constants, original grouped multi-operand formulas and user-selected
responsive calculator layouts directly from one brief. The output is actual
HTML, CSS and compiled JavaScript, not a sector-specific template or a demo.
It composes with the V15.2 named-page architecture and existing V6–V15.2
business features, versioning, source verification, and test/repair tools.

Example EN:
```
Create a professional website for a photo printing workshop.
## Pages: 3
### Home
### Prices
### Contact
## Functional logic
- Add a multi-variable calculator called Print estimate.
- Visitors enter Quantity as a whole number from one to one hundred.
- Visitors choose Finish from Matte=2 | Gloss=3.5 | Fine art=5.
- Visitors enter Delivery as a decimal number from zero to fifty.
- Use constant TaxFactor = 1.1.
- Calculate Total using the formula (Subtotal + Delivery) * TaxFactor.
- Calculate Subtotal using the formula Quantity * (Finish + 2).
- Calculate Tax using the formula Total - Subtotal - Delivery.
- Use a two-column layout for the calculator.
- Show the calculator on the Prices page.
## Visitor journeys
### Estimate and contact
- Home → Prices → Contact
```
All numerical inputs are illustrative and supplied by the requester; this is
an information-only estimate, not tax advice, an invoice or payment processing.
At 10 units, Gloss=3.5, Delivery=5, the three results are 66, 55 and 6.

SQ: `Klientët zgjedhin Paketa nga Bazë=12 | Premium=20`,
`Llogarit Totali me formulën (Baza + Pjesët) * 0,9`,
`Përdor një kompozim me një kolonë për kalkulatorin`.
FR: `Les clients choisissent Finition parmi Simple=2 | Luxe=5`,
`Calculez Total avec la formule (Matière + Heures * 12) * 1,05`,
`Utilisez une mise en page compacte pour le calculateur`.

- The choice list has 2–6 unique labels and unique explicit numeric values.
  Output ordering is independent of declaration order; cyclic or unused
  inputs are rejected. Up to eight explicitly named compile-time constants
  may be declared (SQ `Përdor konstanten Norma = 0,9`, FR
  `Utilisez la constante Coefficient = 1,05`). Every constant must be used
  in a formula; duplicate identifiers and collisions are rejected. Arithmetic supports + − × ÷ (ASCII equivalents,
  named operands, percentages and parenthesized arithmetic). Dot decimals
  work in all languages, comma decimals in SQ/FR formulas. The existing
  compiler, range proof, and source/runtime equality checks are authoritative.
- Three existing responsive layout contracts are generated initially:
  stacked, two-column (one on narrow screens), and compact. Labels are
  escaped and never executable. Output code is generated from verified AST
  nodes; no external calls, user scripts, dynamic eval, or arbitrary CSS.
  Choice predicates use actual discrete alternatives; receiving a handoff
  still requires proved numeric bounds (choice receivers not supported).
- This is bounded domain-specific generative engineering, not a free-form
  programming model. Unsafe or incomplete code, missing values, ambiguous
  requirements, and uncertain division by zero ask for clarification.
  No extra infrastructure, cost, or online payments.

Tests:
`node --test tests/v15-generative-code.test.mjs`.
`node tests/v15-generative-code-browser-pilot.mjs` requires existing
Playwright Core and Chromium; set CHROMIUM_PATH for a locally installed
executable. The real browser pilot verifies the independently compiled
offline artifact and isolated HTTP publication, cross-page links, choices,
calculation results, layout, invalid values and withdrawal. Only core
transport is controlled in the isolated pilot.
