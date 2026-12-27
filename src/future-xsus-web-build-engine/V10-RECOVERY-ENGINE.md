# XSUS Web V10.6 — Recovery Engine

Recovery is deliberately non-destructive. An authenticated owner selects a server-side backup, verifies its exact backup index revision/ID/SHA-256 and explicitly approves creating a **new private project**. It is not an in-place rollback.

- Reuses the V10.5 bounded gzip archive, verifying every section, the manifest and original archive.
- Restores the original source archive, exact retained history/journal, operations (including historical order, inventory and offline billing records), private collections and media to a new project ID. The original, including newer records, is untouched.
- Each store is read back and checked against the exact archived state; registry completion is the visibility boundary. A failed operation is not openable and cleans newly allocated files where possible. An interrupted runtime cannot expose a partial project.
- Ownership remains the requesting account. Existing collaborator grants, publication state/payload, domains, analytics and backup schedules are intentionally not activated. Reconfigure permissions and review business records before any separate publication. A recovered copy is not a second live business.
- One recovery per server backup ID: a retry returns the prior completed copy, without duplicate project creation or overwriting its later edits. Trashed recovery copies must be restored through project management before reusing them.
- No payment activation, emails, DNS changes, publication or new paid infrastructure. Free disk and existing quotas are checked before recovery.
- This phase recovers verified server-held backups; importing downloaded archives after total disk loss needs a separately authenticated and validated import workflow.

API: POST /projects/:id/backups with exact JSON keys `action:"recover", expectedRevision, backupId, sha256, approved:true`. Returns a new private project identity, snapshot summary, replay flag, and publicationAuthorized:false. The UI presents a link to the new copy.
