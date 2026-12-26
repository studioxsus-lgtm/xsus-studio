# XSUS Web V7 — Phase 2: Design Diversity

Production generation now chooses compatible structural axes (hero, heading
typography, card composition, navigation and abstract motif) rather than
reusing one fixed business preset for every new project. It searches validated
combinations for the inferred profile, preferentially choosing unused tuples
and maximizing their minimum distance from previously generated designs.
Palette, functional requirements, approved routes, content, and backend schemas
are preserved. Explicit visual preferences and ambiguous classifications
bypass automatic diversity; later edits and saved source are untouched.

The existing job registry reserves the selected signature atomically for each
authenticated owner, including concurrent running jobs. Completed source is
measured from its actual HTML classes, and failed jobs release reservations.
Older records need no migration; history is collected from new generations.
No customer data, raw prompts, or cross-owner design history enters this
selection. The signature is internal metadata, not a new public API field.
This is a finite compositional engine, not a universal trained visual model;
when capacity is exhausted it chooses the best available candidate. The same
seed/history/profile resolves to the same selection independent of language.

## Evidence

- `node tests/v7-visual-pilot.mjs /tmp/visual-pilot /path/to/phase1-engine`:
  12 restaurant projects in SQ, EN and FR, same functional requirements.
  12 distinct structural signatures versus 4 in phase 1; zero close pairs
  of 66 under the early axis-based metric (not pixel similarity).
  156 isolated backend tests passed; 24 not applicable. All matched phase 1
  functional contracts.
- `node tests/v7-visual-render-pilot.mjs /tmp/visual-pilot`: 72 rendered
  Chromium views (12 projects, 3 pages, mobile and desktop); 24 baseline
  home-page views. Computed typography, navigation, hero geometry, card layout, overflow
  and script errors checked. No external network or published test data.
- `node tests/v7-diversity-benchmark.mjs`: 100 repetitions of the exact same
  restaurant brief through the isolated persistent runtime using reviewed
  fixture plans. 100 distinct source-axis tuples, 100 preserved contracts.
  A representative run found 106 close pairs of 4,950 (distance one).
  This is evidence of exact-tuple diversity, not 100 visually independent
  professional designs. Full visual similarity (phase 14), quality scoring
  (phase 15) and end-to-end 100-site production verification (phase 18) remain.

No new paid services, runtime permissions, online payments or external
dependency required. Candidate allocation does not influence V6 business logic.
