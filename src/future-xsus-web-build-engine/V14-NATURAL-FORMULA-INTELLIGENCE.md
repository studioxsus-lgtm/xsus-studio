# XSUS Web V14.2 — natural multi-variable calculation graphs

The shared admission/generation parser now recognizes explicit ordinary
English, Albanian and French multi-variable calculator requests. It lowers
named bounded numeric fields and named chained arithmetic results into the
existing validated numeric program graph, not sector templates or executable
prompt text. The exact graph is stored and exported with the website's existing
versioning, browser checks, source integrity and publication gate. No new
dependencies or infrastructure are needed.

Example (EN, arbitrary names and rates supplied by owner):

> Create a website for a painting workshop. Two pages: Home, Prices. No online payments.
> Add a multi-variable calculator called Paint estimate.
> Visitors enter Width as a decimal number from one to twenty.
> Visitors enter Height as a decimal number from one to ten.
> Visitors enter Coverage as a decimal number from one to fifteen.
> Visitors enter Rate as a decimal number from two to fifty.
> Calculate Total by multiplying Litres by Rate.
> Calculate Area by multiplying Width by Height.
> Calculate Litres by dividing Area by Coverage.
> Show the calculator on the Prices page.

Result for 4, 3, 2 and 5: Area 12, Litres 6, Total 30. Result
declarations can be out of order: dependency validation sorts them for
execution. SQ: “Shto një kalkulator me disa variabla me emrin Oferta”,
“Klientët vendosin Sasia si numër i plotë nga një deri në njëqind”,
“Llogarit Materiali duke shumëzuar Sasia me Tarifa”. FR:
“Ajoutez un calculateur à plusieurs variables nommé Devis”,
“Les clients saisissent Tissu comme nombre décimal de un à trente”,
“Calculez Matériaux en multipliant Tissu par Prix”. See the fixtures for
complete multilingual examples spanning different domains and operations.

Constraints: 3–8 fields, 2–6 results, at most 12 nodes in total; each input
has explicit integer or decimal bounds; operands are exact declared names or
explicit supported numbers; each result uses addition, subtraction,
multiplication or division (chain multiple results for more complex formulas).
Every input must participate, all keys must be distinct, and unknown references
or cycles are refused. Conservative interval checking ensures all declared
input ranges keep every intermediate computation finite and within the
existing numerical limits; potentially zero divisors require clarification.
No unit conversions, rounding, taxes, unspecified business rules, arbitrary
code, online transactions or invented rates are introduced. Existing richer
structured calculator format and previous natural pricing paths remain
available. This is a bounded compositional language capability, not a
general-purpose language model.

Verification:
- `node --test tests/v14-natural-formula-intelligence.test.mjs`
- `node tests/v14-natural-formula-browser-pilot.mjs` (Chromium; verified
  runtime and downloaded source for three locales, three screen sizes, valid
  inputs and invalid-domain refusal, isolated non-indexed publication
  withdrawal, no actual public QA release).
- Existing engine regression runner and HTTP/DOM suite.
