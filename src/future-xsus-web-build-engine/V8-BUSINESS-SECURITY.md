# XSUS Web V8.9 – Business roles and security

Owner-only administration remains the default. V6 private collection grants and
V8 business staff grants are independent. Giving a V6 role never gives access to
business records; a V8 grant never gives access to source, exports, publishing,
domains, analytics, generated collections, billing, offline money records, CRM,
customer directory, other projects or user administration.

Staff can be given one or more explicit capabilities by their project owner:
- messages: read messages and mark read; no create/delete.
- reservations: view and confirm, decline or cancel; no capacity configuration,
  new requests or deletion.
- fulfillment: view customer contact and items/quantities and confirm or fulfill
  orders; no prices, cancellation, stock override, or financial operations.
- inventory: view per-product balances and record receipts; no price, catalogue
  changes, corrections, threshold updates, or access to order/customer history.
Stock intake is a real change to inventory. No online payment processing is enabled.

A grant identifies an existing XSUS account UUID (owner supplies it), exact saved
source revision, selected duties and expiry at 00:00 UTC, at most 90 days ahead.
Existing account identity is verified on every request; granting a UUID does not
create or invite an account. No owner credentials are reused. The owner shares
the portal link themselves; no email is sent. Grant/replacement and revocation
require explicit approval and an access revision. New saved versions, including
restore of a version, invalidate earlier grants. Trashed projects are inaccessible;
restoring the same project resumes still-valid grants bound to the same source
revision. Expired and revoked users cannot read or act on subsequent requests.

Private endpoints: GET/POST /projects/{id}/business-access (owner only);
GET/POST /projects/{id}/business-portal (verified granted employee only).
Separate explicit response projections contain only permitted record fields.
All mutation actions are allowlisted; no generalized owner action forwarding.
Every request rechecks identity, membership, expiry, project status, source
revision, access revision and operational revision as appropriate. Changes,
revocations, public submissions and version saves share the per-project queue.
Staff action audit entry is committed atomically with the operation, and
idempotency is actor-bound. Audit shows account ID, scope, action, record ID,
request ID, server timestamp and revision, never message bodies, payment
references or credentials. Owner audit includes last 100 access changes and 100
successful staff mutations with older-entry counts. It is not a permanent
compliance ledger or an audit of every denied/read request.

Access state uses the existing single-instance project disk, checksummed and
project-bound; existing grants and records are not migrated. EN/SQ/FR Studio
controls live under **Users and roles → Business staff access**. The private
portal is not a login system on the generated public website.
