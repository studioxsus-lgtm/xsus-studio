# XSUS Web V10.1 — Smart publishing

The owner can explicitly approve publication of the saved version and selected public options with one click in the Studio publication panel. Existing manual publication and withdrawal remain supported. Unsaved changes and proposals are not published.

1. The engine checks the saved source and isolated backend; an expiring owner/project/revision-bound intent covers source, operations, previous release, selected options, media, domain and all page paths.
2. The Studio renders all saved pages in private previews and measures the supported interactions at phone, tablet and desktop widths. The engine issues a preview receipt only once all required paths are rendered for the exact intent. The receipt is server evidence of preflight and rendering, not independent attestation of the client's browser measurements.
3. The Studio submits one explicit smart-publish request only after the browser checks pass. The server validates intent, receipt and scope and reruns the publication checks. Failed or stale requests cannot replace a release.
4. The Studio verifies anonymous public routes against the exact release after publication. An incomplete route check is shown as such; an uncertain commit is reconciled against actual server state rather than retried blindly.

Catalog, orders and search indexing are opt-in. The feature does not activate online payment, provision new infrastructure or modify DNS. Public access must be explicitly initiated by the owner. Withdrawal remains available.

Tests: `node --test tests/smart-publication.test.mjs tests/browser/smart-publication.browser.test.mjs`; the disposable real HTTP + Chromium pilot is `node tests/v10-smart-publication-pilot.mjs /path/to/main-checkout` (requires playwright-core and @sparticuz/chromium). It does not publish to production.
