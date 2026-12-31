# XSUS Web V17.10 — final production acceptance

## Scope

V17.10 verifies the V17.1–V17.9 runtime rather than changing the application.
The matrix contains 100 new structured briefs, ten business sectors, SQ/EN/FR
(33/34/33), and five capability families. Business context, outcome journeys,
numeric constants, conditional workflow thresholds, API/dashboard calculation
factors, configurator base prices and calculator additions vary. This is
bounded application engineering, not evidence of arbitrary code generation or
100 unrelated software architectures.

Live engine: `27121e433565f2233d68ded3a22d2775e31c515b`.
Live workspace: `762444c5f4b7d1193052c9315694ffa782dae65f`.
Render deployment `dep-dcraovflot8c738nrmi0` became live 2026-12-31 19:31:40 UTC.
The runtime source has not changed in this acceptance-only phase; there is no
reason to restart the persistent-disk service merely to deploy tests and docs.

## Reproduce

From the engine directory:

```sh
node --test tests/v17-final-verification.test.mjs
node tests/v17-final-verification-browser-pilot.mjs
node scripts/run-regression.mjs
node --test tests/browser/*.test.mjs
```

The Chromium pilot requires playwright-core and @sparticuz/chromium. It creates
isolated temporary persistent stores and executes actual HTTP requests, public
loopback rendering, browser interactions and version operations using synthetic
identities and fixture upstream core responses. Test publication is loopback-only.
No production QA site is published; no actual user records are created or deleted
by the pilot. For parallel execution use nonoverlapping ranges via
`XSUS_QA_START` (inclusive) and `XSUS_QA_END` (exclusive).

## Observed matrix results — 2026-12-31 UTC

All 100 distinct valid briefs passed and 10 invalid/contradictory briefs were
blocked. Nine were rejected before upstream invocation; the unknown component
target was rejected later, once the declared pages were resolved. The 111-case
acceptance file includes the matrix coverage assertion.

| Capability family | Complete |
|---|---:|
| Outcome-driven journeys and visitor functions | 21/21 |
| Bounded generative calculations | 21/21 |
| Conditional backend workflows and linked records | 21/21 |
| Owner-only generated APIs/dashboards | 19/19 |
| Multi-component safe repair | 18/18 |
| **Total** | **100/100** |

Five nonoverlapping Chromium shards passed (ranges 0–15, 15–40, 40–65,
65–85, 85–100), with 100 distinct case IDs. Results:

- 969 rendered page/device checks; three devices (390, 768, 1280 px).
- 189 real navigations; 864 calculation outputs; 378 invalid-input outputs withheld.
- 1,876 backend/authorization/persistence and visitor-function boundary checks.
- 126 repair checks including publication denial, exact source restoration,
  mandatory verification receipt, preserved versions and private records.
- 162 wizard transitions; 54 configurator selections/reset checks.
- 18 private collection records preserved across repair and reopen.
- All 323 local publication page URLs returned 404 after withdrawal.
- No browser page errors in completed runs. Zero failed matrix cases.

## Real production recheck, separate from the isolated matrix

All three existing synthetic V17.9 QA projects were opened in the signed-in
production workspace and their saved version rechecked; no user database was
altered and none was published. The previously interrupted FR save is confirmed
as Version 4, with its stored record and correct EUR 47.75 calculation (30.00 +
5.50 + 12.25) and a disabled third option.

| Project | Saved version | Device views | Functional checks | Lowest/average internal visual score |
|---|---:|---:|---:|---:|
| XSUS QA V17.9 Repair SQ | 4 | 9/9 | 72/72 | 98/99 |
| XSUS QA V17.9 Repair EN | 4 | 9/9 | 72/72 | 98/99 |
| XSUS QA V17.9 Repair FR | 4 | 9/9 | 72/72 | 98/99 |
| **Total** | | **27/27** | **216/216** | **98 minimum** |

All three reported ready for review/publication while remaining private
(not published). All three retained their synthetic record and previous versions.
Internal visual quality is a measurable rubric, not a third-party aesthetic rating.

Render confirmed LIVE, Starter plan unchanged, auto-deploy disabled,
`/ready` returned HTTP 200 with `{"ready":true}`, no error-level entries in
the checked post-deploy log interval. No changes were made to hosting, quota, other
XSUS modules, the independent cores, or the user's payment settings.
Online payments remain disabled.

## Supplemental real-browser regression pilots

The acceptance matrix supplements, rather than replaces, the earlier focused
pilots. The following were rerun against the same engine and workspace sources:

- V17.6 dashboard: 3 projects; 12 owner views; 9 valid writes and 6 approvals;
  15 dashboard calls; 36 widget checks; 18 public loopback views; 6 withdrawals.
- V17.7 adaptive workbench: 3 projects; 24 public loopback and 24 offline views;
  48 geometries, 120 functional controls, 48 invalid-input controls, 48 privacy
  checks; 6 withdrawals.
- V17.8 conversational editing: 3 projects; 54 public loopback views and 27
  candidate views, 135 calculations, 27 bounds, 27 content checks, 27
  configurator selections, 3 private records and 3 independently client-verified
  edit transactions; 18 withdrawals.
