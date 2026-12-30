# XSUS Web V13.4 — Creative Design Intelligence

V13.4 adds an independent, content-driven composition compiler. It does not
choose a new sector template or merely change the palette. It measures the
actual titles and descriptions of eligible static informational cards,
partitions consecutive cards into rows using a bounded cost optimizer and
assigns an integer share of a twelve-track editorial grid. Long descriptions
can receive wider cards; short notes can share a row. A row is always filled
and original reading order is retained. The adaptive arrangement is made
from the actual generated HTML, not random index or assumed business facts.

- Automatic mode considers explicitly supplied content lists (at least four
  item declarations) and applies only to eligible groups with materially
  unequal reading load. Existing ordinary and explicit section layouts are
  retained.
- Explicit preferences: `Creative composition: adaptive` or `off`;
  `Kompozimi kreativ: adaptiv` ose `jo`;
  `Composition créative : adaptative` ou `désactivée`.
- 3–12 canonical informational cards per eligible section. Explicit
  requests without an eligible group, conflicting layout directives or
  exceeded source budget return clarification, not a fake success.
- For wide screens 12 grid tracks, 761–999 px two columns, and up to 760 px
  one column. Wider cards use a larger heading/padding; narrow notes
  retain readable text and vertical alignment. No visual reordering.
- Sections with manual layouts, owner media, forms, component/collection/
  program markers or interactive controls are excluded. Explicit owner
  palettes, typography, other business contracts and section content
  remain unchanged. Global manual design changes clear adaptive markers.
- The arrangement is verified again after final visual stages and at the
  persistent generation boundary. Exact HTML text, links, function source
  and browser behavior are preserved. No new runtime or paid service.

Tests: `node --test tests/v13-creative-canvas.test.mjs`.
The permanent suite checks deterministic balanced rows across 200 varied
content loads, multiple languages, actual source preservation, tampering,
manual precedence, and persistent private preview.

Optional real Chromium pilot (isolated HTTP, upstream core fixtures):
`node tests/v13-creative-canvas-browser-pilot.mjs /tmp/xsus-v134-images`.
The same content list with long material in different positions is generated
in EN/SQ/FR; desktop widths, mobile/tablet flow, original card text,
explicit stacked group and real local calculation are verified. Test
publications remain loopback-only, noindex, and are withdrawn afterwards.
Screenshots provide visual evidence of the rendered grid. This is a bounded
content-layout optimizer, not unrestricted neural image or code generation.
