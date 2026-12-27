# XSUS Web V8 — Production Verification (Phase 12)

## Scope
V8's twelve phases build on V6's functional website generation and V7's visual design system. This phase adds a mandatory connected lifecycle test to the existing engine regression suite, including the Render build command. No source-generation, owner UI, role, payment or hosting configuration changes are required by the gate. The main UI remains v118. Online payments, fiscal issuance, external email/push, and background timers remain inactive.

## Reproducible release gate
`node --test --test-concurrency=2 tests/v8-production-lifecycle.test.mjs`

Three isolated full workflows in English, Albanian and French run the actual persistent HTTP runtime, real generator and local-only visitor publication; the core transport is an explicit test fixture, and Date is controlled only within the node:test process. These are not external-core or live visitor tests.

Each run verifies:
1. Natural business goals produce actual contact, reservation, order and stock routes with no online payments.
2. Publication requires approval, pins source/operations revisions, verifies exact HEAD release identity for all 4 pages; previews cannot submit.
3. Visitor contact, booking and €24.20 order are accepted once; duplicate order replay does not duplicate stock reservation. Product available 10 → 8, reserved 2, physical 10.
4. Booking uses Europe/Tirane, local 15:00 → 14:00 UTC, capacity 4; 3-person confirmation rejects an additional 2; closed hours are rejected, cancellation restores capacity.
5. Scoped staff can confirm, fulfill and read, only after an explicit grant; finance, CRM, editor, and automation configuration denied. No owner-only projections leak; revocation blocks subsequent requests.
6. Confirmed order produces €24.20 private internal bill (€20.00 net, €4.20 tax, explicit 21% test rate); no fiscal invoice is issued.
7. Offline test receipts €10 + €14.20 settle it; €4.20 test refund reopens balance exactly. No money moves.
8. Explicit CRM links connect the same contact, booking, order and bill; dashboard reconciles outstanding and overdue balance, inventory and status.
9. UTC 00:00 on the due date creates CRM follow-up only after evaluation, not billing overdue; the following day creates one invoice overdue task. GET alone does not queue tasks. A €4.20 offline test settlement closes that exact task and dashboard balance without duplicate.
10. AI business editor proposes the exact named product threshold, rejects stale operations revision, applies only the new approved receipt, preserves stock/price; reschedules follow-up and closes its task. No general arbitrary code or business-operation execution.
11. Fulfillment consumes reserved stock, another cancellation restores reserved quantities, remaining task queue reconciles. Exact saved source files remain identical. Restart restores all domain records.
12. Public pages contain no billing/customer/CRM/receipt/staff/editor private records, and all routes return 404 after withdrawal. No public project outside the isolated localhost test is created by the gate.

## Results at V8.12 verification
- Engine: 1,808 passed, 0 failed on Node 24.
- Main platform: 3,175 passed, 1 existing skipped, 0 failed.
- HTTP/DOM: 59 passed, 0 failed.
- Chromium: 45 measured EN/SQ/FR device views from the existing V8 commerce, booking, staff portal, automation and business editor pilots (each 9), plus interactive behavior and persistence.
- Separate authenticated production Studio generated one private QA project with the real connected generator; 15/15 page/device previews passed. No public visitor record is asserted from that private preview.
- Real payment processing, background timer, full accessibility certification, arbitrary language understanding, fiscal e-invoicing, and positive staff access with a real second production user are not certified.

## Operational procedure
Run the three suites and five browser pilots on the reviewed commits. Publish the release gate only with tests green. Verify the exact Render deploy becomes live and health/ready endpoints return 200. For an explicitly approved temporary production visitor test, use only a clearly labelled synthetic project, disable indexing and online payments, check the public route release ID, verify the same private records via authenticated owner workspace, then unpublish and check 404. Never publish an actual customer's project for QA. Keep isolated positive staff tests distinct from live authorization denial.
