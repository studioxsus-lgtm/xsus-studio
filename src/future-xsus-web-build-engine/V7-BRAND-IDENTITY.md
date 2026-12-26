# XSUS Web V7.11 — Brand Identity

The procedural identity compiler adds a coherent, site-wide visual signature
to the existing V7 name, color and typography system. It does not replace
V6 functionality, the actual brand name, owner-uploaded assets, or earlier
V7 visual decisions.

- Six styles: seal, geometric, organic, editorial, ribbon, and text-only
  wordmark. Automatic selection uses the identified business positioning
  and a stable normalized brand-name digest. The digest selects actual
  shape, gradient angle, offset, width and spatial placement, not merely an
  ID. Same name and positioning produce the same graphic recipe across jobs.
- EN/SQ/FR explicit preferences, e.g. `Brand identity: seal`,
  `Identiteti i markës: gjeometrik`, `Identité de marque : organique`.
  `none` or no-logo requests suppress the mark. Unknown or contradictory
  explicit instructions ask for clarification, not substitute a random style.
- The mark is decorative CSS with empty generated content, and the actual
  accessible wordmark is the original brand text. It appears at header
  and footer; it follows the actual V7 theme colors, including subsequent
  supported recolors. A real uploaded site logo suppresses the generated
  symbol on the page. A text-only wordmark uses the existing type and accent.
- Only a bounded, validated stylesheet changes; no new JS, remote asset,
  database, HTML, page route or user data changes. Mixed brand headers,
  owner-logo input and oversized source retain the original project.
  Existing public/private source validation applies to every page.
- The existing project color and typography choices remain independent
  in this release. The mark is not a trademark clearance, an official logo,
  or an exportable standalone vector brand package.

## Evidence

A 100-name same-sector test found 100 different compiled geometry styles
after stripping their signature comments. The real Chromium pilot used 19
projects and 50 pages, with 400 views across exported and private publication
source at 320, 390, 768 and 1280 CSS px, including 12 visually distinct computed
restaurant mark signatures, 17 owner-logo priority checks and 168 native
interactions. 247 isolated backend checks passed. No page overflow was observed.

Run with:
```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROMIUM_MODULE=/path/to/@sparticuz/chromium/build/index.js node tests/v7-brand-pilot.mjs /tmp/xsus-brand-pilot
```

This verifies bounded graphic identity and actual rendered marks, not the
V7.18 target of 100 completely distinct website designs.
