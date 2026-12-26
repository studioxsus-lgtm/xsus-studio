# XSUS Web V7 — Phase 3: Dynamic Layout

This phase adds page-level composition to the existing V7.2 visual directions.
The compiler reads the **actual generated sections after V6 synthesis**, then
constructs desktop rows from adjacent, short, static informational sections:

- balanced (6:6) for similarly sized content;
- lead (8:4) when the left section needs more reading space;
- reverse (4:8) when the right section needs more reading space;
- triptych (4:4:4) for three short peer sections.

Sections keep the exact order, heading IDs, content, links and DOM structure.
Only generated CSS class tokens and a scoped stylesheet are added. The grid
does not reorder content or alter keyboard order. It falls back to stacking
below 1000px, leaving the existing mobile styles intact.

Explicit layout instructions in EN/SQ/FR, explicit individual section columns,
canonical business blocks, forms, bookings, collections, inventory, tables,
programs, galleries, FAQ and long content remain authoritative and full-width.
The planner only touches known static section markup, never canonical
business-flow identifiers or unknown section classes. Incomplete rows
automatically stack; a manual or interactive edit to a grouped section
disables the grid on that page. Explicit later site-wide composition clears
the generated layout tokens. Existing saved projects are not rewritten.
The stylesheet is bounded by the existing publication size limit, with
unchanged valid draft fallback.

## Verified evidence

- `node --test tests/dynamic-layout.test.mjs`: all four row types, exact
  DOM/content preservation, explicit layout priority, canonical block and
  interaction exclusion, three-language generation and backend verification.
- `node tests/v7-dynamic-layout-pilot.mjs /tmp/pilot /path/to/V7.2-engine`:
  three projects (museum EN, restaurant SQ, repair atelier FR), nine pages,
  nine dynamic rows. All three kept byte-equivalent HTML after stripping
  only the new class tokens, exact unchanged functional blocks and source
  assets; 39 isolated backend checks passed, 6 not applicable; private
  publication preview and restart/retrieval checked.
- `node tests/v7-dynamic-layout-render.mjs /tmp/pilot`: 27 raw and 27
  private-preview Chromium views at 390 / 820 / 1280 widths, plus nine
  baseline views, 63 row geometry checks, four full-width functional-section
  checks and two manual/orphan fallback checks. No horizontal overflow or
  page script errors. The test validates computed grid spans and actual
  geometry rather than pretending class names establish visual quality.

Each fixture uses the real compiler, persistent generation, sanitized
preview and isolated V6 backend tests with reviewed core-plan fixtures. It
does not publish public projects or transfer real customer data. No external
libraries, new paid service, or online payments are required.
