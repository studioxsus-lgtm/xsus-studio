# XSUS Web V6: production publication verification

For each saved website, publication preflight checks the actual public renderer,
source/operating revision and selected catalog/order/indexing options. When a
website contains generated data collections, the server also runs the V6
automatic backend tests in a disposable isolated runtime. A failed or
inconclusive applicable test blocks publication. Without generated collections,
the collection test is explicitly not applicable; this is not evidence that
arbitrary backend functionality was tested.

On authorized Publish, the server repeats the checks under the project lock
against the exact current saved source, operations revision and expected prior
release. This applies to direct authenticated API clients as well as Studio.
It does not accept a client-supplied test result. An invalid new revision never
replaces an existing successful release. The isolated QA runner alone uses a
non-production runtime with the gate disabled, to avoid recursion.

Successful releases persist their verification metadata with the existing atomic
checksummed release record: project, immutable release ID, source/operations
revisions, chosen options, source digest, exact rendered HTML page paths,
backend test counts and verification timestamp. The server reads the record back
and checks its integrity before reporting successful storage. On unpublish, the
release proof is removed along with the previously public pages.

Studio still requires the separate browser-quality checks and explicit owner
approval. After publication it makes real anonymous HTTP HEAD requests to the
engine-owned public URL for every page, with no bearer, cookies, form
submissions, or analytics page views. HEAD executes the same public renderer as
GET. The response exposes the exact served release ID in X-XSUS-Release; the
renderer reads it together with the HTML from the same immutable release.
Only HTTP 200, HTML content type, and matching release ID qualify. A final
authenticated status check confirms that the same release is still current.
A failed or unfinished public route check is visibly distinguished from a
verified publication and can be retried. Large sites verify in batches of at
most 40 paths to avoid monopolizing the existing public request quota.

The release proof is not a permanent guarantee of network availability or of
custom-domain DNS/TLS. It verifies the engine-hosted public routing at the time
of the check. Browser/device validation is separate. Real owner records are
never used as QA fixtures, and payment processing remains disabled. No arbitrary
custom executable code is run by backend QA.
