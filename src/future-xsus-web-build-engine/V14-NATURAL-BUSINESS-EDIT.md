# XSUS Web V14.7 — Natural business logic revisions

A saved bounded calculator can be revised with full natural arithmetic and
conditional instructions in SQ, EN and FR. Example:
`In tool "Repair estimate", if Quantity is at least 15 and Base is at least 100, set Discount to 20 percent of Base, otherwise set it to zero.`
An exact existing threshold can also be modified without touching the other
predicates or either branch: `In tool "Repair estimate", change threshold of
Quantity in Discount to 15.`
Multiple named output revisions separated by semicolons are atomic; precise
saved tool titles and existing output names are required. Follow-up rules can
use the saved tool focus. The entire graph is checked for dependencies,
cycles, safe intervals and both branches, and outgoing transfers must still
fit the original receiving domain. Unknown, incomplete, duplicate, unsafe or
unchanged rules are rejected. No raw JS input is accepted.

This changes **calculator logic**, not the schema or historical monetary values
in server-side collections. All collection contracts and records, including
stock allocations and linked workflow records, stay unchanged. No automatic
schema migration, payments, publication or external actions are authorized.
Existing users review a revision-bound proposal and quality receipt before
saving; earlier versions remain intact. The same canonical compiler and
independent server replay are used for production and export.

Verification: unit and persistent-runtime tests plus Chromium on three device
widths, old and new exports and loopback publication. No public production QA
publication is needed.
