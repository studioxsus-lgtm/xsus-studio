# XSUS Web V7.17 — Performance and Accessibility

## Real optimization
- The public HTTP gateway now negotiates Brotli (moderate quality, async
  compression) or gzip with explicit quality values and wildcard fallback.
  The original response is losslessly encoded; release identity, source,
  CSP, no-store, unpublish and HEAD semantics are unchanged. Browsers
  accepting only gzip retain gzip. No new cache, service or paid dependency.
- On newly prepared public releases and their private previews, the trusted
  renderer injects a localized skip-to-main link and a focusable landmark
  target, preserving existing valid IDs. It adds a high-contrast visible
  keyboard-focus ring and respects the reduced-motion preference. The owner
  source and previously saved releases are not rewritten. Existing intrinsic
  image dimensions, eager hero and lazy other-image policy remain.
- The private contrast probe now measures bounded computed sRGB values
  (including opaque color-mix results) and composited known solid alpha
  layers. It excludes native inactive control text from affirmative contrast
  testing and discloses the exclusion. Image/gradient and unresolvable
  backgrounds remain uncertain, not assumed accessible.

## Browser diagnostics
The same private three-device quality audit now exposes actual navigation
load/DOM-ready/font-readiness observations, optional reported first content
paint, DOM element counts and image intrinsic pixels. These are measurements
of the local sandboxed srcdoc, with eager images, not public transfer times,
field Core Web Vitals or guaranteed speed. Missing timing entries are null.

A separate accessibility probe counts accessible-name approximations,
duplicate IDs, heading-level jumps, missing image alt, valid skip-link target,
native focusability, focus-indicator evidence, and long running animations
under a reduced-motion preference. It attempts bounded programmatic focus
only in an active frame; inactive opaque frames report unavailable focus,
never a false success or false defect. Actual Tab/Shift+Tab and Enter are
tested independently in isolated public HTTP pages. This is not a full
keyboard/screen-reader certification. Only counts, timings and flags leave
the probe, not text, resource URLs, selectors, data, or screenshots. V6
functional checks and V7.15 scoring remain independent.

Open **Publish website → Check all pages on 3 devices → Performance and
accessibility** for the measured report. No public release is created by
this audit. The information is scoped to the current measured version.

## Evidence (final isolated persistent runtime, reviewed core fixtures)
- Six generated sites (restaurant and museum, SQ/EN/FR); 15 pages;
  45 actual private Chromium device previews, 279 functional checks,
  78 isolated backend checks. All 45 payloads passed the Studio contract.
- On 45 actual local public HTTP page/device views, Tab reached the
  localized skip link, Shift+Tab restored it, and Enter moved focus to
  main with visible focus. 351 native keyboard stops checked with visible
  indicators. Reduced-motion mode had zero long running animations.
  All test releases were unpublished after testing.
- Actual HTTP response sizes summed across the 15 pages: identity 2,504,833
  bytes; gzip 1,135,500 bytes; Brotli 1,097,984 bytes (3.30% less than gzip,
  56.17% less than identity; Brotli smaller than gzip on 15/15 pages).
  Decompressed static responses exactly match; dynamic request-ID tokens are
  normalized when comparing separate requests, and all other bytes match.
  No claim of faster remote latency from byte savings alone.
- Private preview navigation load observed on 45/45, 21–163 ms on the
  isolated Chromium test computer; local public HTTP loads 50–166 ms.
  Font readiness observed 45/45; first-content paint available on 7/45,
  unknown for others. These are not measurements of end-user connections.
- 849 contrast checks, 36 uncertain contrasts; zero unnamed visible
  controls or heading-level jumps in the measured previews. Private
  programmatic focus unavailable on 45/45 inactive sandbox views; the
  actual public keyboard tests above independently verify navigation.
  A deliberately broken local browser control detected two unnamed
  controls, two missing focus indicators, duplicate ID and heading jump.
- Renderer skip targets and compression, no-store/unpublish, legacy
  measurements, invalid/incomplete metrics and SQ/EN/FR UI tested.

No online payments activated; no real records changed; no new paid service.
Production rollout/Studio verification is separate.

Final regression: 1,736 engine tests, 51 HTTP/browser integration tests,
3,150 main tests passed; one pre-existing skip in main.
