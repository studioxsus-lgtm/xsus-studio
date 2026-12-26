# XSUS Web V7 — Phase 7: Component Intelligence

The production pipeline compiles a responsive visual layer for the components
that really exist in the generated and reviewed website. It selects one of
five presentation families (editorial, cards, compact, panel, soft) using
the grounded visual sector and creative positioning. Users can choose a
family or override a component kind in EN/SQ/FR, for example:

    Component style: cards
    FAQ style: editorial

Place declarations before the page/component data. Equivalent localized
fields are Stili i komponentëve / Stili FAQ and Style des composants /
Style FAQ. Unknown or contradictory declarations ask for clarification.
Component style: none leaves the existing presentation intact.

The engine adapts actual native FAQ, comparison tables, choice selectors,
multi-step wizards, contact/booking forms, calculators/program outputs,
collection forms, filtered lists, catalogs, events, galleries, support
and ordinary content cards. FAQ geometry depends on the number and length
of questions/answers, option selectors on count and text density, and
wizards on their real option cardinality. Longer or compact components
remain stacked; short options use two or three columns when space permits.
Data collection forms with enough real fields can arrange them in columns;
consent and submission remain full-width. The desktop grid collapses on
phones. Native selection, details, keyboard focus, sorting, validation
and wizard progress retain their existing behavior.

Only body class tokens and scoped trusted CSS are added. Canonical component
HTML, routes, control IDs, scripts, business schemas, permissions, customer
data and prior V7 assets are preserved. No new payment, reservation capability,
fake content, arbitrary JavaScript or remote service is granted. Global manual
composition clears the generated marker; scoped/manual visual styling takes
precedence. Existing projects are not rewritten. CSS is emitted only for
present kinds, has a bounded generic outer fallback, and respects source
limits (248 KB source envelope, no gateway limit changes). It retains prior
source when a safe visual layer cannot fit.

## Reproducible tests

- Multilingual explicit styles and per-kind overrides, seeded semantic choices,
  exact preservation of canonical component and V6 collection contracts;
  invalid declarations fail closed; manual style clearing and exact sorted
  table edit; real authenticated private preview, backend and saved persistence.
- 20 seeded repeated restaurant projects retained together the V7.5 typography,
  V7.6 image and V7.7 component style; largest observed source envelope
  246,246 bytes.
- Local regression: 1,691 engine and 51 DOM/HTTP tests passed. No public UI
  changes or unrelated module changes.
- Isolated Chromium pilot uses real saved projects, three device widths,
  exported and sanitized private pages. It measures actual layout and
  executes FAQ, native choice, wizard completion/reset, table sorting,
  calculator and filter functions without submissions.

Run:
`PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROMIUM_MODULE=/path/to/@sparticuz/chromium/build/index.js node tests/v7-component-pilot.mjs /tmp/xsus-v77-pilot`.

The pilot uses reviewed deterministic core-plan fixtures; production uses the
existing authenticated orchestration. This phase is intelligent visual
composition of supported functional components, not unrestricted arbitrary
component-code generation.
