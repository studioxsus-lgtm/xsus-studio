# XSUS Web V12.8 — Production Verification

## Acceptance gate

Keep the V6–V11 functional contracts, independently deployed cores,
authorization checks and offline-only payments unchanged. Verify the exact
engine and Studio revisions before reporting production status. Do not publish
a real customer project for testing. A private preview is not a public release.

Run the seven V12 browser pilots against disposable local storage and
loopback HTTP. Upstream semantic/planning responses in these local pilots
are reviewed fixtures; they are not production core requests.

```sh
node src/future-xsus-web-build-engine/scripts/run-regression.mjs
node --test src/future-xsus-web-build-engine/tests/browser/*.test.mjs
npm test # main branch
# With the existing pinned Chromium test dependencies installed:
cd src/future-xsus-web-build-engine
for phase in concept premium premium-media dynamic-content interactive-experience premium-editor pointer-quality; do
  node "tests/v12-$phase-browser-pilot.mjs" /tmp/xsus-v128-preview || exit 1
done
```

The V12.7 baseline (engine 079bc99, Studio 001c996) was independently
rechecked on 29 December 2026: 1,983 engine and 3,243 Studio tests passed
(one preexisting Studio skip); all seven local browser pilots passed (477
view measurements and 728 backend checks). The actual authenticated Studio
also tested eight existing private V12 projects, 72/72 device views, all
93–100 on the technical score. No public release was created.

The new-project request initially returned the real storage quota error (HTTP
507), not a simulated result. Trash preserves physical artifacts by design;
three approved disposable QA projects were backed up, downloaded and verified,
then moved to recoverable trash, but this did not free archive quota.

The approved quota adjustment changes only the default owner archive limit
from 30,000,000 to 40,000,000 decimal bytes. The per-artifact maximum
20,000,000 bytes, global 100,000,000 bytes, physical metadata scan,
temporary-file accounting, owner checks, disk admission and paid Render plan
are unchanged. The regression uses disposable sparse byte-count markers
and real archives to verify both limits independently. No production data
is used in that regression.

## Live closure requirements

Verify current GitHub CI, exact Render live commit and /ready HTTP 200.
Generate new private briefs through the authenticated Studio in SQ/EN/FR,
review actual source, private three-device preview and supported interactions.
Check saved revision, anonymous-route rejection, and technical scores. Any
remaining refusal, unavailable information or unmeasured interaction must
be reported, not represented as a successful public production deployment.
