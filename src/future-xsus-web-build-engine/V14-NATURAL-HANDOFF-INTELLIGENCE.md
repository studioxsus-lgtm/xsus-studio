# XSUS Web V14.4 — natural cross-page numeric workflows

Build independently named calculators from ordinary language, incorporating
V14.1–V14.3's existing typed inputs, arithmetic and conditional decisions.
A natural handoff now binds an exact declared input or computed result from
one calculator to an exact input on a second real page. It uses the existing
reciprocal transfer graph, generated source, versioning, browser verification,
and publication gate. No new runtime or code-execution surface is needed.

English example (see fixtures for the complete two-page prompt):

> Add a multi-variable calculator called Repair estimate.
> ... declare the input ranges, Base, conditional Surcharge and Total ...
> Show the calculator on the Home page.
> Add a multi-variable calculator called Final quote.
> ... declare Amount, Units, Extra and the review computations ...
> Show the calculator on the Prices page.
> When visitors continue from Repair estimate to Final quote, carry Total into Amount and Quantity into Units.

With Quantity 10, Rate 10, Fee 5, the first calculator produces 105 after
evaluating the stated conditions. Continue copies Amount=105 and Units=10
into the second page; the visitor enters Extra=3 and the second calculation
produces 128 (including explicitly defined handling of 20).

SQ: "Kur vizitorët vazhdojnë nga Oferta te Përmbledhja, kalo Totali në Vlera dhe Sasia në Njesite."
FR: "Lorsque les visiteurs passent de Devis à Récapitulatif, transférez Matériaux vers Montant et Lots vers Unités."

At generation, natural handoffs require distinct titles, real separate pages,
unambiguous declared mappings (1–4 numeric values), and full compatible source
interval coverage by the destination. The conservative proof includes
conditional branch unions, intermediate arithmetic, and rounded output
bounds. A receiving integer field requires proof of a whole-number source
(e.g. typed integer inputs or integer-only arithmetic without division).
This is stronger than the existing structured format's overlap rule
at initial generation. Later edits remain subject to the existing reciprocal
validation and receiver's atomic validation. Conservative range analysis
may ask for clarification when dependencies are correlated.

A project may contain up to four tools and two independent pairs, not
arbitrarily chained/fan-out transfers: the existing reviewed contract permits
one reciprocal link per tool. Each natural tool uses explicit 3–8 fields
and 2–6 results, at most twelve nodes. No implicit routing, automatic forms,
database writes, authorization, orders, financial payments or trusted
server prices: only the specified numbers travel in a local fragment after
a visitor presses Continue. Receiving values are editable estimates.
Invalid source input hides the link; malformed or out-of-range destination
fragments are refused atomically. Legacy structured and single-tool requests
retain their existing behavior.

Verification:
- `node --test tests/v14-natural-handoff-intelligence.test.mjs tests/v14-natural-decision-intelligence.test.mjs tests/v14-natural-formula-intelligence.test.mjs`
- `node tests/v14-natural-handoff-browser-pilot.mjs`: isolated real HTTP
  runtime and downloaded source, actual browser click and field copying in
  EN/SQ/FR on three screen sizes; valid and invalid fragments, source bounds,
  destination calculations, private saved source and withdrawal verification.
- Existing engine regression runner and HTTP/DOM suite.
