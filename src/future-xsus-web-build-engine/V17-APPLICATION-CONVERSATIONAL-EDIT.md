# XSUS Web V17.8 — coordinated conversational application edits

Previously generated-program edits and coordinated page edits were separate
proposal families. Now they can be requested together in SQ/EN/FR. Example:

In tool "Quote", change formula of "Total" to "Base + 12" and set range of
"Units" to 1..50; On page "Prices", add a section "Notice": "Updated estimate";
On page "Prices", change the base price in configurator "Print quote" to 20 EUR.

For Albanian use: Në mjetin "Oferta", ndrysho formulën e "Totali" në "Baza + 12";
Në faqen "Çmimet", shto seksionin "Njoftim": "Oferta e përditësuar".

The program compiler validates all requested program graphs and transfers
together. Explicitly scoped page commands then use the existing page compiler
for static content, supported page style and configurator edits. Both orders
of these independent actions are supported; page commands retain their order.
At most eight operations. Unsupported, ambiguous, unscoped or invalid steps
fail the whole request. No guessed migrations or external actions. Earlier
versions, unrelated programs, private collection contracts and records remain
unchanged. No automatic publication or payments.

The backend independently replays both stages from the authoritative revision,
requires the candidate QA and receipt, then saves one revision only on approval.
The frontend reconstructs the isolated program candidate from actual changed
blocks, verifies canonical JS, checks the page scope, and presents the combined
changed/preserved pages with exact program domain differences. Saved focus is
cleared to avoid accidentally applying later unnamed actions to the wrong tool.
No change is saved during proposal preparation or browser checks.

Test: node --test tests/v17-application-edit.test.mjs.
Browser pilot: XSUS_MAIN_CHECKOUT=/path/to/main node
tests/v17-application-edit-browser-pilot.mjs. Tests use actual program and
configurator control values, candidate private browser previews, saved source,
historical revision, private record persistence and local no-index visitor
release/withdrawal. No public production QA release.
