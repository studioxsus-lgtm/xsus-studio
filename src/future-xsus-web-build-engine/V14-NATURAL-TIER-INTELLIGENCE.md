# XSUS Web V14 — Advanced Generative Intelligence

V14 grows the set of meaningful requirements that can be compiled to authorized typed source: understood intent, architecture, program compilation, data rules, distinctive visual composition, scoped conversational edits, testing/repair, and production verification. It keeps existing Future/Hyper contracts, Web engine independence, SQ/EN/FR, prior V6–V13 capabilities and disabled online payments. It is not unrestricted execution of user-provided code.

## V14.1 Natural tier pricing

The old V13 compiler required a line-based declaration. V14.1 now recognizes a complete prose pricing schedule before the legacy declaration parser at both HTTP admission and actual generation, with the same canonical compiler and audit/runtime. Example:

> Create a website for a bicycle workshop. Two pages: Home, Prices. No online payments. Visitors enter a whole number of hours from zero to one hundred. The first three hours cost five euros each; the next five hours cost three euros each; the remaining hours cost two euros each. Show it on the Prices page.

At 9 hours the progressive cost is 3×5 + 5×3 + 1×2 = 32 EUR. A separate flat/all-units form yields 9×2 = 18 EUR. Three languages and written numbers are supported, explicit integer/decimal bounds, supported units, nonnegative single-currency rates, and a known destination. Progressive width is cumulative; flat limits must ascend and explicitly price all units; terminal rate is mandatory. The parser lowers to V13 nodes and rejects unknown tier arithmetic, currencies, inconsistent units, bounds, contradictory modes, unsupported taxes/discounts or missing rates rather than guessing. The new form can coexist with a separately declared typed program. There is no arbitrary script generation, model training, added service, or payment processing. Scope is intentionally bounded to a single natural tier schedule; structured V13 still remains available.

### Acceptance

Run: `node --test tests/v14-natural-tier-intelligence.test.mjs`, `node tests/v14-natural-tier-browser-pilot.mjs`, engine and HTTP/DOM regression. Browser pilot uses published loopback pages and raw exported source across 3 viewports, temporary storage, a controlled upstream core fixture. Actual live UI testing must be performed separately.
