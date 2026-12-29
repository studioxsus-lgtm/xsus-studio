# XSUS Web V12.6 — AI Design Editor

The existing conversational design editor now recognizes the ten composed
premium visual directions from V12.1/V12.2, including two-mood requests in
EN/SQ/FR. It applies spatial, typography, card and navigation choices to
reviewed existing source, not a new business template. Examples:

- `Redesign only page "Home" with premium and minimalist, dark theme.`
- `Redizajno vetëm faqen "Kreu" me kinematografik dhe elegant.`
- `Redessinez uniquement la page "Accueil" avec élégant et chaleureux.`
- `Make the whole website premium and minimalist.`
- `Bëje website-in mikpritës dhe revistore.`
- `Rendez le site élégant et chaleureux.`

Exact two-mood natural shorthand is supported; named or relative page scope
uses existing project resolution/focus. Explicit independent choices such
as image placement, font style, theme, density or animation override the
corresponding premium defaults. Conflicting or unsupported commands fail
closed. The editor uses a bounded local semantic grammar, not arbitrary
generated CSS/JS and not a claim of unconstrained design intelligence.

The ten layouts reuse the existing trusted premium recipe geometry:
atelier, editorial spread, precision grid, journal, blueprint, salon, cinema,
motion frame, white space and market hall. Narrow screens retain a single
column. Simple reviewed hero copy receives independent desktop zones;
complex copy retains the two-region layout. Card grids and navigation are
scoped by independent body axes. The fixed CSS nesting reduces source size;
the previous V1 stylesheet is not changed. The new shared layout foundation
is appended once and each selected recipe's exact CSS is added on demand.
Manual overrides and existing application components are not rewritten.

Only selected page body classes and appended `design.css` change. Unselected
pages, links, literal text, images, V12.5 interactions, business data,
collection/calculation/program definitions and scripts stay unchanged.
Existing proposal review requires an exact authoritative revision and
preview receipt; nothing is automatically saved or published. Design memory
recognizes these new exact axes for later scoped restore and inheritance.
Older source remains unchanged. Payload limits and publication validation
remain in force; no source is discarded to fit a larger design.

## Verification

```sh
node --test src/future-xsus-web-build-engine/tests/v12-premium-editor.test.mjs
node src/future-xsus-web-build-engine/scripts/run-regression.mjs
npm install --no-audit --no-fund --no-package-lock --save=false playwright-core@1.66.1 @sparticuz/chromium@158.0.1
node src/future-xsus-web-build-engine/tests/v12-premium-editor-browser-pilot.mjs
PE_FULL=1 node src/future-xsus-web-build-engine/tests/v12-premium-editor-browser-pilot.mjs
```

The two local Chromium runs use isolated, loopback-only release tests. They
measure distinct before/after geometry, actual 3-device layouts, image viewer
interaction, exact source history and backend checks. The richer fixture
exercises the expanded desktop placement; the original fixture exercises
the fallback. Both require the version-bound quality receipt before save.
