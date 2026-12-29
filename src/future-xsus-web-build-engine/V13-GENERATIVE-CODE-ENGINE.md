# XSUS Web V13.3 — Generative Code Engine

This phase expands the existing verified V9 typed source compiler rather than
accepting untrusted JavaScript or adding another sector template. Custom
numeric specifications generate real HTML inputs, per-result elements,
responsive CSS and uniquely emitted executable JavaScript. The same validated
postfix programs execute under the existing CSP-pinned publication interpreter.
Stored artifacts remain compatible with project memory, version history,
engineering planning, source editing, static checking and repair.

## Tiered code synthesis
Example in English (the numeric rates are fictional test inputs):
```
Create a website for a pottery studio. Two pages: Home, Prices. No online payments.
Tiered estimate: Workshop estimate
Quantity: hours=Hours [integer 0..100]
Rates: 10=3; 30=2; rest=1
Pricing mode: progressive
Currency: EUR
Tool page: Prices
```
Progressive means the first 10 units cost 3 each, the next 20 cost 2 each,
and the rest cost 1 each. For quantity 31 the result is 30+40+1=71.
Flat mode means all units receive the rate of the applicable tier (31×1=31).
Each generated result identifies the actual supplied threshold and rate.
Use 2–3 progressive tiers, or 2–5 flat tiers, with strictly increasing
thresholds strictly below the maximum. Quantity may be integer or decimal
with nonnegative bounded domain (maximum 1,000,000). Rates are nonnegative,
at most 1,000,000, with 1–6 decimal places if fractional. Currency is an
explicit EUR, USD or GBP label, not a currency-conversion service.

SQ: `Përllogaritje me nivele`, `Sasia`, `Tarifat`, `mbetja`,
`Mënyra e tarifimit: progresive` (or `unike`), `Monedha`, `Faqja e mjetit`.
FR: `Estimation par tranches`, `Quantité`, `Tarifs`, `reste`,
`Mode tarifaire: progressif` (or `unique`), `Devise`, `Page de l’outil`.
The engine rejects malformed or contradictory declarations, not guess rates.
No prices, charging, billing, checkout or online payment functionality is
created by these estimates. All calculations are local and for information.

## Named compile-time constants
Existing interactive tools now accept an optional `Constants:` (SQ
`Konstantet:`, FR `Constantes:`) declaration between Fields and Results.
For example:
```
Interactive tool: Materials estimate
Fields: quantity=Quantity [integer 1..100]; hours=Hours [integer 0..100]
Constants: material=4.5; hourly=12; threshold=10; discount=0.1
Results: materials=Materials: quantity * material; work=Work: hours * hourly; base=Base: materials + work; total=Total: if(quantity >= threshold, base * (1 - discount), base)
Tool page: Home
```
Up to eight unique explicit identifiers and finite decimal values are
validated and substituted during compilation, including supported conditional
thresholds. Unused, duplicate, reserved, colliding or nonnumeric constants
are rejected. This translates to the existing calculation graph without
executing free-form input. The source artifact actually changes when a
declared rate or constant changes. There is no new runtime, infrastructure
or authorization capability. This is bounded domain-specific generative
engineering, not unrestricted code generation or a trained language model.

## Verification
Permanent tests: `node --test tests/v13-generative-code.test.mjs`.
Real Chromium pilot: `node tests/v13-generative-code-browser-pilot.mjs`.
The pilot compares independently compiled downloadable JS with published
loopback runtime at 390, 768 and 1280 px for SQ/EN/FR, both pricing modes,
exact boundary cases and invalid values, and the named-constant tool.
Controlled upstream core fixtures are used only locally; engine HTTP,
compilation, publication, storage, rendering and browser interactions
are real. Test publications are withdrawn afterward.
