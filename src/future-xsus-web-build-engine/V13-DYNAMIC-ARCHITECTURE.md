# XSUS Web V13.2 — Dynamic Architecture

The generator now compiles independently requested visitor paths into an
actual branching navigation graph on the reviewed website routes. A museum
can guide visitors from Home to Exhibitions or Gallery, with both branches
converging on Contact. The same four pages can instead have a linear
journey; this changes the page composition and real links, not its template,
theme or the page count. Custom page titles are supported.

Examples (one declaration per line):
- EN: `Visitor journey: Home → Exhibitions → Contact`
- SQ: `Rrugëtimi i vizitorit: Kreu → Ekspozitat → Kontakti`
- FR: `Parcours du visiteur : Accueil → Expositions → Contact`

Use an additional declaration to add another branch. Arrows, ASCII arrows, and
localized comma-plus-then/pastaj/puis separators are supported. Specify existing
page titles; no routes are invented. The shared prefix or suffix is merged,
and a single target produces a real action link while multiple targets produce
a responsive set of choices. Normal global navigation remains available. The
existing intent-inferred architecture remains in use when no explicit path is
requested.

Validation: at most eight paths, twelve nodes per path and three outgoing
destinations per node; repeated nodes, merged cycles, missing or ambiguous
pages, conflicting no-navigation/no-extra-section directives and incompatible
scoped section directives require clarification. A strict page-name list is
checked before allocating a generation job. Every destination is resolved again
against the actual reviewed pages. Declaration text is not sent to upstream
cores or rendered as filler. The final source, including post-generation visual
refinement, is checked for the exact ordered relative edges and for unintended
journey links on terminal pages. User content is escaped by the existing
architecture renderer. This is a bounded local compiler, not arbitrary
AI-generated architecture or permission changes.

The independent Future/Hyper contracts, original section content, global nav,
business permissions, generated programs and V6–V12 safeguards remain in
place. No additional services, payment capabilities or publishing authority
are introduced. Private projects remain private until explicit approval.

Tests: `node --test tests/v13-dynamic-architecture.test.mjs` from the engine
directory. Optional real Chromium pilot, using isolated HTTP storage and
controlled upstream fixtures: `node tests/v13-architecture-browser-pilot.mjs`
(requires playwright-core and @sparticuz/chromium). Both branches and a
linear alternative are exercised for each language at phone, tablet and
desktop sizes; the loopback releases are withdrawn after testing.
