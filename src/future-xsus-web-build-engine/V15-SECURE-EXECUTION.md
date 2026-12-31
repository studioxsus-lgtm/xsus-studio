# XSUS Web V15.8 – Secure Execution

## Boundaries
- Editor previews parse saved and proposed source in inert HTML templates before any live DOM or iframe is constructed. Only permitted HTML tags and inert attributes are re-created; foreign namespaces, forms, nested frames, custom elements, scripts, external URLs, source CSS markup and sensitive input types do not enter the preview.
- Every interactive preview receives a fresh nonce and opaque sandbox origin. Explicit CSP directives deny network connections, frames, objects, workers, media, manifests, form submission and unreviewed scripts. Raster images and data fonts remain supported; trusted component/program runtimes retain their original semantics. Project data is never executed as arbitrary JavaScript.
- Preview transfers and focus analysis also use inert templates. The parent validates message source, opaque origin, preview nonce and typed in-project route before handling a message.
- Public release checks reject arbitrary inline code, unknown/external links to scripts, tampered runtime bytes, duplicate scripts and a runtime linked to a page without its reviewed feature. Known generated runtime source is checked independently of the link name. Public CSP pins approved runtime bytes by SHA-256 and explicitly denies network/worker/frame access. Valid public business forms retain their existing server validation and approval.
- Owner drafts remain editable and private, even if they cannot pass publication checks. Failed checks cannot replace an existing release. No arbitrary server/process or unrestricted JavaScript execution is enabled; V15.8 hardens the supported typed execution model.

## Reproduce
From engine checkout: `node --test tests/v15-secure-execution.test.mjs`.
To test browser isolation with actual generated SQ/EN/FR source:
1. Engine checkout: `node tests/v15-secure-execution-fixtures.mjs > /tmp/xsus-secure-fixtures.json`
2. Main checkout with playwright-core and installed Chromium: `node tests/unit/xsus-web-secure-execution-pilot.mjs /tmp/xsus-secure-fixtures.json`
The test uses loopback only, with web security enabled. It verifies opaque-origin isolation, absence of untrusted active markup, no requests reaching the local trap endpoint, and actual calculation/selection results on mobile, tablet and desktop.
