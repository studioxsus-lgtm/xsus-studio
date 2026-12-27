# XSUS Web V8.11 — AI Business Editor
The private owner dashboard now interprets one supported natural-language request in EN/SQ/FR against the saved business records. This is a bounded, deterministic domain intent compiler, not a general language model. It never evaluates user code, forwards private business data to an external model, changes source or design, moves real money, or grants access.

Supported edits (exact quoted name where applicable):
- Low-stock threshold for a named catalog item (0–1,000,000).
- Booking capacity per hour (1–10,000), preserving schedule, timezone, existing reservations and the existing capacity guard.
- CRM follow-up date (exact ISO YYYY-MM-DD) for a unique existing named customer, preserving other fields and linked records.
- Enable/disable one of the seven existing internal workflow rules; keep all other rules unchanged.

A request with an unsupported or ambiguous intent is a clarification, not a partial edit. A current value already equal to the requested value is an unchanged result. The preview shows exact prior and proposed values, plus whether the related automation rule is enabled; setting a threshold does not silently enable automation. Changing a rule may create/close applicable internal tasks. There is no background timer or external alert. UTC remains the date evaluation basis.

## Contract
Authenticated owner `POST /projects/:id/operations` with existing request envelope and `action: "business.propose", payload: {prompt}`. Requires exact saved source and operations revision. Returns a small typed clarification, unchanged result, or review receipt; no write, no increment in operations revision. Review receipts are unguessable, expire after five minutes, are bounded to 500 process-local entries, and are bound to owner/project/source/operations revision. Raw prompts are not persisted. Process restart requires reanalysis.

Apply with the same project and revisions, `action: "business.apply", payload: {proposalId, approved:true}`. Server rejects caller-supplied changes, stale references, forged/expired/consumed receipts, anonymous access and staff. It resolves only the server-held operation and submits through the original serialized operations store; existing validation and atomic reconciliation remain in force. A failed or uncertain apply requires refresh and new proposal rather than blindly executing again. No mutation occurs on proposal or discard.

The new UI is feature-gated by owner snapshot `businessEditorVersion:1`. Independent browser checks verify the returned review against the actual loaded project and prior value, invalidate on revision/project change, and require explicit consent. Public and staff views do not expose editor or receipts. Existing V6 workflows and V7 visual generation remain separate.

Tests: `node --test tests/business-editor.test.mjs`; optional local Chromium pilot `node tests/v8-business-editor-pilot.mjs /path/to/main`.
