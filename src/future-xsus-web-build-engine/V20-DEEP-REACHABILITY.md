# XSUS Web V20.5 — Below-fold visual and functional quality

Previous pointer checks sampled the initial viewport, marked most below-fold
controls uncertain, and did not verify whether those controls were reachable
after ordinary scrolling. The new private renderer measures a bounded set of
ordinary document-flow links, buttons, input controls and disclosures below
(or above) the initial viewport, on mobile, tablet and desktop.

* For each eligible control, scroll the real private browser document, sample
  five interior points, then restore the exact original scroll position.
  A positive observation demonstrates a reachable click surface (including
  associated checkbox/radio labels). A negative observation is confirmed only
  if the same independent absolute-positioned overlay covers all samples,
  twice, at stable geometry. Sticky chrome, nested scroll containers, hidden
  disclosures, active animations, transformed geometry and ambiguous hits
  are not inferred to be failures. This is a conservative pointer test,
  not a click/submit test or complete accessibility certification.
* Maximum 400 source controls inspected and 48 offscreen probes per viewport.
  Only bounded counts leave the sandbox. Never click links or submit forms.
  No public navigation, record writes, screenshots, identifiers or field
  values. A new private QA marker requires the new measurement; missing or
  malformed receipts are unavailable, not passed.
* Confirmed obstruction fails the existing browser functional gate and caps
  measured design quality at 69. Scan limits and less than 80% checked
  eligible coverage prevent a full visual target claim; inconclusive hits
  are shown separately. Legacy receipts remain readable. Paired repair
  cannot claim success by losing measurement coverage or introducing defects.
* The Studio shows checked/eligible, blocked, and measured view counts and
  localized corrective guidance in EN/SQ/FR. Existing functions, data,
  content, archived ZIPs, published releases and payment settings are not
  modified. An unsupported obstruction is not automatically patched.
* Real Chromium pilot: run tests/v20-deep-reachability-browser-pilot.mjs with
  playwright-core and @sparticuz/chromium. It exercises private generated
  restaurant pages in all three languages plus deliberately covered controls
  in disposable private rendering, compares actual scroll position and
  preserves registry/source versions and non-public state.
