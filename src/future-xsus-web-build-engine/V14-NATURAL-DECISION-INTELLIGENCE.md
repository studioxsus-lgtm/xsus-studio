# XSUS Web V14.3 — conditional natural-language calculations

V14.3 extends V14.2's typed named formula graph with conditional result
nodes described in English, Albanian or French, rather than a fixed pricing
template. Both outcomes are explicit, and the result can feed subsequent
arithmetic and decisions, including conditions on prior derived results.
The existing source compiler, typed runtime, versioning and publication
verification consume the same canonical AST (single comparison v1, two
comparisons v2). No runtime or legacy exported program bytes were changed.

Example natural brief (the complete runnable design is in the fixtures):

> Create a website for a bicycle repair workshop. Two pages: Home, Prices. No online payments.
> Add a multi-variable calculator called Repair estimate.
> Visitors enter Quantity as a whole number from one to one hundred.
> Visitors enter Rate as a decimal number from one to fifty.
> Visitors enter Fee as a decimal number from zero to fifty.
> Visitors enter Days as a whole number from one to thirty.
> Calculate Base by multiplying Quantity by Rate.
> If Quantity is at least ten and Base is at least one hundred, set Discount to 10 percent of Base, otherwise set it to zero.
> If Days is more than seven or Base is less than twenty, set Surcharge to Fee, otherwise set it to zero.
> Calculate Discounted by subtracting Discount from Base.
> Calculate Total by adding Discounted to Surcharge.
> Show the calculator on the Prices page.

SQ: “Nëse Sasia është të paktën dhjetë ose Baza është të paktën njëqind,
vendos Zbritja në 20 për qind të Baza, përndryshe vendose në zero.”
FR: “Si Heures est plus de cinq et Matériaux est au moins vingt et un,
fixez Travail à Base plus dix, sinon fixez-le à Base.”

Supports at least, at most, more than, less than, equal, not equal;
AND/OR of two comparisons; named fields or derived results compared to
explicit numeric thresholds (including written numbers); numeric branches
as a declared reference, literal, percent of reference (0–100), or one
binary arithmetic operation. More operations can be composed via named nodes
(up to six results and twelve total nodes, 3–8 inputs). Mixed or more than
two comparisons in one node, unspecified else, unknowns, cycles, impossible
or provably constant conditions, identical branches, invalid bounds and
potentially unsafe numeric ranges require clarification. The interval proof
of direct integer and decimal domains checks both decision branches; for
derived correlated values it is conservative, not a proof of reachability.
Even a guard does not license uncertain division by zero in a branch.
Currency, unit conversions, taxes, hidden costs and online payments are
not invented. This is a bounded compositional compiler, not arbitrary
JavaScript or a general language model.

Verification:
- `node --test tests/v14-natural-decision-intelligence.test.mjs tests/v14-natural-formula-intelligence.test.mjs`
- `node tests/v14-natural-decision-browser-pilot.mjs`: three distinct locale
  graphs; independent expected outcomes, six vectors each, valid/invalid
  inputs, two pages, three screens, real isolated HTTP runtime and exported
  JS, withdrawal after loopback publication.
- Engine regression and HTTP/DOM suite.
