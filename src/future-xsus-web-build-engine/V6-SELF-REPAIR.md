# XSUS Web V6: self-repair and backend retest

The existing **Check and propose repairs** action now checks generated backend
contracts before and after the precise source repair. It uses the same isolated
runtime checks as V6 automatic testing, on two separate disposable stores. The
backend result identifies the saved source revision and distinguishes the
unsaved candidate from the saved website.

- The repair planner restores a damaged collection declaration or collection ID
  only from a prior saved canonical block on the same page. For an ID repair,
  all other bytes (including the entire declaration) must match. A valid newer
  declaration is never reverted, missing business rules are never invented, and
  ambiguous or completely removed blocks are not recreated.
- The authenticated server independently reconstructs the exact proposed bytes
  from the saved source/history. It runs the isolated test suite on the exact
  original and candidate before issuing a repair proposal. The candidate must
  have a valid backend with at least one collection and no failed or
  inconclusive test; unavailable and inapplicable scenarios are never reported
  as successful tests. If the static source is already clean but the backend
  cannot be verified, the repair action returns a clarification instead of
  claiming the project is healthy.
- Generated backend retest includes the applicable relationship, business
  guard, approval, capacity, workflow, isolated account/role, private data,
  public form and persistent-storage scenarios. It does not execute arbitrary
  generated JavaScript or contact external services.
- Test records, grants and releases are synthetic and are destroyed with the
  isolated temporary store. Production records, stock, grant configuration
  and releases are not changed by diagnosis or proposal creation.
- The existing proposal receipt binds the proposed bytes to the project,
  owner and saved revision. Browser quality verification and explicit owner
  acceptance remain necessary to save the repair. Existing grants are valid
  only for their authorized source revision and must be renewed after any new
  saved source version. No role is silently regranted.
- A repair is not a migration or a production database recovery. If no exact
  evidence exists, tests fail, or test data cannot exercise required rules,
  the engine refuses an automatic repair and reports the failing check.
  No online payments are enabled. Publication verification remains separate.

The authenticated HTTP regression demonstrates a corrupted workflow collection
ID, isolated pre/post testing, exact-byte repair, denied stale and forged
proposals, retained private records, subsequent real stock reservation and
dispatch creation. The impossible-rule regression verifies that even a
source-level repair cannot bypass inconclusive runtime checks.
