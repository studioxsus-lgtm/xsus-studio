# XSUS Web V7 — Phase 5: Typography Intelligence

The production pipeline applies a real, sector-aware heading/body font pairing
and a responsive type scale to each newly generated project. It retains the
V7.2 creative type axis and uses a trusted generation seed to select compatible
faces, rather than replacing V6 business functionality or existing versions.
Explicit SQ/EN/FR heading and body font requests take priority; unknown,
negated or incompatible requests require clarification. Manual and scoped
visual edits take precedence over generated typography.

Seven locally bundled SIL Open Font License families, thirteen static WOFF2
faces: Lora (XSUS Editorial), Playfair Display (XSUS Display), Inter (XSUS
Interface), Nunito (XSUS Rounded), Space Grotesk (XSUS Grotesk), DM Sans (XSUS
Humanist), DM Mono (XSUS Mono). Derivative family names are distinct from
upstream reserved names. The reproducible subset builder accepts local original
TTF/license inputs, records upstream and output checksums and preserves
copyright/OFL notices in both stylesheet and font metadata. Latin-1, Latin
Extended-A, common punctuation and currency are supported; other scripts use
native fallback. Only selected faces ship with each site. No font CDN,
remote calls, user-uploaded arbitrary font bytes, or added service costs.

Publication permits only the byte-identical catalog stylesheet at its
reserved path, while general CSS URL restrictions remain in force. The
private and public preview CSP permits data fonts only, with no external
font origin. The bounded default request capacity for source-bearing
authenticated endpoints accommodates font CSS; explicit caps and the
production 1 MiB cap are unchanged. Generation/restore defaults are unchanged.

## Verification

- 1,024 seeded pairing selections across 32 semantic profiles and four
  creative axes; explicit font choices, invalid requests, trusted stylesheet
  integrity, owner edits, functional source preservation.
- 16 isolated projects across SQ/EN/FR; 12 distinct face pairings and 208
  backend checks passed. The baseline V7.4 functional contracts are unchanged.
- 120 actual Chromium desktop/mobile raw and sanitized preview views.
  CDP confirmed loaded custom heading/body glyphs in 11 distinct family
  pairings; no horizontal page overflow and body base size >=16 px.
- 1,682 engine regression tests and 51 DOM/HTTP tests passed locally.
  Main preview CSP and cache update: 3,132 tests passed, one pre-existing skip.

Reproduce the isolated pilot with
`node tests/v7-typography-pilot.mjs /tmp/xsus-v75-pilot /path/to/v7.4/engine`.
Then run `node tests/v7-typography-render.mjs /tmp/xsus-v75-pilot` with
Playwright and compatible Chromium installed (module paths may be provided
using PLAYWRIGHT_MODULE and CHROMIUM_MODULE). The pilot uses reviewed
core-plan fixtures, no customer data or public releases.
