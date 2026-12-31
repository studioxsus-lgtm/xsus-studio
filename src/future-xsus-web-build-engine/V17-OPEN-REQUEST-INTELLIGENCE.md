# XSUS Web V17.1 — open-request intelligence

Extends the V16.1 scenario contract to natural third-person requirements
in EN, SQ and FR. Users no longer need to express every supported operation
as a separate "As a visitor..." statement. A paragraph or a compound
requirement can contain multiple explicitly named actions.

Example:
```
Create a professional website for a maritime instrument repair laboratory.
With exactly 4 pages: Home, Estimates, Visits, Instruments.
Visitors should be able to request a quote on page "Estimates" and request
a consultation on page "Visits" and browse the products and prices on page
"Instruments".
The owner needs to review quote requests and confirm booking requests and
manage inventory.
Customers should not be able to submit an order request.
No online payments.
```

Use a single line per compound sentence (the example is wrapped for
readability). SQ supports third-person verbs after "duhet të kenë mundësi
të"; FR supports "devraient pouvoir" and "souhaite". The controlled
normalization is not unrestricted linguistic understanding, and does not
introduce a new language model or a new role system.

Every action is bound to the existing typed scenario compiler and the
owner-only coverage contract. Each named program, component, collection or
report must be defined and bound uniquely. The original source-coverage
gate still runs before archive creation and on later publication. Literal
labeled text and quoted titles are not turned into instructions.
Ambiguous shared page scopes, unsupported actors or actions, alternatives,
conflicting grants and denials, duplicate requirements and owner-only
stories lacking their visitor counterpart stop before core execution.
No new public workflows, external messages, payments or arbitrary code
are enabled by assumption.

## Verification

- 51 new focused tests across EN, SQ and FR; previous V16 scenarios remain
  compatible.
- Local HTTP & Chromium: 6 generated private-owner projects, 42 scenario
  requirements, 72 page/device views, 288 independent browser checks, 48
  server controls, 24 withdrawn loopback routes. Only upstream transport
  and test identity are fixtures; actual generation, storage, server/API,
  browser and publication lifecycle are exercised.
- Production uses the existing independently hosted Web Build Engine and
  unchanged public Studio UI; no paid services or new infrastructure.

```sh
node --test tests/v17-open-narrative.test.mjs
node tests/v17-open-narrative-browser-pilot.mjs
node scripts/run-regression.mjs
node --test tests/browser/*.test.mjs
```
