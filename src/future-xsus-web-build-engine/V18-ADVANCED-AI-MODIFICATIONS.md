# XSUS Web V18.6 — Advanced AI Modifications

One natural-language, approved application edit can now change a generated
calculator's formula and input bounds together with named component and
directory definitions on other pages. It supports the existing typed table,
FAQ, choice, guide, configurator and filter edits within one coordinated
transaction, in SQ/EN/FR. Explicit quoted page scopes disambiguate repeated
component names; a conflicting or missing scope, invalid formula, unknown
row or question, or unsupported change rejects the complete batch.

Example:

    In tool "Estimate", change formula of "Total" to "Base + band(Units, 2, 10)" and set range of "Units" to 1..50;
    On page "Prices", change cell "Price" in row "Workshop B" of table "Service comparison" to "20 EUR";
    On page "Prices", change the answer to question "How do I choose?" in FAQ "Service questions" to "Compare price and duration before requesting a quote.";
    On page "Prices", move entry "Service B" before entry "Service A" in list "Service directory";
    On page "Prices", change the description of entry "Service B" in list "Service directory" to "Updated preparation";
    On page "Prices", change the base price in configurator "Print quote" to 20 EUR.

No changes are saved until the authenticated source revision has been
independently replayed, validated and measured in the candidate browser,
then approved. Existing source file membership, collection schemas and
private records are unchanged, and runtime updates still obey exact
reviewed byte contracts. In this combined transaction, a change requiring
a new or removed runtime file is refused; make that change separately.
Unrelated programs, table rows, FAQ contents, directory records, and
previous saved versions remain intact. No arbitrary JavaScript, new
infrastructure, payments or automatic public publication.

Tests: `node --test tests/v18-ai-modifications.test.mjs`.
Browser pilot: `XSUS_MAIN_CHECKOUT=/path/to/main node tests/v17-application-edit-browser-pilot.mjs --v18-modifications`.
Actual client proposal verification, private candidate browser rendering,
calculation boundaries, numeric table order, FAQ exclusivity, filtered
directory values, configurator totals, preserved private data and
temporary loopback-only publication/withdrawal.
