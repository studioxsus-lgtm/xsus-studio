# XSUS Web V12.2 – Premium Design Engine

The ten multilingual creative concepts from V12.1 now compile new, dedicated
premium layouts rather than reusing the V7 compositions. The engine includes
ten independently authored hero geometries, four card grids and four header
arrangements. These are bounded creative CSS primitives composed by the
existing engine, not a new unconstrained generative model.

- Full desktop zones: heading, reviewed descriptive copy, existing action
  links and media occupy independent grid regions. The layout expands only
  when a simple hero has exactly one heading, paragraph and action group.
  Sparse, complex or explicitly customized markup retains a compact normal
  flow; at small widths all layouts use a single-column fallback.
- Cards use plates, mosaic, index or gallery geometry only on nonfunctional
  feature-card sections. Reservation forms, catalog controls, programs,
  collection records and other interactive server contracts are untouched.
- The four header arrangements preserve the same links, accessible navigation
  and active route. No new links or claims are introduced.
- Explicit layout, type, color and graphics exclusions keep priority under
  the V12.1 rules. Previous saved sources are not migrated or rewritten.
- Premium layouts are opt-in through the existing compound style grammar;
  V7's random selection and refinement pools are unchanged. Similar new
  geometries retain partial affinity with related old geometries, and the
  existing similarity threshold is not lowered. Source budget and validator
  remain unchanged. No new production dependency, payment or hosting cost.

## Reproduce

```sh
node --test src/future-xsus-web-build-engine/tests/v12-premium-design.test.mjs
node --test src/future-xsus-web-build-engine/tests/v12-creative-concept.test.mjs
npm install --no-audit --no-fund --no-package-lock --save=false playwright-core@1.66.1 @sparticuz/chromium@158.0.1
node src/future-xsus-web-build-engine/tests/v12-premium-browser-pilot.mjs /tmp/xsus-v122-preview
node src/future-xsus-web-build-engine/scripts/run-regression.mjs
```

The Chromium pilot generates 10 rich and 2 sparse three-page test sites across
EN/SQ/FR from isolated reviewed core fixtures, verifies backend contracts and
normal flow, renders each page at 390/768/1280 px, checks actual geometry and
overflow, and temporarily releases **only on a disposable loopback HTTP
server**. It verifies source persistence and that all routes are removed after
unpublishing. Production tests must run through the authenticated Studio
separately. A technical design score reflects measured layout and legibility,
not a guarantee of premium artistic taste, sales or SEO ranking.

V12.1's unchanged functional test compares entire collection blocks, schema,
ID and route plus exact JS bytes. The byte offset is excluded because changing
a body class length moves a block without changing it.
