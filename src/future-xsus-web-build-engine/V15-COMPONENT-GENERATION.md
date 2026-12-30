# XSUS Web V15.5 — Interactive component synthesis

A structured brief can include an **Interactive components** section (SQ: Komponentët interaktivë; FR: Composants interactifs), up to six explicitly described components on existing declared pages. The generation contract verifies the requested titles, paths, and content against the generated sources before saving. Existing FAQ/table/contact/choice/wizard components, named visitor journeys, calculators, and business collections remain independent.

## Package configurator
Example:
```text
Create a website for a print workshop.
## Pages: 2
### Home
### Prices
## Interactive components
- Add a package configurator "Print quote" on page "Prices" with base 15 EUR, select 0 to 3 options: "Gloss paper" = 2.25; "Binding" = 4.10; "Delivery" = 7.65.
```
SQ and FR equivalents are supported. The same explicit component instruction can be used to add one to an existing page through the approval-based editor. Unknown pages, missing or conflicting data, duplicated names, unsupported currencies, invalid bounds or money are rejected or clarified. 2–8 options; base and prices must be explicitly supplied, nonnegative, at most 1,000,000 currency units, with at most two decimals. Currency EUR/USD/GBP. All arithmetic uses integer minor units.

The responsive, keyboard-accessible native checkboxes reflect selected count and total; below minimum the result is declared incomplete, unselected choices are disabled at maximum, and reset returns focus to the first option. This is a local estimate, not an order, stock change, reservation, or payment. No new backend, third-party payment service, or arbitrary script execution. Published/preview code is fixed and byte-pinned, source and behavior verification fail closed if modified. The source archive includes the same runtime; independently generated components do not share choice state.

Regression: `node --test tests/v15-component-generation.test.mjs`; browser proof: `node tests/v15-component-browser-pilot.mjs` (Chromium, isolated local runtime, private preview, exported files, temporary loopback-only publication). Production QA is separate and private unless explicitly approved.
