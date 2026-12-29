# XSUS Web V13.1 — Deep Intent Intelligence

V13.1 extends the production website-generation interpretation and persistent
admission path, not just a prompt suggester. Desired abilities are parsed as
explicit role + action + permission scope, across EN/SQ/FR. Existing reviewed
business goals and source verification remain the executable contract.

New constructions include:
- "I want customers to be able to ask for a price estimate and ask for an
  appointment requiring manual owner confirmation, but not place orders or pay
  online."
- "Faqja duhet të lejojë që klientët të eksplorojnë produktet dhe çmimet,
  ndërsa dua që pronari të mund të ndryshojë stokun. Mos lejo që klientët të
  bëjnë porosi."
- "Je veux que les clients puissent passer une commande sans paiement en ligne
  et que le propriétaire puisse modifier le stock."

The interpreter recognizes explicit permission commands, desire statements,
coordinated visitor/owner clauses, and explicitly inherited desire verbs.
Within a negative contrast, every recognized action remains excluded, including
a coordinated negative list. Positive alternatives remain ambiguous and request
clarification. Contradictions are blocked before core planning or persistent
job allocation, including equivalent actions expressed with different verbs.
Unsupported payment processing, owner restrictions and conditions still
require clarification. The existing English catalogue exclusion also accepts
the ordinary American spelling "catalog".

The compiler supports five existing business goals: inquiries, reservations,
catalogue, order requests and owner inventory. It expands grounded aliases
without supplying invented prices, quantities, opening hours, or identity.
A request for a price estimate maps to an inquiry, not an automatically
calculated or sent quote. Reservations still require owner confirmation.
Requests for unpaid orders are not payment processing. The engine does not
grant staff roles, publish sites or activate payments on the basis of
a natural-language request. Existing typed calculator, content and design
grammars remain available: quoted/labeled text and non-ability calculator
instructions are not converted into role permissions.

No external models, new service, storage increase, or other core modifications.
This is a bounded compositional interpretation layer, not a general language
model, unconstrained code synthesis, or arbitrary policy compiler.

## Reproducible verification

- `node --test tests/v13-deep-intent.test.mjs`: 30 checks. Eleven new
  desired-ability cases, seventeen blocked contradictory/unsupported requests,
  copy and calculator isolation, and authenticated HTTP lifecycle with
  persistence, ownership, real contact/booking confirmation, catalogue-only
  enforcement and order/stock arithmetic. Three isolated QA releases are
  withdrawn. The baseline V12.8 parser produced zero business goals for the
  three example requests above; the V13.1 parser extracts the grounded goals.
- `node tests/v13-intent-browser-pilot.mjs`: 12 actual Chromium views across
  three languages and widths 390/768/1280, 18 route/goal checks, including actual
  basket calculation (2 × EUR 8 = EUR 16), no horizontal overflow, no script
  errors, no indexing, and withdrawn isolated QA releases.
- Both pilots use controlled upstream interpretation/plan fixtures and the
  real production engine/compiler/runtime in disposable local directories.
  Live Render and authorized private website checks are separate evidence.
