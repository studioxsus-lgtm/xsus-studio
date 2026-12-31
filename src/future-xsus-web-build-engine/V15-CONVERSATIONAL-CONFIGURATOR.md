# XSUS Web V15.7 – conversational component editing
Existing V15.5 estimate components can be edited without rebuilding the website. Exact prices and the existing currency are required, plus explicit names where ambiguous. Changes are proposed, reviewed, and committed against the saved revision. Source and component identity elsewhere remain intact. No purchase, payment, or server order is submitted.

Examples:
- Change the price of option "Binding" in configurator "Print quote" on page "Prices" to 6.35 EUR.
- Ndrysho çmimin e opsionit "Kontrolli" në konfiguruesin "Oferta e servisit" në faqen "Çmimet" në 15,50 EUR.
- Modifiez le prix de l’option "Broderie" dans configurateur "Devis sur mesure" sur la page "Tarifs" à 14,35 EUR.
- Change the base price in this configurator to 20 EUR.
- Add option "Gift wrap" with price 1.25 EUR to this configurator.
- Rename option "Gift wrap" to "Gift packaging" in this configurator.
- Change selection limits in this configurator to 1 to 2 options.
- Remove option "Delivery" from this configurator.

Multiple commands can be combined with semicolons, including a coordinated named-page action. The whole request is rejected if any step is invalid. The same canonical renderer and immutable script are used with integer cents, bounds and unique labels. Currency changes, incomplete amounts, duplicate targets, out-of-range values and invalid selection limits are rejected. The server independently replays the operation against saved source and saved focus; unauthorised extra edits are rejected. Existing versions, business collections, and runtime are preserved.

Verification: node --test tests/v15-conversational-configurator.test.mjs; node tests/v15-configurator-edit-browser-pilot.mjs (Chromium; requires playwright-core and installed Chromium).
