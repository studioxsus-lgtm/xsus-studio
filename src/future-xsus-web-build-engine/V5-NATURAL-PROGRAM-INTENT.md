# XSUS Web V5 / Phase 1 — natural language estimate synthesis
An ordinary SQ/EN/FR description is parsed before the existing reviewed website planning pipeline. The user does not write fields, result declarations or formulas. A recognized visitor quantity request, explicit unit price (or visitor-entered unit rate), optional fixed fee, quantity threshold and discount are composed into a validated numeric graph, original HTML/CSS/JS and a private preview. The graph remains editable by the existing program editor, with quality receipt and revision checks. Neither the core services nor any database/payment configuration changes.

Examples:
- SQ: Krijo website për muze me 2 faqe: Kreu, Vizitat, ku vizitorët zgjedhin sa bileta duan. Çdo biletë kushton dymbëdhjetë euro. Shto pesë euro tarifë fikse. Jep 10% zbritje mbi nëntotalin për të paktën dhjetë bileta. Shfaq totalin. Vendose në faqen Vizitat. Pa pagesa online.
- EN: Create a website for a cleaning company with 2 pages: Home, Estimate. I want a price calculator where customers enter the number of hours. The price per hour is 25 euros. Add 10 euros as a fixed fee. Offer 5% discount on the subtotal for at least 8 hours. Display the total price. Place it on page Estimate. No online payments.
- FR: Créez un site professionnel pour une agence avec 2 pages : Accueil, Devis. Les clients saisissent le nombre de jours. Chaque jour coûte vingt euros. Accordez une remise de 15% pour au moins sept jours. Affichez le total. Placez la sur la page Devis. Sans paiement en ligne.

This initial bounded capability supports recognized tickets, persons, hours, days, nights, items, copies, km, square metres and kg, EUR/USD/GBP, one estimate, one fixed fee and one quantity condition. It supports explicit currency and written numbers, decimal prices and thresholds, and rejects mixed currency, inconsistent units, missing pricing, competing rates, ambiguous discount scope, unsupported additional pricing clauses and excluded interactive tools. Negative quantities/rates show undefined; fractional quantities are currently numeric estimates, not inventory or checkout quantities. It does not infer a rate, taxes, location-dependent prices, actual capacity, payment or a neural model. If the language is not recognized or conflicts with the site requirement, ask for clarification rather than pretending to implement it.

Run engine regression and DOM/HTTP tests in GitHub CI; production authenticated tests are additionally necessary to verify the real core transport and viewport.

## V5 Phase 2 — advanced conditional commercial logic

The natural-language resolver now composes one or two independently priced
quantities, with an optional fixed fee and up to two percentage adjustments.
Each adjustment can depend on one condition or two conditions joined by AND or
OR. The condition can reference either declared quantity or the calculated
subtotal, provided its currency is the same. A discount and a surcharge may
both apply; each uses the original subtotal. Two discounts require explicitly
requested stacking on that subtotal and a combined percentage at most 100%.
Ambiguous bases, undeclared inputs, inconsistent currencies, duplicate rules,
unsupported rule counts and contradictory/tautological range conditions are
rejected rather than replaced by generic output. Existing single-rate and
variable-price estimates retain their previous behavior.

Examples (ordinary SQ/EN/FR prose):

- SQ: Vizitorët zgjedhin sa bileta duan. Ata vendosin edhe numrin e personave.
  Çdo biletë kushton 12 euro. Çdo person kushton 3 euro. Shto 5 euro tarifë
  fikse. Jep 10% zbritje mbi nëntotalin për të paktën 10 bileta dhe të paktën
  5 persona. Shto 15% shtesë mbi nëntotalin për më pak se 3 bileta ose më shumë
  se 20 persona.
- EN: Visitors enter the number of hours. Each hour costs 25 euros. Give 10%
  discount on the subtotal for at least 8 hours and at most 12 hours. Add 20%
  surcharge on the subtotal for less than 2 hours or more than 12 hours.
- FR: Les clients saisissent le nombre de jours. Chaque jour coûte vingt
  euros. Accordez une remise de 10% sur le sous-total pour au moins sept jours.
  Accordez une remise de 5% sur le sous-total pour au moins 200 euros de
  sous-total. Cumulez les deux remises sur le sous-total.

These are graph-based local estimates, not checkout, tax calculation, booking,
or data collection. Arbitrary business workflows, arbitrary natural language,
compound pricing, extra predicates and payment processing are outside the
supported contract. The existing generic editor still controls permissible graph
operations; a later edit may intentionally change the underlying arithmetic.
The generated graph, export, authenticated private preview, negative/empty
input behavior, exact numeric boundaries and approved edit are regression
tested without new dependencies or infrastructure.
