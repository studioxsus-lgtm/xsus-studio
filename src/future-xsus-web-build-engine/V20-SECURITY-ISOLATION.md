# V20.7 — Security and tenant isolation

## Observed issue and correction

A custom hostname was resolved to an active project before the visitor's POST body was read. The project and release checks remained authoritative, but a delayed form could still be committed to that old project after the hostname was disconnected, reassigned, or its hosting lease expired. The previous V20.6 code accepted the two deterministic reassignment/expiry test scenarios (HTTP 200 instead of 404).

The gateway now carries an internal binding stamp from the actual hostname resolution, not from a visitor header or form field. The stamp binds owner, project, exact host, proof generation and revision. It is not returned in HTML, API responses, logs, or analytics. Both the standard public operational forms and generated collections revalidate the stamp and current active lease inside the project transaction. The domain store serializes this recheck and commit against disconnect/rebind and lease writes; no network probe or body read is performed while holding the store lease. A stale in-flight request fails closed with the normal 404. The platform URL continues to authorize against the project registry and active publication independently. No persistent format, DNS, UI, account quota, payment or deployment-plan change.

## Test evidence

The real HTTP test creates two disposable tenant accounts and their own generated, published (loopback only) restaurant sites. It exercises both custom domain and managed subdomain routes. A streamed POST is paused after actual domain lookup and resumed only after the binding changes. All four public writes (contact, booking, order, generated collection) are rejected after withdrawal or same-project rebinding; customer-domain transfer to another tenant and an expired hosting lease are independently rejected. Both tenants' source/operation/collection/analytics state is not changed by rejected forms (derived current-time field excluded), and fresh legitimate submissions succeed. The stale publication release is separately rejected.

An authenticated HTTP route matrix tests GET and POST across 28 private paths with an unrelated account and no authentication (112 denials); owner access remains functional. These are isolated synthetic tests, not attempts to access other production customers. Existing public delivery/cache, booking, order, access, domain renewal, and abuse-protection regression suites remain in the full test gate.

This is a specific verified isolation hardening, not a claim that the platform is immune to every attack. External DNS/TLS and cross-tenant credentials are not fabricated or used to test a live customer's data.
