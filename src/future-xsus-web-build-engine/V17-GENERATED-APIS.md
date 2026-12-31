# V17.4 — generated private data APIs

Add one or more explicit declarations to a structured generation request:

    Private API "Approved quotes": collection "Print requests" | fields "Code", "Total" | status approved | sort "Total" desc | limit 2

The same grammar is localized in SQ and FR. A declaration requires a named private collection, an explicit projection of required supported fields, a status filter, sort field/direction and page size. Ambiguous, unsupported, or public declarations fail before generation. The engine verifies the collection schema and binds the API to the verified source origin; edited/removed collections cannot silently change its contract. A project may declare up to four endpoints, each with a page size of 1–25.

Owner-only authenticated GET: `/projects/:projectId/generated-apis/:key/pages/:page` (page 1–250). No query overrides, public access, arbitrary SQL, writes, credentials, or external network access. The response includes source and collection revisions, the contract, page, total, and projected rows only. A stale/removed binding fails closed. The Workspace Data collections panel independently checks the exact response against the authenticated current collection snapshot before rendering. Existing projects without declarations are unchanged. Payments remain disabled.
