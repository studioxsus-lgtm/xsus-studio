# XSUS Web V12.5 — Interactive Experiences

V12.5 composes real navigation from the reviewed page content rather than
inventing buttons, sections or business functionality. It works in EN/SQ/FR.

Use an explicit preference before structured data/component blocks:

- `Interactive experience: guided` / `Përvoja interaktive: e udhëzuar` /
  `Expérience interactive : guidée` — an accessible, native expandable
  page contents menu wherever at least two distinct simple section headings
  exist, plus real heading links and return-to-contents navigation.
- `Interactive experience: immersive` (same value in all three languages) —
  guided navigation plus an accessible full-size viewer for existing embedded
  AI illustrations. The original image and its disclosure remain unchanged.
  The viewer works on the trusted published renderer and in real private
  publication preview; the static source contains the opt-in marker and
  native navigation, not a standalone copy of the server viewer runtime.
- `Interactive experience: none` — no new V12.5 interactions.

Standalone natural requests such as “Add interactive page navigation and image zoom.” (or equivalent supported SQ/FR phrasing) select the same immersive mode.

No arbitrary JavaScript is accepted. The fixed, hash-pinned gallery runtime
opens the actual embedded image on click or keyboard activation, uses the
browser's modal focus management, supports Escape and explicit close, and
restores focus to the originating control. The modal image is attached only while it is displayed, leaving no empty image in the idle document. Only an eligible existing image
receives a viewer control. Native navigation reuses existing IDs and creates
only collision-free IDs when needed. Pages with insufficient readable content
are skipped; if no requested interaction can be safely delivered, generation
returns a localized clarification. No generic controls are added to existing
projects. Avoid directives within structured field declarations.

Reduced-motion preferences and the owner's motion-off choice take priority.
No autoplay, remote assets, new backend capabilities, payment, paid service,
or modification to customer versions/records. Publication policy and existing
operations remain unchanged. The production renderer accepts only its exact
fixed script hash.

## Verification

```sh
node --test src/future-xsus-web-build-engine/tests/v12-interactive-experience.test.mjs
node src/future-xsus-web-build-engine/scripts/run-regression.mjs
npm install --no-audit --no-fund --no-package-lock --save=false playwright-core@1.66.1 @sparticuz/chromium@158.0.1
node src/future-xsus-web-build-engine/tests/v12-interactive-experience-browser-pilot.mjs
```

The loopback-only browser pilot uses three language variants with existing
reservations and public-request collections, plus a French flexible-layout bakery. The interactive image button explicitly accepts pointer input even inside otherwise decorative hero artwork. It checks real menu expansion,
heading navigation, image modal activation/closure (keyboard + pointer),
focus restoration, reduced motion and responsive geometry on 390, 768 and
1280 pixels. It confirms the saved source is unchanged after release removal.
No live customer data or internet publication is used by this pilot.
