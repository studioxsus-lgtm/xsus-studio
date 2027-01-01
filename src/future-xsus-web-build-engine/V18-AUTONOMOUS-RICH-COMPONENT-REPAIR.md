# XSUS Web V18.7 — Advanced Autonomous Testing & Repair

Repair known derived controls of the sortable comparison table and exclusive
FAQ accordion introduced in V18.5, including when those components were
modified with the coordinated V18.6 editor.

- Sortable table evidence: the canonical sortable marker or existing typed
  sorting buttons; recover column indices, scope, button type and initial
  aria-sort state. Never invent or modify a header label or row/cell value.
- FAQ evidence: an intact matching accordion name on at least one entry.
  Repair only missing or damaged mechanically generated group attributes.
  Ordinary FAQ and ambiguous groups are not converted. Preserve questions
  and answers.
- Revalidate the exact canonical component definition and known runtime.
  Reject arbitrary attributes, scripts, ambiguous definitions and forged
  repair evidence. No automatic rewriting of business rules or private data.
- Regenerate and replay the exact repair on the server, verify the client
  contract, check the candidate backend, and require a proposal quality
  receipt before accepting. A failed candidate leaves the saved source intact.
- SQ/EN/FR; version history preserved; no automatic public publication,
  payments, external model, or infrastructure changes.

Focused tests: `node --test tests/v18-autonomous-repair.test.mjs`.
Browser pilot: `XSUS_MAIN_CHECKOUT=/path/to/main node tests/v18-autonomous-repair-browser-pilot.mjs`.
The pilot uses isolated private records, loopback-only publications, three
viewports, and verifies deletion of its temporary public releases.
