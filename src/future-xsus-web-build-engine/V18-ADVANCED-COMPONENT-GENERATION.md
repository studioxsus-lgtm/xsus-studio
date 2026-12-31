# XSUS Web V18.5 — Advanced Component Generation

Generate functional components directly from an explicit SQ/EN/FR request,
rather than adding them as static content and enabling interactions in a
second edit. The compiler builds a canonical sortable comparison table with
2–5 columns and up to 20 exact rows; names, numeric values and labels are
supplied by the owner. Every header is a keyboard-accessible sort button,
with stable ascending/descending order, numeric comparison for consistent
units, and an accessible sort state. The fixed, reviewed sorter is linked
exactly once per page.

An accordion FAQ supports 2–12 explicit question/answer pairs, with only
one question expanded at a time using accessible native disclosure controls.
It does not require JavaScript. Independent tables, FAQs, configurators and
business collections may coexist. No keyword-generated placeholder content,
arbitrary scripts, external data calls, payments or fabricated prices.

Example:

    Add a sortable comparison table "Plans" on page "Prices" with columns "Plan", "Days", "Price"; rows: ("Basic", "2", "25 EUR"), ("Plus", "5", "50 EUR").
    Add an accordion FAQ "Questions" on page "Prices" with questions: "How do I choose?" answered by "Compare the rows."; "Is payment required?" answered by "No."

Equivalent Albanian and French phrases and author-led variants are supported.
Quoted values may contain punctuation; malformed rows, missing answers,
duplicate column or question labels, unknown target pages and inconsistent
requirements request clarification. Existing standard table and FAQ syntax
is unchanged.

The same bounded instructions can add components through an approved AI
proposal without changing unrelated pages or private collection data.
The main UI authorizes a newly added sorter only if the byte-pinned script
is linked to an actual newly added sortable table on a declared path. It
rejects modified or unrelated scripts. Actual generated markup, approved
edits, archive source, sandbox previews and published output retain the
existing security contracts.

Verification: `node --test tests/v18-rich-components.test.mjs`,
`node tests/v18-rich-components-browser-pilot.mjs` (real Chromium, private
preview, real loopback visitor publication and offline exports; no public
production QA publication).
