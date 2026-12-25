# XSUS Web V4 — generated backend data collections

A structured SQ/EN/FR request defines a custom data schema and rules. The
existing XSUS Web engine validates the request and compiles source with an
immutable schema fingerprint. It does not generate arbitrary database SQL or
execute request-provided code. The existing Render disk holds owner/project
isolated records with atomic file writes, SHA-256 integrity, revision checks
and bounded idempotency receipts. No new paid database or payment integration.

Example:
```
Krijo website për aktivitet kulturor. Pa pagesa online.
Koleksion të dhënash: Regjistrimet
Fushat: Emri = tekst; Email = email; Persona = numër i plotë 1-8; Seanca = zgjedhje(Mëngjes|Pasdite)
Aksesi: kërkesa publike
Rregullat: unik Email; maksimum 30
```
English: Data collection / Fields / Access / Rules / Collection page.
French: Collection de données / Champs / Accès / Règles / Page de la collection.
Access: privat/private/privé or kërkesa publike/public requests/demandes publiques.
Optional fields use a question mark after the field name. Supported types:
text, email, date, ranged integer, ranged decimal, choice with explicit options.
Unique constraints apply to required fields (case/accent normalized strings).
Maximum is total retained records including reviewed ones, not payment or confirmed capacity.

The private owner panel uses authenticated GET and POST
`/projects/:id/collections`. Mutations include action, collectionId,
sourceRevision, expectedRevision, requestId, payload. Owner can add, edit
pending records, approve/reject pending requests, and explicitly delete.
Schema changes archive retained records rather than silently migrating them.
A private collection's schema and records are removed from public rendering.
For an explicit public-request collection, the reviewed published snapshot
injects a POST form at `/sites/:id/collect/:schemaFingerprint`. The form needs
consent and the current release ID. Server validates every field and constraint.
Public GET never lists records; successful response is an anonymized receipt.
Unpublished/stale releases cannot accept new submissions. Private preview
removes release/request tokens, disables submit and has form-action none.

Limits: 4 active schemas, 8 fields per schema, 250 records per schema, 500 per
project, 20 retained schema histories, 1000 recent request receipts, 2 MB
per-project store. No external email, online payments, arbitrary backend code
or relational joins. Exported static HTML explains that the operational form
requires the XSUS backend. No live visitor request is sent from a private preview.
