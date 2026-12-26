# XSUS Web V6: automatic backend testing

The owner can run **Data collections → Automatic backend tests → Run automatic tests** for the exact saved revision. This complements the existing browser quality check on mobile/tablet/desktop; it does not replace browser testing, execute arbitrary user JavaScript, or assert universal functional correctness.

The owner-only POST `/projects/:id/collection-tests` accepts only `{sourceRevision}`, checks the exact saved revision before and after the test, and runs an in-process instance of the same persistent runtime on a disposable directory with synthetic verified identities and synthetic records. No production collection, project, authorization, catalog, publication or version is changed. No real login, external model/network, domain setup, HTTP listener or public release is created. The renderer is tested using a local isolated publication object, never attached to a production project.

Coverage is derived from the exact declared contracts, not hardcoded business categories:
- Valid creation, unknown/forged fields, reference validity, unique values, stale revision, approval and request replay.
- Approval-triggered workflow mappings, pending generated rows, manual successor creation/edit rejection, and linked page stage transitions.
- Stock/slot balances independently summed from approved rows, feasible over-allocation rejection including a workflow-created order, and release on cancellation where unlinked.
- Anonymous and foreign owner access, ungranted member, restricted employee scope and revocation, client-only rows where eligible.
- Public form validation and private-data exclusion, actual isolated persistence and reopening.

Typed candidates are bounded (at most 128 vectors per schema), with normalized values and expected workflow payload obtained from the declared contract. This is contract and runtime replay, not an independent mathematical or business-requirement oracle. If the engine cannot derive a satisfying candidate, the positive case is inconclusive; scenarios not supported by the actual schema (for example client access to a reference-only table or cancellation with downstream references) are labeled not applicable. Any failed case is never converted into a pass. Invalid source fails early. No data collection means not applicable. Reports contain only safe case codes, collection labels/paths and counts; no synthetic records or actual values are returned. The UI validates revision, result shape, counts and isolation flags. QA is single-flight, with at most 4 declared collections, 64 files/16 pages and 4 MB copied source; larger sources are inconclusive, not passed.

Tests use exact SQ/EN/FR workflow and capacity fixtures, independent actual HTTP authentication, two repeat runs with unchanged owner records and publication, impossible guards, corrupted source and stale versions. Fixed known HTTP test teardown ordering (close server and flush traffic before removing temporary directories) to remove a race that previously caused ENOTEMPTY during Node 22 CI.
