# V11.7 — Advanced hosting and domain management

The existing single Render instance and persistent disk are retained. The gateway
separates transport readiness (/ready) from project publication and exact release
identity. No DNS writes, paid resources, new domains or automatic public
publication are introduced.

An explicitly activated binding now has a persisted renewable 24-hour proof
lease. Maintenance begins rechecking 12 hours before expiry, every three minutes
while resources permit, in batches of at most five custom and five managed
bindings with two concurrent proofs per registry. Custom domains recheck both
ownership TXT and the exact TLS routing proof. Managed subdomains recheck their
exact TLS routing proof. Existing activated bindings are compatible (no migration).
Only already approved bindings can be renewed automatically; an unactivated
reservation cannot be silently activated. Disconnect/release invalidates the
binding and stale in-flight checks cannot attach a new proof.

Unknown network/transport failures preserve only a still-valid previous lease;
no lease is extended on failure. Expired and explicitly mismatched proofs fail
closed, with bounded 5-minute to 1-hour persistent retry for previously approved
bindings. A missing/rejected TXT authorization disables automatic renewal until
the owner explicitly reactivates. Private/unpublished project routes remain
private even when a lease is valid. Valid releases and all project data remain
unchanged. A bounded request-triggered renewal handles a previously approved
binding when its lease expired; concurrent checks of the exact proof coalesce.
No foreign project, arbitrary URL or unapproved reservation may trigger a probe.

Owner-authenticated domain status exposes renewal approval, last/next check,
valid-until and failure count. Hosting logs contain aggregate counts only.
Maintenance respects the existing resource governor and graceful shutdown.
Render's single persistent disk does not provide multi-instance failover or
zero-downtime deployments.

Verification covers real isolated HTTP host routing and exact release identity,
early renewal, retry/backoff across restart, failure to route after expiry,
reauthorization after TXT revocation, unpublishing, tenant isolation, stale
disconnect races, and public DNS target pinning.
