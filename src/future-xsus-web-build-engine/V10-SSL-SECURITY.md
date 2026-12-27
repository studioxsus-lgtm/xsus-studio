# XSUS Web V10.4 — SSL and public delivery security

Render terminates TLS and issues/renews certificates for its verified domains; the engine does not create certificate keys, purchase certificates, modify DNS, add domains to Render, or terminate TLS in the application listener. The V10.3 wildcard still requires DNS/TLS provisioning before it can become active.

## Production headers

All gateway responses include same-host HSTS (`max-age=31536000`, without includeSubDomains or preload), no-sniff and no-referrer. Published HTML additionally has the existing exact restrictive CSP (only fixed engine-generated script hashes, self form targets, frame denial), frame-denial header and a Permissions Policy disabling camera, microphone, geolocation, payment and USB. Non-indexable releases and submission receipts get `X-Robots-Tag: noindex, nofollow`. Public HTML is no-store. Existing functionality, forms, scoped routes and private previews are preserved.

## Owner-initiated evidence

In XSUS Web, Publications → SSL and security in XSUS Domain. In the Domain panel choose standard XSUS hosting, an active custom domain or an active managed subdomain. The owner-authenticated audit is read-only and binds the exact project, active host/binding revision, public release and known page paths. It never publishes private drafts.

The server resolves and pins a public IPv4 target, verifies SNI/hostname and the trust chain using TLS 1.2+, and reads the actual certificate issuer and validity dates. A certificate expiring within 14 days is reported as a warning. Anonymous HEAD requests verify HTTP-to-HTTPS redirection to the identical hostname and path and HSTS. Each published page is checked against its exact release header, HTML status/content type, CSP, HSTS, frame policy, nosniff, referrer policy, permissions policy, cache policy and indexing header. No credentials, forms, redirects followed, arbitrary owner-provided URLs, or external data changes. Eight pages per batch; a changed binding/release or invalid response cannot pass. Private projects and legacy releases without verification yield transport-only evidence, never a public-page security pass.

This point-in-time audit is not a comprehensive vulnerability assessment or a promise of uptime.

## Tests

`node --test tests/security-audit.test.mjs`: controlled TLS evidence plus actual HTTP gateway headers, HTTPS redirect contract, DNS safety, stale release, scope, private/public/withdrawn states and authorization. Positive external certificate and header verification requires the actual deployed origin.
