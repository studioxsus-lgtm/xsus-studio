# XSUS Web V16.4 — Advanced Backend & API Generation

The V16.3 fixed-arity numeric compiler now supports real server-owned computed
collection fields: min(a, b), max(a, b), abs(a), round(a), ceil(a), floor(a).
Declarations work in SQ/EN/FR, including nested expressions, constants and
dependencies on earlier or later computed fields (evaluated topologically).
Existing collection endpoints, access checks, transactional writes, reports
and durable storage remain authoritative. No extra service, SQL execution,
arbitrary code, online payments or new public API for private data.

Example:
```
Create a professional website for a materials workshop.
## Pages: 2
### Home
### Requests
## Functional logic
- Create a private data collection called Material requests.
- Record Quantity as a required whole number from one to one hundred.
- Record Rate as a required decimal number from one to fifty.
- Record Fee as a required decimal number from zero to fifty.
- Record Budget as a required decimal number from one to 5000.
- Limit the collection to thirty records.
- Calculate Billable using the formula min(Quantity, 12).
- Calculate Total using the formula round(max(1, abs(Billable * Rate - Fee)) + ceil(Fee / 3) - floor(Fee / 3)).
- Accept only if Total <= Budget.
- Create an owner report called Approved total by summing Total for approved records.
- Manage the collection on the Requests page.
```

All extended expressions and their dependencies require proof of finite
intermediates within ±1e12 across declared numeric field ranges. Reject
possible zero divisors, unknown or optional fields, cycles, unknown functions,
invalid arities and dynamic lookup dependencies without proved bounds.
The existing legacy arithmetic remains unchanged; functions are not accepted
inside the direct conditional branch grammar. Use a separate computed field
for the function and then reference it in a condition. Fixed numeric function
names are shared across languages; in SQ/FR use a comma followed by a space
between arguments to distinguish it from decimal commas.

The owner form exposes only input fields; the server computes and saves the
derived outputs and applies guards before writing. Forged computed values,
invalid ranges, unauthenticated access, cross-account reads, stale mutations
and disallowed fields are rejected. Private reports continue using persisted
server outputs and never expose private records in public markup.

Verification: `node --test tests/v16-backend-generation.test.mjs` tests 360
independent numeric vectors plus invalid input/forgery, malformed contracts,
authenticated HTTP CRUD, approval, report calls, persistence, isolation and
publication withdrawal on a disposable runtime. The Chromium owner-panel
pilot uses the actual main UI and loopback HTTP:
`XSUS_MAIN_DIR=/path/to/main node tests/v16-backend-browser-pilot.mjs`.
