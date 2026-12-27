# XSUS Web V9.2 — Autonomous Planning

After the existing language/strategy contracts and before the first source
compiler, the engine creates a typed engineering graph. The graph enumerates
reviewed page paths and actual requested compilation stages (site,
calculators, filters, components, visitor journey, programs, collections,
business operations), with explicit predecessor dependencies and counts.
The scheduler executes the source compilers in topological order, stops on a
failed/incomplete stage and cannot execute a missing or cyclic dependency.
Stages preserve the existing compiler pipeline and section order. A journey
may legitimately add needed routes, so original planned routes and final
generated routes are recorded separately.

Linked collection schemas are ordered by their actual reference fingerprints,
including the required upstream collections for lookups and approval workflows.
Program outputs use the validated expression dependency order, and explicit
cross-page transfers require the sending tool before the receiving tool in the
plan. The completed graph is bound to the exact collection and program source
on the generated pages, not merely the requested titles. Unknown/cyclic
dependencies, invalid transfer targets, missing routes or incomplete outputs
cannot be persisted as a complete plan. No arbitrary code or external URL is
executed by the planner. Core-proposed resource and integration counts are
reported separately as proposals, not runtime-connected services.

The existing authenticated version store seals the original plan with its
actual final source digest after visual refinement. Project analysis and memory
displays the original plan, dependency order, target paths and current
source-match state, with translations EN/SQ/FR. A later source edit causes
the original plan to be labeled historical; restoring the exact original
source restores the match. Older projects have no invented plan. Plans are
private and not inserted into visitor HTML. Business configuration, payment
activation and public publication are separate and unchanged.

Verification:
- tests/engineering-plan.test.mjs: three real multilingual generation tests
  with reverse-declared referenced collections, two linked programs, computed
  order, actual route binding, graph rejection and halted execution; owner
  isolation, real HTTP/persistence and collection arithmetic, original/edited/
  restored source status, restart and V9.1 operational-stage verification.
- tests/v9-engineering-pilot.mjs: optional actual Chromium through the isolated
  HTTP engine, combined two-page websites in EN/SQ/FR, two pages per three
  viewport widths, real numeric transfer and computed outputs, private
  collection source scrubbed, noindex and withdrawn temporary releases.
  Local Future/Hyper transport is a controlled fixture; actual Render testing
  uses existing production core connections.
- Existing V6–V8 and V9.1 regression suites remain authoritative. No new
  datastore, core changes, payment activation or public QA publication.
