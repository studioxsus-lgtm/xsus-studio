# V8 Phase 10 — Advanced Business Automation

The existing authenticated owner operations endpoint accepts three new actions, each requiring the existing exact project/source revision, operations revision and idempotency request ID:

- `automation.configure` payload `{rules: [...], approved: true}`: explicit opt-in, no rules default-enabled.
- `automation.evaluate` payload `{}`: evaluate current conditions using the server UTC clock.
- `automation.acknowledge` payload `{id}`: mark a task as seen; does not change underlying business data or close the task.

Rules: unread contact review, pending booking review, pending order review, confirmed order fulfillment, low inventory (configured thresholds), finalized document with overdue positive offline balance, and due CRM follow-up. The queue reconciles in the same serialized disk transaction as every successful business mutation, including public visitor submissions/checkout and scoped staff operations. Task identity persists across retries, acknowledges once, closes when resolved or disabled, and reopens with a new identity for a later matching condition. Changing a due date creates a new task if still due. All timestamps and calendar evaluations are server UTC. GET is read-only; without a new mutation or explicit evaluation, time-based conditions are not refreshed (there is no background timer).

The owner snapshot contains the separate automation projection. Staff and visitor projections never include it. Stored tasks contain IDs, rule and timestamps only, not copies of customer data. A bounded 200 active tasks and 80 recent closed tasks protect storage; exact pending backlog and omitted history are reported. The previous operational quota is unchanged, with a separate bounded allowance for automation metadata. Legacy data starts with no enabled rules and no historical task fabrication.

No email, notifications to third parties, payment processing, automatic business approval/cancellation, stock movement or fiscal issuance occurs. Existing V6 workflows and V7 visual generation remain separate and unmodified.

Owner UI: Business dashboard → Business automation. EN/SQ/FR. Enable rules explicitly, acknowledge tasks, navigate to the corresponding existing business section, or run evaluation. Acknowledgment must not imply the source record is resolved.

Verification: `node --test tests/business-automation.test.mjs` (isolated persistent store, fixed-clock due dates, HTTP public visitor transitions and real authorization denial, staff restrictions, restart, duplicate submission, bounded queue, resolved tasks).
