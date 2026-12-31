# XSUS Web V15.10 — final acceptance verification

## Scope and reproducibility

This phase verifies the deployed V15.1–V15.9 implementation. No production runtime, payment capability, data model, UI, or infrastructure changes are needed. The fixed acceptance matrix has 100 distinct structured briefs, ten service-business themes, SQ/EN/FR (34/33/33), and three distinct capability families (34 configurator/FAQ requests, 33 multi-result formula requests, 33 private collection/report requests). It varies explicit amounts, selection limits, headings, visual focus and numeric formula factors; it is not a claim of unrestricted generation or 100 completely unrelated application architectures.

Run from this directory:

```sh
node --test tests/v15-final-verification.test.mjs
node tests/v15-final-verification-browser-pilot.mjs
node scripts/run-regression.mjs
node --test tests/browser/*.test.mjs
```

The Chromium pilot requires playwright-core and @sparticuz/chromium or CHROMIUM_PATH. It starts isolated local persistent stores and loopback HTTP gateways with test identities and a fixture upstream core transport. Actual generated archives, server authorization, rendering, browser DOM actions, calculations, edits, repair, publication, and withdrawal are exercised. Each project has its own temporary directory, removed after testing. No actual user projects or public production URLs are created by the pilot. The live checks below are separate and do not imply 100 upstream production calls.

## Observed results — 2026-12-31 UTC

- 100/100 structured acceptance cases passed; 10/10 extra invalid requests required clarification without upstream invocation.
- Chromium: 100/100 projects, 699 rendered page/device checks, 201 journey transitions, 891 correct calculation outputs, 297 invalid-input outputs withheld, 576 component checks, 957 backend checks, 34 conversational base-price changes, 34 missing-runtime repairs, 233 withdrawn loopback page URLs returned 404.
- Private server reports: exact independent amounts, budget denial, owner-only report authorization, other-account denial, grouped totals, average, pending count and persistence. No private records exposed on published local pages.
- Browser security enabled (no disable-web-security argument). Unknown/tampered generated script blocked; repair does not overwrite unknown code.
- Main suite: 3,275 passed, one pre-existing skip. Engine integration suite: 87 passed. Full engine regression: 2,646 passed including original 101 acceptance tests; expanded 111-case focused suite passed after adding 10 adverse cases. Total distinct passed tests: 6,018; no failures.
- Engine live commit e9c6ec1ac1dc6d995566d7e624a32ea9aa6fbefa; main live commit 51f38b1883faf1f57ec64005618c63a59ea6d249. Render deploy dep-dcqrsg59el5s73a0568g; ready returned true.

## Live verification of existing private QA projects

All six projects opened in the signed-in production UI and remained private. No saved user data was edited.

| Project | Saved version | Device views | Lowest measured quality | Additional verification |
|---|---:|---:|---:|---|
| XSUS QA V15.6 Dizajni SQ | 3 | 6/6 | 100/100 | 24/24 behavior; EUR 57.75; fourth selection denied |
| XSUS QA V3 Wizard Workshop EN | 3 | 6/6 | 100/100 | 24/24 behavior; initial Next disabled; three-step summary |
| XSUS QA V15.5 Composant FR | 4 | 6/6 | 100/100 | 24/24 behavior; EUR 54.85; third selection denied |
| XSUS QA V15.4 Backend SQ | 1 | 6/6 | 100/100 | 16 passed, 1 not applicable; avg 66, pending 1 |
| XSUS QA V15.4 Backend EN | 1 | 6/6 | 100/100 | 16 passed, 1 not applicable; avg 74.25, pending 1 |
| XSUS QA V15.4 Backend FR | 1 | 6/6 | 100/100 | 16 passed, 1 not applicable; avg 99, pending 1 |

English backend publication preflight displayed a transient failure on opening; explicit recheck passed, followed by the browser quality check. No availability guarantee is inferred. Quality is the project's own measured rubric, not a third-party aesthetic rating or proof of arbitrary software generation.

V6–V14 regression remains green with V15. Existing hosting plan and quotas unchanged, no public production QA, online payments remain disabled. This commit contains only acceptance tests, pilot, and verification documentation; rollout of identical application runtime is unnecessary.
