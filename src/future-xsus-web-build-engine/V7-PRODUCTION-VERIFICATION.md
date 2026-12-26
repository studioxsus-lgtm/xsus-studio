# XSUS Web V7.18 — Production Verification

## Verdict: V7 visual-diversity target NOT MET

The functional and measurable presentation checks passed. The stronger promise
that 100 identical requests yield 100 visually independent designs did not.
The audit therefore does not certify the V7 release claim. Changing the
similarity threshold or counting unique color/font combinations as independent
designs is not a valid repair.

## Reproduce

From the engine branch with Node 24, install the optional test-only browser
packages (not production dependencies):

```sh
npm install --no-audit --no-fund --no-package-lock --save=false playwright-core@1.66.1 @sparticuz/chromium@158.0.1
node src/future-xsus-web-build-engine/tests/v7-production-verification-pilot.mjs 100 /tmp/xsus-v718-audit
```

The program records observed results after every project, saves actual homepage
screenshots at desktop/tablet/mobile, records all 4,950 source-profile
comparisons using the unchanged V7.14 threshold of 85, and exits nonzero when
the release-claim gate fails. A smaller run is a smoke, not certification.
The gate has seven independent deterministic tests and is not a global
publication restriction for existing customer websites.

## Measured run, 2026-12-26

Exact engine code: `2568c6aea8b87dfd3254b97bb41ef5c5e43e69be`.
This commit is live on Render (`dep-dco0rs0ae00c7382f4c0`).
Main: `f37751b0ab554b8168be1cda3ed604cb088a7bf0`.

100 repetitions of the same family-restaurant prompt and name (EN), plus one
SQ and one FR locale control. Actual persistent generation, saved-source
validation, public-request business rules, isolated publication preflight,
local HTTP releases and Chromium were executed; reviewed Future/Hyper
transport fixtures and synthetic account identities were used only in the
isolated run. This is not a test of 100 real production core calls.

| Observation | Result |
|---|---:|
| Identical requests generated | 100/100 |
| Locale controls | 2/2 |
| Identical functional source contracts | 100/100 |
| Distinct source visual profiles and reservation tuples | 100/100 each |
| Distinct selected rendered desktop-home geometry descriptors | 16/100 |
| Source-profile pairs at or above 85 similarity | 510 / 4,950 (10.3%) |
| Highest pair similarity | 99/100 |
| Websites with at least one close neighbor | 100/100 |
| Complete site rubric minimum at least 85 (all views) | 102/102 |
| Lowest technical visual score | 91/100 |
| Real private preview device/page checks | 918/918 |
| Browser function checks | 1,224/1,224 |
| Isolated backend checks passed | 1,326 |
| Local published-route HEAD verification | 306/306 |
| Actual public-local home renders + keyboard skip/focus | 306/306 |
| All local publications removed and HTTP 404 confirmed | 102/102 |
| Run errors | 0 |

All 100 desktop, tablet and mobile home screenshots had distinct exact hashes.
That is not proof of visual independence: similar layouts, repeated graphics,
the same pizza image, and repeating 3D illustration are evident in captures.
The geometry count describes only selected home boxes and CSS properties,
not the number of possible complete site designs. The 91/100 score is a
technical rubric (contrast, reading, layout and interaction), not an artistic
or originality score. The actual highest-similarity pairs are visually close.

Separately, two new private test restaurants were generated in authenticated
production XSUS Web with the same prompt and distinct QA project names, without
fixture transports: 18/18 browser views, 24/24 functional tests, 26 isolated
backend checks, and 89/100 minimum per site. Both remained unpublished.
Production verification does not imply 100 live projects were generated.
No real orders, online payments, customer-data edits or additional services.

## Next corrective work

The current compatible-axis search creates finite combinations and the
restaurant content/imagery reuses the same structures. Expand meaningful
whole-page composition families, make hero/image and menu layout decisions
cohere across pages, build a richer contextual asset and content selection,
and remove inappropriate decorative 3D unless requested. Compare actual
rendered layouts and screenshots in addition to saved-source profiles,
including mobile. Use the same frozen prompt and V6 contract; rerun the gate
with all 100. Do not reduce the 85 threshold or change the rubric merely to
make the report green.

No production generator behavior has been changed in this audit.
