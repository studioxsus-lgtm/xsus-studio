# XSUS Web V18.10 — Advanced generative intelligence acceptance gate

This phase is a test-only verification of the deployed V18.9 runtime. It does
not change production runtime, the web interface, resource limits, or billing.
No arbitrary JavaScript generation is implied.

The acceptance matrix comprises 30 distinct synthetic briefs across ten
business sectors, in English, Albanian and French, with two cases per language
and capability family:

- Author narratives with exact visitor/owner permissions, explicit exclusions,
  and named branching or sequential journeys.
- Six-result bounded numeric programs: piecewise rates, bands, rescaling,
  composed formulas, boundaries and invalid input.
- Private collections, server-computed amounts, validation, read-only
  projected APIs and dashboards. Unauthorized access is refused.
- Five rich pasted data blocks together (sortable table, exclusive FAQ,
  single choice, guided selector and local quotation calculator).
- Atomic conversational edits covering program, table, FAQ, filter and quote
  configuration; controlled source damage, repair and preservation of records
  and all prior versions.

The 41 focused tests include the matrix coverage assertion and ten negative
briefs. The independent Chromium pilot opens the actual generated pages through
an authenticated local runtime/gateway, exercises visitor behaviors and backend
mutations, checks layout at 390/768/1280 px, and withdraws every temporary
loopback-only release. It uses synthetic records and fixture upstream transport
contracts (not live AI provider calls). The public production engine requires
separate authenticated private-preview evidence. No online payments are enabled,
and no customer projects are deleted.

Run:
- node --test tests/v18-final-verification.test.mjs
- node tests/v18-final-verification-browser-pilot.mjs
- node scripts/run-regression.mjs
- node --test --test-concurrency=2 tests/browser/*.test.mjs

The browser pilot requires playwright-core and @sparticuz/chromium in the test
environment. The engine regression remains part of CI. The browser pilot never
publishes to an external host.
