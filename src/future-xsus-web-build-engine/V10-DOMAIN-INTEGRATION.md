# XSUS Web V10.2 — Publication and XSUS Domain

The original XSUS Domain engine remains independent and unchanged. The Web Engine is the authoritative owner/project/release binding and the existing Domain page remains the owner-facing DNS workflow. No domain is registered, purchased, transferred, added to Render, or changed automatically.

- The authenticated project-domain response now includes the current published version and its verified page paths. A private or withdrawn project is explicitly private, including when a hostname was already connected.
- XSUS Domain exposes the standard public route only for a published project, and the custom-domain link only for an active, published binding. Returning to XSUS Web opens the exact project only if it exists in the signed-in owner's completed-project list. Unknown IDs do not select another project for a DNS change.
- With an active hostname and a verified published release, the owner can check the custom-domain pages. The authenticated request supplies revision, release and a bounded subset of the authoritative page list, never an arbitrary hostname or URL. The server resolves and pins a public IPv4 target, verifies TLS and uses anonymous HEAD requests without credentials, redirects or form submissions. Each response must be HTML with the exact release header. Checks cover the root and every page, eight per request; the UI validates each response and rereads the binding and release before reporting success.
- A disconnected, expired, changed, unverified or withdrawn binding/release does not pass. Checks are point-in-time evidence, not an uptime guarantee. Existing DNS ownership and hosting proof gates remain mandatory, and real public hosting still requires administrator and owner configuration.
- Existing V10.1 smart publication, rollback/withdrawal and payment-disabled behavior remain unchanged.

Tests: `node --test tests/domain-binding.test.mjs tests/domain-release.test.mjs` includes the real gateway with custom host routes and injectable controlled DNS/TLS fixtures. It does not claim that a real customer domain was provisioned.
