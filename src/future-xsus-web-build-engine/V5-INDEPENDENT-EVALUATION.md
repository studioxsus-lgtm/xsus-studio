# XSUS Web V5 — Phase 6 production qualification

## Fixed evaluation

The three previously untested business cases and independently calculated
expected numbers were authored before executing the baseline, fixture SHA-256
`b97582fa91fb5e1c4fcbf052a8a24dcf86f869e5f3e37127fac947d8d0faf3f7`.
They are synthetic acceptance cases, not an external or statistically
representative benchmark. No real customer information, transactions or
payment processing were used.

| Language / use case | Before edit | After approved edit |
|---|---:|---:|
| SQ photography price estimate, six hours / four people | €244.36 | €236.20 |
| EN equipment rental, four days at 35, delivery distance 12 | 156 | 159 |
| FR repair workshop, ten days at €32, stacked discounts | €268.80 | €255.36 |

The baseline vectors cover 15 distinct inputs, including below/at/above
thresholds and simultaneously active discount and surcharge. The English
case uses actual two-page transfer and delivery calculations (126 -> 156,
then 126 -> 159). The French case protects private relational client and
intervention records across the AI edit, rejects unapproved or missing
references and restricts dependent-record deletion. The evaluator checks
exact unrelated source bytes, invalid generation and edit requests, version
approval and quality receipt, real isolated HTTP release and unpublish, and
persistence after reopening the server. It validates expected outputs in
the actual generated DOM and interpreter; it does not use outputs from
the compiler to define the expected numbers.

The initial local SQ HTTP proposal exceeded the generic gateway's 64 KiB
default. The actual production gateway already uses a 1 MiB request limit;
the evaluation now uses that exact configuration, without weakening any
production cap. All three lifecycle cases pass under production-sized limits.
This is a test-harness correction, not a production software defect or new
feature. There was no application logic change.

## Real production evidence, 2026-12-26

Tested using the authenticated Studio at `https://xsusstudio.com/web.html?v=92`
and live Render engine commit `7e50b68d324d5ff6490fc58bd664f87e3a0557ef`,
deploy `dep-dcnnlimk1f9s739gvvpg`. The real core-backed generator produced all
three pages per project; all 15 independent initial arithmetic vectors agreed
with the expected values. Three independently approved edit proposals passed:
SQ 24/24 functional checks, EN 48/48, FR 24/24; 9/9 device views per project
(96/96 functional checks, 27/27 device views in total). The edited results
236.20, 159 and 255.36 were reproduced after re-opening saved version 2.
In the French project an unapproved client could not be selected, approval
made it available, linked intervention creation succeeded, and the linked
client's delete control remained disabled after the edit and page refresh.
A subsequent unsupported 120% decrease request asked for clarification and
left version 2 unchanged.

Private projects: `XSUS QA V5 F6 Fotografi`, `XSUS QA V5 F6 Equipment`,
`XSUS QA V5 F6 Atelier`. None was published publicly on production. Actual
public HTTP and private-data exclusion were tested on the isolated local
gateway, not a public visitor release on Render.

## Boundaries

V5 supports bounded known numeric programs, business rules and explicitly
declared supported data collections, cross-page estimate handoffs, and reviewed
source edits. It is not unrestricted neural code generation, a universal CRM,
a payment processor or a trusted price/stock synchronization service. The
private browser test uses simulated viewport sizes, not a physical phone.
Arbitrary functions, integrations, missing prices and unsupported conditions
require explicit specification or additional implementations. Online payments
remain off. Local test transport uses a stub and does not by itself prove remote
core behavior; separate production tests above exercise the real Studio.

Run:
```sh
node --test src/future-xsus-web-build-engine/tests/v5-independent-evaluation.test.mjs
node --test src/future-xsus-web-build-engine/tests/browser/v5-independent-evaluation.browser.test.mjs
```
Both suites are included in existing GitHub Node 22/24 CI; the static suite
also runs during the existing Render build.
