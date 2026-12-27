# XSUS Web V10.3 — Managed subdomain engine

Managed names use the dedicated namespace `<label>.sites.xsusstudio.com`. This is separate from the XSUS portal apex, the standard engine URL, and customer-owned domain bindings from V10.2. The service does not buy domains, change DNS, or provision paid hosting.

## Owner workflow

The existing XSUS Domain account/project panel can reserve a suggested or chosen label, verify and activate it, verify the exact published release, and release the reservation. A reservation is permanent server state, not evidence that DNS or HTTPS is available. The project keeps its standard publish URL. Custom domain and managed subdomain can coexist, and the active custom domain is preferred as canonical.

- Strict 3–40-character lowercase labels, reserved system labels, global conflict checks, owner/project/revision isolation, atomic persistent storage, explicit activation/release.
- A reserved name remains private until the server confirms the exact random route over trusted TLS and the owner has published the website. An active but private or withdrawn project never serves content. Anonymous host routing cannot reach project APIs or other project IDs.
- The active verification lease is renewed by an exact pinned DNS/TLS route check after expiry. Failure stops hosting; a new activation check is required. Previously activated labels are retained as a project-bound tombstone on release, preventing old public addresses from being hijacked by another project. Never-activated reservations can be reused.
- Domain release verification reuses V10.2's exact-release HTTPS checks on the managed hostname and every authoritative page. The smart publication ticket includes both custom-domain and managed-subdomain state.
- The project cannot be trashed while a managed binding is reserved or active.

## Infrastructure condition

The engine namespace requires the hosting administrator to configure `*.sites.xsusstudio.com` on the existing Render Web Engine and the DNS provider to add the exact wildcard and verification records required by Render. TLS must be issued and each hostname must pass its actual route proof. Check the existing plan's custom domain allowance and any costs before changing infrastructure. Do not modify the apex or existing XSUS modules. Until those records and TLS exist the engine reports reserved/pending, and no active URL is exposed.

## Evidence

`node --test tests/managed-subdomains.test.mjs tests/domain-binding.test.mjs` exercises real HTTP gateway routing, controlled DNS/TLS adapter success/failure, exact release checks, private/public/withdrawn states, restart persistence, collision prevention and lease renewal. These tests are isolated; they do not prove that the production wildcard has been provisioned.
