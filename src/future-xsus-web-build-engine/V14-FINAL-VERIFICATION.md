# XSUS Web V14.10 — Functional Intelligence acceptance

The final gate exercises V14.1–V14.9 together without changing the existing
generation engine, browser contracts, payments configuration, or hosting plan.
All fixtures use synthetic data. The local acceptance gateway is bound to
127.0.0.1, with isolated temporary storage and controlled upstream Future/Hyper
responses. It is not a substitute for authenticated production testing.

## Reproduce

From the engine directory:
```sh
node --test tests/v14-final-verification.test.mjs
node scripts/run-regression.mjs
node --test tests/browser/*.test.mjs
# With the existing Chromium pilot dependencies installed:
node tests/v14-final-verification-browser-pilot.mjs
```

The test matrix consists of 30 distinct specification briefs in EN/SQ/FR
(10 per language), with six separate ambiguous/conflicting requests. It covers:
- 12 progressive/flat schedules, explicit tier boundaries and invalid inputs;
- nine chained formula sets with AND/OR conditions and three reviewed edits;
- three reciprocal, bounded cross-page transfers and invalid numeric handoffs;
- three private collection schemas with server-calculated values and obligations;
- three four-table workflows: lookup, approvals, capacity, prospective range
  and conditional admission, historical retention, failed atomic writes,
  cross-account access denial, stale receipts, reopening, backup and recovery.
- all locally published QA routes are withdrawn and checked for HTTP 404;
  no public production QA release is created.

The independent arithmetic oracle uses the requested values, not calculations
produced by the tested engine. The browser pilot performs actual input and
navigation through the generated HTML/JS and isolated HTTP gateway at
390, 768 and 1280 px.

## Recorded acceptance (2026-12-30)

- 37/37 focused checks: 30 generated cases, six safe clarifications and a
  matrix integrity check.
- Chromium: 30/30 projects, 324 rendered views (including re-navigation),
  1,542 result assertions, 18 successful numeric transfers, 99 invalid-input/
  transfer rejection assertions, 369 server/persistence assertions, 63 withdrawn
  page responses; no page exceptions.
- Full regression: 2,320 engine tests (248 files), 87 browser/HTTP integration
  tests; existing main branch: 3,255 passed and one existing skipped test.
- Authenticated private production QA through the XSUS Web UI, with the V14.9
  functional code (unchanged by this test-only phase): SQ equipment shop,
  EN kayak rental, FR insulation estimate. 21/21 measured private device
  views, 96/96 functional checks, 21/21 cross-page checks, 30/30 isolated
  backend checks for the SQ workflow, technical quality 100/100 on each.
  SQ: historical €75 order retained, €45 refused without reducing stock,
  €30 accepted; available stock 14 → 9 → 9 → 7. AI formula revision
  changed €87 → €107 without altering historical records or prospective rules.
  EN: verified tier boundaries at 0, 6, 7, 15, 16, 40 and refusal at 41.
  FR: actual transfer of 48 and 12; final result 84 after entering 3.
  All three projects are private; payment processing remains disabled.

The acceptance claims apply to this bounded, typed and validated functional
language, not unrestricted arbitrary program generation or every possible
natural-language request. The score is a measured technical/layout score,
not a human design rating or accessibility certification.
