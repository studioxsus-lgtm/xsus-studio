# XSUS Web V7 — Phase 6: Image Intelligence

New projects can now receive a real embedded raster illustration selected by
the trusted website generation boundary. The local visual catalog contains
eight original AI-generated stock photographs: fine dining, family dining,
quick service, neighborhood bistro, museum, boutique hotel, bakery and generic
lifestyle retail. Restaurant selection differentiates four business concepts in
SQ/EN/FR. It uses the previously grounded visual profile and positioning, not
an upstream arbitrary image URL. Unclassified/ambiguous sectors, incompatible
specialty requests, explicit no-photo or actual/owner-photo requirements,
existing images, and source size constraints leave the reviewed art unchanged.

Each illustration has a real, localized alt description and visible
AI-generated-image disclosure. It depicts neither a particular business nor
a verified product, property, museum artifact or menu item. The engine is
selecting from a finite local catalog, not generating arbitrary photos per
request. Owners can remove the illustration or replace it with a real
authorized photo in Design and photos or the media library; replacement
removes the generated disclosure and stale intrinsic dimensions. No image
is assigned to inventory records, a logo, customer data or testimonials.

## Assets and presentation

The eight raster assets were generated with the built-in image generation
tool for the following distinct generic illustrative scenes:
- Fine dining: artfully plated seasonal vegetables, linen and amber light.
- Family dining: pizza and sunny warm wood with cheerful ceramic tableware.
- Quick service: sandwich and fries on a clean takeaway counter.
- Neighborhood bistro: rustic wood, simple dishes, greenery and window light.
- Museum: classical sculpture on a pedestal in a neutral gallery.
- Hotel: boutique hotel room, white bed, warm wood and natural light.
- Bakery: rustic sourdough and croissants on a wooden table.
- Retail: generic ceramics, linen and unbranded boxes on shelves.

All final assets are locally resized/encoded baseline JPEGs, 720 × 480,
at most 42,000 bytes each; the module metadata records their SHA-256,
intrinsic dimensions and provenance. No additional image provider,
paid runtime API, external request or arbitrary remote URL is used.
The existing embedded-image allowlist and private/public CSP remain
in force; no script or network capability is added. Eligible split layouts
place an illustration in the existing hero art; other layouts place it
directly after the hero so that headlines and disclosure remain readable.
Only the home page and presentation CSS are modified, with a rebuilt
manifest and static source audit. Existing project versions are unchanged.

## Verification

- Eight distinct raster checksums, exact intrinsic dimensions, localized
  captions, opt-out and unsupported-sector tests, replacement/removal,
  source-preservation checks and owner authorization.
- 16 isolated generated projects across SQ/EN/FR, eight stock selections,
  48 pages, 208 backend checks. All sources, routes and business collection
  contracts remain intact and no project is publicly published.
- 288 actual Chromium views (raw export and sanitized private preview,
  phone/tablet/desktop); 96 home images decoded at their intrinsic 720 × 480
  dimensions with the expected SHA-256, visible readable caption, no
  horizontal overflow. Other pages contained no unrelated inserted cover.
- 1,686 engine regression, 51 DOM/HTTP tests, and 3,133 main tests
  (one pre-existing skip).

Reproduce:
`PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROMIUM_MODULE=/path/to/@sparticuz/chromium/build/index.js node tests/v7-image-pilot.mjs /tmp/xsus-v76-pilot`.
The isolated pilot uses reviewed core-plan fixtures; production generation
uses the existing authenticated orchestration and saved-project flow.
