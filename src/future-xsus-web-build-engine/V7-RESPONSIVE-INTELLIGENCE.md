# XSUS Web V7.10 — Responsive Intelligence

The functional V6 contract, saved page files, data, scripts, language and V7 visual
identity remain unchanged. The engine appends a modular, deterministic stylesheet
after the V7 component compiler, before V7.9 geometry. It reports page-level
navigation size, actual native component kinds and table column counts. CSS
responds to the actual DOM, even when a supported component is later edited.

- Touch and narrow/medium viewport controls use 44px minimum hit areas
  (up to 900 CSS pixels or a coarse pointer). Form fields use at least 16px text.
  Radios and checkboxes retain their native controls and associated labels.
- Selectors, wizards, galleries and filter/catalog grids use intrinsic available
  width rather than a fixed count of columns on intermediate and narrow screens.
  Existing user-scoped layout overrides are excluded.
- Narrow phones retain readable table text. Dense tables with four or five
  columns scroll locally when necessary; native table semantics and all values
  remain present. A localized visual hint in EN/SQ/FR identifies sideways scroll.
  The document itself is never hidden or clipped to conceal overflow.
- Short landscape viewports avoid a forced tall hero, and narrow 3D scenes
  use a smaller scale. Existing orientation-independent behavior is retained.
- Source budget is bounded; invalid or oversized candidate CSS retains the old
  project. No external styles, dependencies, new JS, backend or public data.

The baseline pilot (9 projects, 22 pages, raw and private publication renderings,
ten sizes 320–1440 including 844×390) found no document overflow but found
90 narrow/medium views with controls under 40px. The V7.10 pilot covers an
additional dense comparison table and repeats real Chromium navigation, wizard,
FAQ, choice, table scrolling, 3D bounds and private backend verification.
The final pilot passed 488 real Chromium views (including eight touch-device
contexts), 903 interaction checks and 117 isolated backend checks. No document
overflow, undersized measured narrow/medium controls or clipped 3D bounds
were observed. The dense table was also scrolled with a real touch gesture.
Run the committed browser pilot with the Playwright/Chromium module paths:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROMIUM_MODULE=/path/to/@sparticuz/chromium/build/index.js node tests/v7-responsive-pilot.mjs /tmp/xsus-responsive-pilot
```

This is bounded responsive layout intelligence, not a claim that every possible
user-authored stylesheet or physical device has been verified.

The private publication behavior receipt checks actual local scroll reachability:
both ends must physically move into the table section, every cell must stay
readable, and document overflow or hidden/clipped scroll containers still fail.
The same native table receipt passed at 390, 768 and 1280 CSS pixels in a
sandboxed, visually scaled Chromium iframe, with the original scroll restored.
