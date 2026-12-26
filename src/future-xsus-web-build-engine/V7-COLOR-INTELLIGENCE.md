# XSUS Web V7 — Phase 4: Color Intelligence

The production generator now synthesizes four coordinated color tokens
(background, surface, foreground, accent) for each new project instead of
selecting only a fixed sector preset. It uses 33 grounded business/color
families, bounded hue and saturation ranges, light/dark tonal modes, and
a stable generation seed independent of prompt language. The actual
saved HTML/CSS receives the palette. Existing projects and their versions
are not rewritten.

Automatic palettes require readable text and accent on both background and
surface; the search also checks both against 15% accent-tinted backgrounds.
It adjusts accent lightness within the selected hue rather than silently
accepting a low-contrast candidate. Explicit owner choices have priority:
SQ/EN/FR named color and theme requests, exact three-color declarations,
and exact single brand accents or labeled hex roles are recognized.
Exact colors are retained; incompatible/ambiguous explicit requests return
localized clarification instead of guessed colors. Unclassified requests
without supported visual evidence retain their reviewed palette.

Generated color tokens are validated by the compiler and shared across
structured and ordinary pages. Structured pages inherit the single root
palette, which allows the existing contextual palette editor to change it
without a competing body-level override. The V7.2 design variants and V7.3
layout groups retain their functionality; no color choice grants capabilities,
changes stock or payments, creates routes, or touches customer data.

## Reproducible evidence

- `node --test tests/color-intelligence.test.mjs`: 33 families × 100 seeds
  (3,300 checked palettes), deterministic translation handling, exact and
  named requests, reject low contrast, invalid/negated/conflicting requests,
  persisted production generation, edited palette and backend checks.
- `node tests/v7-color-benchmark.mjs`: 100 repetitions of one identical
  restaurant brief through the isolated persistent runtime. A representative
  run produced 100 distinct palettes, 99 distinct accents, minimum
  background/surface contrast 5.50:1, and all 100 functional contracts intact.
  This is palette diversity, not a claim of 100 professionally unique
  complete designs; V7.14 and V7.18 remain separate.
- `node tests/v7-color-pilot.mjs /tmp/pilot /path/to/V7.3-engine`:
  17 private synthetic sites in EN/SQ/FR, 17 palettes and 221 isolated backend
  checks passed. Direct compiler comparison preserved exact HTML and all
  non-CSS assets, and the production runtime preserved functional contracts.
  The explicit black/white/gold and named-blue cases were checked alongside
  automatic sector palettes.
- `node tests/v7-color-render.mjs /tmp/pilot`: 102 raw browser views and
  30 sanitized private preview views (mobile + desktop), 1,894 computed
  opaque-color contrast checks passed, 226 uncertain (e.g. gradient or
  translucent backgrounds) explicitly not counted as passed. No overflow or
  page script errors. This is measured contrast evidence, not a claim of
  universal WCAG conformance.

The tests use reviewed core-plan fixtures and existing infrastructure only.
No new services, external resources, demo business functions or online payments.
