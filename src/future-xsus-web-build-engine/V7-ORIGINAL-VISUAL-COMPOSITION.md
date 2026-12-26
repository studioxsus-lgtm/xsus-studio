# XSUS Web V7.18.1 — Original Visual Composition

V7.18 established that distinct source tuples were insufficient: 510 of 4,950
pairs of same-brief restaurant websites crossed the existing 85 similarity
threshold, and only 16 of 100 selected desktop-home geometry descriptors were
distinct. V7.18.1 addresses the cause rather than lowering the threshold.

## Implementation

- New eligible restaurant generations select from 20 semantic hero
  compositions, five actual menu/card geometries, and six navigation
  arrangements (including left/right sidebars, band, rail and two structured
  header arrangements). The composition rhythm extends to inner-page
  introductory sections. Responsive CSS preserves content/focus order,
  captioned image visibility and narrow-screen access. A compact base removes
  unused legacy layout CSS rather than exceeding the existing source limit.
- Owner/explicit visual preferences remain on the existing path. Generic
  unrequested "Welcome"-style headlines may be replaced by localized,
  nonfactual editorial copy; explicit titles, generated data, page routes,
  and other content remain intact. Relevant existing illustrative photo
  choices vary for generic family restaurants. Actual/owner-photo requests,
  exclusions and unsupported cuisine restrictions still take precedence.
  The abstract 3D block is no longer inserted automatically in the new
  composition path; explicit 3D requests remain supported.
- Atomic reservations prioritize distinct visible home silhouettes and
  current similarity risk. The scoring **weights and threshold 85 are
  unchanged**; new enum values identify real CSS layouts, with related
  hero/card families still receiving partial similarity. A conservative
  source-profile risk estimate is a selection heuristic, not evidence.
- After generation, the registry compares the actual draft profile only
  with completed projects of the same authenticated owner/family. When a
  close match remains, it ranks bounded local alternatives and attempts up
  to three validated recompositions of the new draft, without calling
  either core again. A candidate is stored only if its actual source
  profile strictly improves the close-count/nearest/total ranking and the
  atomic reservation still holds. Body presentation classes and the final
  CSS layer change; generated HTML content, programs, collection schemas,
  forms, links, fonts and other files remain byte-identical. If no valid
  improvement exists, the final similarity is reported honestly. Existing
  saved projects and publication records remain untouched.
- If the additional CSS would breach the current source budget, the
  compiled professional layout is retained and unrealized axes are
  explicitly marked as inherited rather than counted as distinct.
- No new runtime service, model, database, external payment integration,
  production dependency or new public API.

## Reproduce the final verification

Use the unchanged V7.18 production-verification gate and the same frozen
restaurant prompt with EN, SQ and FR controls. The audited run records
`refinedProjects` separately, plus real Chromium geometry screens, source
scores and functional/backend evidence. A smoke is not certification.
The same existing threshold is required; any remaining similar pairs
block the overall V7 release claim.

```sh
npm install --no-audit --no-fund --no-package-lock --save=false playwright-core@1.66.1 @sparticuz/chromium@158.0.1
node src/future-xsus-web-build-engine/tests/v7-production-verification-pilot.mjs 100 /tmp/xsus-v7181-audit
```

The isolated audit uses real generated website HTML, browser rendering,
localhost publication checks and isolated business QA. Core responses are
contract fixtures for the 100-website stress run. Real production Studio
generation must be tested separately. The technical score is not a subjective
professional-design rating, nor do distinct exact screenshot hashes prove
visual independence.
