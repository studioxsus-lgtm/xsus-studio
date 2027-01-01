# XSUS Web V20.10 — Final technical release verification

**Date:** 2027-01-01. The release candidate is for a limited, supervised pilot, not a guarantee of universal generative AI, unlimited concurrent users or readiness for unrestricted commercial operation. Online payments remain disabled. No project deletions, plan changes, new paid resources or irreversible customer-data mutations are part of this verification.

## Versions verified

- Studio: `62321d24a31cc60033e32f343aa2968b4b63d3be` (`main`), [public Studio cache 175](https://xsusstudio.com/web.html?v=175).
- Engine: `73935f0059ab2df76593651b7f3c191db3692fa0` (`future-xsus-web-build-engine`), [Render deployment](https://dashboard.render.com/web/srv-dc3dqdsipgvc738dfs5g) `dep-dcrvhuu8bjmc739hhrig`, live since 19:10 UTC.
- GitHub Actions for the exact release: engine run `53184378472` succeeded on the Node matrix; main runs `53189129300` and `53189129699` succeeded. 3,488 engine tests, 90 DOM/HTTP checks and 3,337 main regression tests passed (6,915 total; one existing main skip). These are baseline CI counts, not new independent customer trials.
- Re-run of all XSUS Web main unit tests: 429/429, 91 files. Focused security, public delivery and recovery suite: 26/26.

## Isolated full-flow regression

Use the actual Studio modules, real engine and real persistent gateway; local Chromium with synthetic account identity and deterministic core fixtures. No simulated functionality is substituted for the actual tested components; external production dependencies, human customer acceptance and real-world load are not exercised in these loops.

- V20.2 complex site: 3 sites (SQ/EN/FR); 27 device views, 18 navigations, 81 calculation assertions, 27 invalid-output assertions, 45 component interactions and 183 backend assertions. All 9 loopback public pages withdrawn.
- V20.9 journey: 3 full flows, 6 retained drafts, 6 reviewed proposals, 6 saved versions, 18 numeric assertions, 21 exported files compared, 9 recovered pages, 3 saved synthetic contact requests, 9 published and 9 withdrawn loopback pages, 6 account-isolation checks.
- V20.10 final variant: same full journey with changed business domains (event lighting rental, electronics repair, tailoring workshop), different prices (13/27) and edited titles. The expected calculation is 3 × 27 + 7 = 88 (base 81), verified across original preview, accepted edit and anonymous published page. Three full flows passed, including the same backup, rejection, approval, export, contact and isolation gates; all 9 published loopback pages verified and withdrawn. It reuses the established pilot, rather than duplicate its implementation.

- V19 final creative matrix rerun: 30 projects (10 per language), 240 browser views, 840 numerical assertions, 210 invalid inputs, 840 behavior assertions, 35 backend checks and 70 persisted version checks. Technical design scores 100/100 on all measured views. One of 30 structure comparisons remained identical; this is measured diversity, not a promise of universal uniqueness.
- Deep reachability: 27 views, 12 actual deep controls, all 12 intentionally obstructed controls detected, 39 backend and 36 functional assertions; score range 94–100.
- Scoped AI visual batch: 3 sites, 27 baseline and 27 proposal views, 18 changed, 9 untouched and 18 reduced-motion controls; three private records preserved and 39 backend assertions.

```sh
# In main checkout; installed playwright-core and @sparticuz/chromium, or CHROMIUM_PATH
XSUS_ENGINE_CHECKOUT=/path/to/engine node tests/unit/xsus-web-v209-customer-journey-pilot.mjs
XSUS_V20_FINAL=1 XSUS_ENGINE_CHECKOUT=/path/to/engine node tests/unit/xsus-web-v209-customer-journey-pilot.mjs
# In engine/src/future-xsus-web-build-engine
node tests/v20-complex-website-browser-pilot.mjs
node tests/v19-final-verification-browser-pilot.mjs
node tests/v20-deep-reachability-browser-pilot.mjs
XSUS_MAIN_CHECKOUT=/path/to/main node tests/v20-visual-batch-browser-pilot.mjs
node --test --test-concurrency=2 tests/v20-domain-write-isolation.test.mjs tests/project-backups.test.mjs tests/v20-public-delivery-cache.test.mjs
```

## Production checks

Authenticated Studio quality checks on four existing private QA projects:

| Project | Saved version | Browser views | Behavior checks | Lowest technical design score | Deep control reachability |
|---|---:|---:|---:|---:|---:|
| V20.9 Studio SQ | 2 | 9/9 | 24/24 | 100 | 23/23 |
| V19.6 Restorant SQ | 5 | 9/9 | 12/12 | 93 | 9/9 |
| V19.6 Musée FR | 3 | 9/9 | not reported | 100 | 21/21 |
| V19.6 Culture EN | 2 | 6/6 | not reported | 100 | 12/12 |

33/33 browser views, 36/36 reported behavior checks, 65/65 deep-reachability controls, zero blocked. Automated technical design score is not a subjective design-review or accessibility certification. The private Studio SQ V2 manual backup rehearsed exactly 3/3 pages, 2 versions and 7 files. No persistent recovery copy or public website was created. All four QA projects stayed private during those checks. Account listing retained 381 completed projects and archive storage was 26.13/60.00 MB (33.87 MB free); Trash and old versions were untouched.

HTTP probes: `/ready` 200, anonymous `/projects` 401, approved-origin preflight 204, unapproved-origin request 403; valid wildcard HTTPS with unknown test hostname returning 404 (unassigned host). No error-level Render logs from 19:11–20:12 UTC. Latest sampled memory 110,014,460/536,870,900 bytes (~20.5%); 0.00055/0.5 CPU (~0.11%). This is current low-traffic resource usage, not a stress or load capacity result. Render stays on one Starter instance with persistent disk; no zero-downtime guarantee.

## Owner-approved live public smoke test (2027-01-01)

The owner explicitly approved temporary publication of the synthetic XSUS QA V20.9 Studio SQ project, saved revision 2. At 20:24 UTC, Studio smart-publish passed and reported 3/3 externally verified pages. In the actual public browser, Home, Services and Contact loaded over HTTPS; the saved edited title was visible, navigation worked, `robots` was `noindex,follow` on all three pages, and the interactive estimate returned base 60 and total 65 for 3 days × Premium 20 + 5. The public contact form rendered; no real contact was submitted. No catalog, payments or indexing enabled. The approved QA project was immediately unpublished; the authenticated Studio showed revision 2 saved, *I papublikuar*, and 381 saved projects. Independent HTTPS requests to all three former public routes returned 404; engine `/ready` remained 200. No DNS, deployment, plan or real customer project changes were made.

## Release decision and rollback

The technical release is appropriate for a small supervised pilot now that the owner-approved temporary external-publication smoke test passed and the sample site was withdrawn. Real paying customer usage, live end-to-end integrations for unsupported features, arbitrary-code generation, third-party payment processing, independent accessibility certification and high-concurrency production load remain unverified. Keep online payments disabled. Use private previews for all customer drafts; published test projects require separate explicit authorization, no indexing, no real data, then withdraw and verify 404. Monitor real failures, latency, disk quotas, account isolation and customer feedback before expanding. Do not claim a commercial launch or guarantee from test counts.

Rollback must preserve the exact persisted project records, version history and backup archives. The archive compression contract introduced in V20.4 is already used by existing stored projects: never rollback the engine to an older binary than V20.4. For this release the engine has not changed since V20.8. If intervention is needed, first determine the failing component, inspect current database/disk compatibility, preserve backups, then use an approved compatible rollback. A UI rollback alone does not roll back server data. Do not increase Render spending or delete projects automatically.
