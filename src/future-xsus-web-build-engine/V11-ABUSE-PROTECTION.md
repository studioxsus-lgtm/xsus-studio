# XSUS Web V11.5 — Abuse protection and overload controls

Existing single-instance infrastructure; no extra service, cost, data or schema
migration. V11.1 resource governor and V11.2 generation scheduler stay active.

- Every non-health/readiness request, including unknown/custom-domain routes,
  passes a service-wide ingress gate (16 simultaneous requests, 1,200/minute).
  Identity preflight separately allows up to six simultaneous verifications
  and 600 attempts/minute across the service. Health and readiness remain
  available under overload. Public page and visitor budgets remain unchanged.
- For authenticated requests, rate and concurrency limits use the **verified
  account identity**, not a raw token or client-supplied forwarding header:
  180 requests/minute, six concurrent; 45 mutations/minute; ten generation or
  regeneration requests/minute. Delegated portal requests are charged to the
  actual authenticated member, not the project owner. The account check runs
  before tenant lookup or body parsing, including rejected foreign requests.
  Runtime authorization still applies; no positive authentication cache.
- A full receive deadline of ten seconds and existing route-specific byte
  limits now apply to every supported HTTP body. Oversized declared or
  streamed inputs receive 413, slow incomplete bodies 408, and connections
  close on failure. HTTP header/request timeouts remain bounded. Limits
  are released idempotently; rejected input never reaches the business
  mutation or the generation core.
- Temporary rejection signals return Retry-After (60 s for rate, 5 s for
  concurrent capacity) and a generated request ID, including non-generation
  endpoints. Diagnostics contain no tokens, personal data or project content;
  abuse log bursts capped at ten events/window with suppression totals.
- Process-local windows and quotas are intentionally not a distributed
  anti-DDoS system. Render's ingress and the existing resource limits remain
  the outer protection layers; persistent distributed quotas and autoscaling
  are separate infrastructure work. No live stress test against customer
  websites is required or implied.

Tests exercise real local HTTP and the same production composition with
isolated test accounts: token rotation, spoofed forwarding headers, separate
accounts, request limits, oversized/chunked and slow incomplete bodies,
global ingress, denial logging and healthy requests after release. No test
publishes a customer website or alters customer data.
