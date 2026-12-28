# XSUS Web V11.3 — tenant isolation
- A single early authentication/authorization gate covers the recognized private
  HTTP routes before body parsing, project locking and heavy resource admission.
  Owner-only routes require the authenticated identity to own the target registry
  entry. Only the explicit collection and business portals permit delegated
  access, with the original project, source revision, role, scope and expiry
  contract. Every underlying runtime method continues to enforce its own checks,
  including revision checks inside the transaction. No credential is reused
  across requests. Foreign and nonexistent project IDs return the same 404.
- Private responses remain no-store and vary by Authorization (and Origin where
  applicable); public rendering/receipt policies are unchanged.
- Public releases and active domain mappings must agree with the completed
  project's registry owner. A mismatched publication cannot render or accept
  visitor submissions. A mismatched domain cannot render or provide route proof.
  The internal owner value is never returned by the public domain route.
- New/re-written source histories and newly created ZIP artifacts carry an
  integrity seal bound to the tenant namespace and project/artifact ID. Accidental
  file substitution across namespaces is rejected. This checksum is not encryption
  and is not a defense against an attacker with arbitrary server filesystem writes.
  Legacy unsealed records still use existing integrity checks; source history
  gains the seal on its next successful write. Backup format and verified
  recovery remain compatible; a recovered history is sealed for its new project.
- Denial diagnostics contain scope and status only, not tokens, owner IDs, project
  IDs, prompts or customer records. Production deploy requires no new services,
  databases, permissions or costs. This is logical isolation in the existing
  single server, not dedicated physical compute per customer.

Verification: two independent synthetic authenticated identities over the real
production HTTP composition, 39 foreign GET/POST route denials plus oversized
body and reverse download checks, owner positive downloads, private public-route
denials, and existing delegated scope/revocation/live publication/recovery tests.
Corrupt-owner envelopes and cross-namespace file copying are tested only on
disposable local fixtures. Production smoke uses only authorized QA projects,
anonymous/invalid credentials and positive owner access; no foreign real user
credentials or customer data.
