# XSUS Web V13.8 — Visual Intelligence

The real private Chromium/browser quality probe now measures text line rectangles against the vertical clipping box of the generated V13.4 adaptive editorial card. A paragraph's own overflow can be zero while its parent hides text. This was previously invisible to the clipping audit. The existing clipped-text quality gate and measured repair workflow use these additional observations without changing the report schema.

The repair is page-scoped, additive, and restricted to generated static cards with exactly two direct children (plain heading and paragraph); their height is determined by content instead of the restrictive height. Grid spans, page structure, media, links, data, and executable files are preserved. Scroll containers, custom visual-edited cards, hidden content and transformed cards are not treated as this repairable defect. It does not claim general visual understanding or aesthetic judgment.

The existing paired saved-source/candidate verification compares every page on phone, tablet and desktop, checks functional behavior, refuses regressed coverage or scores, and requires a verified proposal before save. A previous clipping repair already applied to the page may require manual review; the engine does not rewrite a previously saved stylesheet automatically.

Tests:
- `node --test tests/v13-visual-intelligence.test.mjs`
- `node tests/v13-visual-intelligence-browser-pilot.mjs` (requires playwright-core and @sparticuz/chromium, no external traffic)
- Existing regression and browser HTTP suites.

No new service, external model, payments or publishing of customer projects.
