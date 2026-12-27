# XSUS Web V9.12 — final verification

The V9.11 runtime and Studio have been tested with the frozen 30-case matrix in `tests/fixtures/v9-production-verification-fixtures.mjs`: ten sectors, five feature families, three languages (EN/SQ/FR), two to four requested pages, real generated programs/components and relational collections. The matrix combines supported grammar with new sector/feature configurations; it is not evidence that arbitrary unstructured requests can be solved.

## Executed isolated benchmark

The actual Node engine, persistent version store, authenticated HTTP gateway, and Studio quality modules in real Chromium were used. The independent Core transport was a controlled fixture in this isolated suite; real Core transport was covered by the separate live sample below. Each case generated its site, checked expected pages and functional contracts, ran original and candidate backend verification, applied the requested conversational edit, denied premature saving, verified three viewport sizes and supported interactions, saved through the candidate receipt, published through the **isolated** HTTP gateway, checked all actual release routes, withdrew the release and restored the original source. Six linked-program cases additionally damaged a transfer anchor, recovered the exact previous candidate, and retested the repair before saving.

- 30/30 complete; 84/84 release routes (GET and HEAD); 84/84 inaccessible after withdrawal.
- 698 passed candidate backend checks; no failed/inconclusive candidates.
- 252/252 candidate device views; 1,620/1,620 interactive cases and 144/144 cross-page transfer cases.
- Six exact self-repairs; 45/45 additional device views, 288/288 interactive cases and 144/144 transfer cases.
- 30/30 versions preserved, evidence sealed and rollback verified; no real user records or payments.
- All eight isolated evidence criteria passed.

## Actual production sample

Five separate private projects were generated via authenticated XSUS Web at `https://xsusstudio.com/web.html?v=128` using the real deployed engine and existing Core integration. A verified conversational edit was accepted for each project only after server and browser evidence passed. Every project remained private (anonymous homepage returned 404).

| Sector | Language | Backend controls | Device views | Functional checks |
|---|---|---:|---:|---:|
| Equipment rental | SQ | 26 | 6 | 72 |
| Logistics | EN | 30 | 12 | 24 |
| Hotel | FR | 34 | 6 | 24 |
| Museum | EN | 13 | 6 | 105 |
| Photography | SQ | 13 | 9 | 69 |
| Total | | 116 | 39 | 294 |

A separate deliberately incompatible transfer proposal was blocked on phone, tablet and desktop in the live equipment-rental project. Acceptance remained disabled; the proposal was rejected and saved version 2 stayed private and unchanged.

This is a scoped acceptance benchmark, not a universal model certification, performance SLA or claim of 30 public production publications. Payments are disabled. The audit changes only test/evidence tooling; the previously deployed runtime and Studio remain functionally unchanged.

Reproduce: install local QA dependencies (existing DOM suite plus `playwright-core` and `@sparticuz/chromium`), then run `node tests/v9-production-verification-pilot.mjs /path/to/main /tmp/xsus-v912-report.json`. The complete observed report, including both independent gates, is in `verification/v9.12-report.json`.
