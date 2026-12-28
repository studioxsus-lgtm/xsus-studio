# XSUS Web V11.8 — Real load & production verification

## Test scope and acceptance

Run the exact real production HTTP gateway, builders, registry, artifact store,
publication renderer, compression, isolation, rate limits, scheduling, and
resource governor on **loopback only** with a fresh disposable directory. Auth
and Future/Hyper network responses, disk pressure and sampled CPU ratio are
injected; no actual third-party credentials or public load are used. The RSS
is measured in the test process and the timings are actual client-side HTTP
elapsed times, not Render capacity or a capacity/SLA prediction. The server
is not exposed externally. The test removes its own directory.

* 24 normal page requests, then 96 page requests with 8 active clients while
  two generation requests are blocked and four are queued.
* Verify every successful HTML response has the exact expected release and
  no-index header; reject only explicit bounded admission errors (429/503)
  with the expected Retry-After and reason. Baseline must pass all 24; loaded
  burst must deliver at least 48/96, with all remaining requests explicitly
  capacity-rejected (unexpected errors fail the test). Timing is measured,
  not a fabricated assertion on the production network.
* Six admitted generations complete; two overflow requests return 429.
  Peak 2 active, 4 waiting; six wrong-account and six private public-route
  requests return 404. Disk pressure refuses generation with 507 before Core
  calls; three public reads and readiness survive. After normal samples,
  new generation succeeds; unpublishing is verified and all leases drain.
* Use a separate low-rate production observation (not a load test), with
  approval for a non-indexed disposable public QA; no real records, no
  payments, and remove public access after testing. Observe existing Render
  metrics. A single persistent-disk instance cannot be certified for multi-
  instance failover or uninterrupted deployment.

## Repeatability and CI

`node --test src/future-xsus-web-build-engine/tests/v11-load-verification.test.mjs`

`node src/future-xsus-web-build-engine/scripts/run-regression.mjs`

The CI runner discovers all top-level engine test files, runs two at a time,
reports file starts and outcomes immediately, and fails on a missing summary,
failure, cancelled test, or a 180-second file deadline. It does not retry or
skip failures. The previous intermittent Node 22/24 CI timeouts occurred
after the project-access file; the subsequent backup HTTP fixture now uses
explicitly bounded, non-pooled, fully consumed loopback requests and awaits
server closure and analytics flush. This removes a plausible teardown/client
race without weakening assertions. The exact original timeout mechanism has
not been conclusively reproduced; the new runner surfaces the actual file if
it recurs. Render's existing independent full test build remains unchanged.
