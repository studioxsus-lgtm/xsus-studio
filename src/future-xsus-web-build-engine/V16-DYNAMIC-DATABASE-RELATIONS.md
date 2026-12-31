# XSUS Web V16.5 — Dynamic database relations

V16.5 extends real owner-only reports to group by a required reference, rather
than only a predefined choice. The compiler resolves each reference to an
existing unique display field and canonical target collection, and the server
joins on immutable internal IDs within the same owner/project. It includes
approved parent records with zero matching child rows (count/sum zero; average,
minimum and maximum null). Pending or rejected parents cannot act as report
groups. The owner UI independently checks the exact response against the
authorized collections and displays the human-readable parent label. There is
no external database or arbitrary SQL, no new public API or payment function.

Example: three private collections at the Assignments page, Workshops (unique
Code), Tools (unique Code), Assignments (required references Workshop and Tool,
Hours, pair uniqueness). One workshop can use multiple tools and the same tool
can be allocated to multiple workshops. Calculate Billable with
`min(Hours, 8)`. Create an owner report called Hours by workshop by summing
Billable for approved records grouped by Workshop. Create an owner report called
Links by tool by counting approved records grouped by Tool. Equivalent SQ/FR
natural clauses are verified.

- A-X 10 hours yields 8 billable, A-Y 3, B-X 5. A total 11, B total 5;
  X has two links, Y one. Approved unused parents show 0.
- Duplicate pair, unapproved or incorrect target, forged computed value and
  cross-account access fail closed. Parent deletion with any link is denied.
- Removing A-X affects only that link: A becomes 3 and X count becomes one;
  B-X and A-Y remain, parent records remain. Removing an unused parent removes
  only that zero-count group. Report values are recalculated from persisted rows
  on each owner request and checked after reload.
- Existing V5/V14 relational constraints, workflows and private source
  publication protections remain; same maximum four collections / eight fields,
  three reports per collection. No automatic cascades, cross-project joins or
  arbitrary dynamic SQL. No schema fingerprint changes for prior projects.

Tests: `node --test tests/v16-relations.test.mjs` for tri-language contract,
negative preflight, real authenticated loopback CRUD, join aggregates, isolation,
publication withdrawal, and restart/reload. The browser pilot exercises the
actual main UI and loopback engine:
`XSUS_MAIN_DIR=/path/to/main node tests/v16-relations-browser-pilot.mjs`.
