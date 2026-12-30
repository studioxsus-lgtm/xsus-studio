# XSUS Web V15.4 — Backend Generation

V15.4 adds grouped, named, read-only reports with generated owner-only API
contracts and compound server-side formulas from multilingual natural briefs.
The existing durable, authenticated collection store and verified V15.3
arithmetic compiler are reused. Existing V6–V15.3 source identities remain
unchanged when reports are not requested. No new database, service, external
I/O, online payments, arbitrary SQL or user-supplied executable code.

Example (fictional amounts supplied in the prompt):
```
Create a professional website for a print workshop.
## Pages: 2
### Home
### Requests
## Functional logic
- Create a private data collection called Print requests.
- Record Code as required text.
- Record Method as a required choice between "Pickup" and "Delivery".
- Record Quantity as a required whole number from one to one hundred.
- Record Rate as a required decimal number from one to fifty.
- Record Fee as a required decimal number from zero to fifty.
- Record Budget as a required decimal number from one to 5000.
- Make Code unique.
- Limit the collection to thirty records.
- Use constant Factor = 0.9.
- Calculate Total using the formula (Quantity * Rate + Fee) * Factor.
- Accept only if Total <= Budget.
- Create an owner report called Approved totals by summing Total for approved records grouped by Method.
- Create an owner report called Average approved by averaging Total for approved records.
- Create an owner report called Pending count by counting pending records.
- Manage the collection on the Requests page.
```

SQ: `Llogarit Totali me formulën (Sasia * Tarifa + Transporti) * Norma`,
`Krijo raport privat me emrin Totale të miratuara duke mbledhur Totali për
regjistrat e miratuar të grupuar sipas Mënyra`.
FR: `Calculez Total avec la formule (Quantité * Tarif + Frais) * Coefficient`,
`Créez un rapport privé nommé Totaux approuvés en additionnant Total pour
les dossiers approuvés regroupés par Mode`.

- Formulas are compiled to bounded numeric ASTs; server computes and validates
  totals before any write, rejects supplied computed values and unsafe
  operations, and preserves existing optimistic revision/transaction rules.
- Up to three named reports per explicitly private collection. Operators are
  count, sum, average, minimum and maximum. Each report fixes a record status
  (pending/approved/rejected/cancelled/all) at generation. Numeric operands
  must be required numeric, computed or authoritative lookup fields; optional
  grouping uses a required finite choice field only. Empty sums and counts
  are zero; averages/min/max over empty groups are null. Values are estimates
  or record summaries, not audited financial statements.
- Exact generated report definitions are part of the schema fingerprint; report
  values are computed from persisted rows on each owner GET/mutation, never
  inserted in public HTML, saved browser code or member portal. Archived
  schemas retain records but cannot be queried by the report route. Report
  settings cannot be overridden by client-supplied SQL or parameters.
- Owner-only API:
  `GET /projects/:projectId/collections/:collectionId/reports/:reportId`.
  Response contains exact report definition, rows (group/count/value), source
  revision and collection revision; no raw records, credentials, or public
  access. Existing owner tenant check, rate limit, CORS and no-store apply.
  Non-GET, anonymous, other-account and unconfigured reports are denied.
- In XSUS Web, **Data collections → Server reports → Run server report** calls
  the actual generated route and compares the response against the current
  authorized collection data; it rejects stale/forged results. Record
  approval and review update the report without reloading or editing code.
- Isolated automatic backend QA validates the report against independent
  record summaries, checks owner restrictions, and verifies that the private
  collection and report schema are absent from public markup.

Run `node --test tests/v15-backend-generation.test.mjs` for multilingual
compilation, invalid requests, real authenticated loopback HTTP, update/approval,
forged field and cross-account rejection, private publication and recovery.
The Chromium pilot uses the actual main-branch owner UI and loopback engine:
`XSUS_MAIN_DIR=/path/to/main node tests/v15-backend-browser-pilot.mjs`.
No production test data is published by this pilot.
