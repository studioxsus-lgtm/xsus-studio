# V8.8 Advanced Administration Dashboard

The authenticated owner operations GET and mutation response contains a read-only
`administration` v1 summary calculated from the exact returned operations revision.
No new database, write action, credential, or public endpoint is introduced.

- Action center: unread messages, pending and past-pending bookings, order review and
  fulfillment, zero and low stock (overlapping categories), drafts, outstanding and
  overdue internal billing, void reconciliation, and due CRM follow-ups.
- Current counts reflect the saved state, not reconstructed historical analytics.
  The timestamp and deadline comparisons use UTC. Pending past bookings are a
  subset of pending bookings; overdue documents are a subset of outstanding.
- Currency groups are separate; finalized internal gross excludes voided documents.
  Receipts, refunds and corrections include finalized/voided numbered documents;
  net is recorded receipts minus refunds and corrections. Void review is not an
  outstanding customer balance. No bank verification, payments, or fiscal revenue.
- The Studio validates the summary against the private source records and the
  revision, makes the actionable cards navigate to the corresponding existing tab
  (filtered for messages, bookings and orders), and hides the advanced snapshot
  when verification fails. EN/SQ/FR, responsive, keyboard navigable.
- No changes to visitor rendering, authorization, workflow, CRM or billing storage.
  Old engine responses remain supported, but no advanced totals are fabricated.
