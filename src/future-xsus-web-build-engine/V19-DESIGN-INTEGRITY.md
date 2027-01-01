# XSUS Web V19.9 — measured design integrity and composition similarity

The existing technical quality score and owner-private similarity report are
separate. Neither represents artistic merit, originality across the internet,
or an accessibility certification.

* The source profile is now version 2. It contains bounded anonymous geometry
  for verified V19 adaptive signatures and scoped media placement/composition.
  Exact renderer CSS and an applicable page marker are required. No image
  bytes, captions, names, page paths, color changes or motion are new geometry.
  V1 profiles remain readable; a bounded four-peer owner-only reindex per
  version view updates older profiles without changing source. The similarity
  threshold stays 85. The advanced composition contribution is 25% of the
  page layout comparison only when both sides support the new profile and an
  advanced element exists; legacy comparisons retain the old metric.
* The private actual-render probe measures scoped illustration visibility,
  visible disclosure, detail containment and overlap at each device width.
  Owner photographs are untouched. A confirmed problem caps the technical
  score at 69; limited coverage cannot meet the target. The Studio verifies
  expected scoped figure counts and does not mark a failed measurement passed.
  Before/after repair checks reject loss of media measurement coverage.
* Existing source, project data, publication approvals and payment restrictions
  remain unchanged. No new dependencies, storage services or public QA.
* Isolated real Chromium verification: 7 EN/SQ/FR projects, 54 valid device
  views, 39 scoped illustrations measured, 48 intentionally damaged preview
  controls caught, 36 functional and 39 backend checks, quality 94–100.
  Damage is injected only in disposable private preview HTML, never saved.
  Run `node tests/v19-design-integrity-browser-pilot.mjs` with playwright-core
  and @sparticuz/chromium available. Focused regression:
  `node --test tests/v19-design-integrity.test.mjs`.
