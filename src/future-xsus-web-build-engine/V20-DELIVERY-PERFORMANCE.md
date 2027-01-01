# XSUS Web V20.6 — Faster production delivery

This phase reduces repeat public-page processing without reducing quality,
changing the published ZIP/source, using paid infrastructure, or changing
the 60 MB account archive quota. No saved projects or records are deleted.

1. The release reader still reads current disk bytes on every access. An
   exact SHA-256 digest reuses a previously parsed and verified published
   snapshot for that project. At most four entries / 4 MB of serialized
   input are retained; callers receive detached copies. An owner mismatch,
   tampered bytes, deletion, republish and unpublish retain their original
   authorization/integrity behavior. No read uses timestamps as proof.
2. Reuse an identical Brotli/gzip result for a freshly rendered public
   HTML page. Cache key binds request route, release, domain mode, host,
   encoding and exact HTML bytes. Limit 32 entries / 4 MB compressed bytes;
   at most four coalesced compressions retained. The renderer still resolves
   ownership, domains, publication status and current content for every
   request. Never cache private API responses, preview, submissions,
   receipts or rendered HTML containing forms/request tokens. HTTP
   Cache-Control remains no-store; all CSP/SEO/security headers and analytics
   semantics remain unchanged. No stale HTML is served after a mutation.
3. Static pages no longer fetch unrelated business operations. Only pages
   with a live booking calendar or order catalogue read a fresh validated
   operational snapshot. The delivery projection includes only capacity,
   schedule and confirmed slot quantities or the current catalogue offer
   fields; it excludes private contact messages, names, email, order history,
   CRM, billing and inventory dashboards. Stock and booking validation during
   submissions remain unchanged. A corrupted transactional snapshot still
   blocks the affected transactional page rather than serving stale data.

## Reproducible verification

In a disposable loopback test, create three localized restaurant websites and
publish them only inside that isolated runtime. Duplicate the same durable
release bytes for both the V20.5 baseline and V20.6. Compare six static pages
over five alternating trials of 30 real HTTP requests for each implementation
and method (GET and HEAD; 300 requests per method), with up to four HTTP
connections and analytics flushed between GET batches. Extra warmup, fresh
form nonce checks and direct release-read comparisons are separate. Browser
screenshots use 390/768/1280 px viewports and reduced motion. Assert exact
compressed and decoded bytes and screenshot hashes across implementations.
No request reaches the user's live website or alters public analytics.

Run:
`node tests/v20-delivery-performance-pilot.mjs /path/to/V20.5/src/future-xsus-web-build-engine --browser`
(with local playwright-core and @sparticuz/chromium; use Git checkout
5f2739ea48377cd413f316747ab264fa70f663f4 as the baseline). Numbers vary by
machine, workload and concurrency. The local admission test settings
are not production changes or capacity guarantees. This is measured repeat
request processing, not a claim about external internet latency, Core Web
Vitals, SEO rankings or all sites.

Focused regression: `node --test tests/v20-public-delivery-cache.test.mjs`.

Observed local run (Node 24, six static pages, 990,310 decoded bytes and
431,482 Brotli bytes per complete six-page set, same response bytes):

| Measure (median across 5 trials) | V20.5 | V20.6 |
| --- | ---: | ---: |
| 30 real GET responses, including accounting flushes | 382.68 ms | 306.29 ms |
| Typical individual GET response | 39.29 ms | 25.51 ms |
| 30 HEAD responses | 289.70 ms | 179.83 ms |
| 60 verified publication reads | 336.16 ms | 125.96 ms |

600 measured HTTP requests (300 GET + 300 HEAD across both builds), in
addition to warmup and fresh token checks. 36 Chromium renders (18 paired
visual comparisons on mobile/tablet/desktop) had identical text, geometry,
image dimensions and full-page screenshot hashes after the same image/font
settling procedure. All six static encodings occupied 431,482 bytes of cache
and 318 repeated responses reused exact compressed bytes in this pilot.
