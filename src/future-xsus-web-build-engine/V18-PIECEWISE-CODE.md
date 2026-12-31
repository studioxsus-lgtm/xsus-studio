# XSUS Web V18.3 — Advanced Generative Code

Piecewise arithmetic can now be composed inside named multi-variable
calculators, instead of requiring a separate fixed pricing template.

- `band(x, low, high)`: quantity in [low, high], saturating at zero and
  high-low. Bounds must be fixed, strictly ordered numbers.
- `progressive(x, limit1, rate1, limit2, rate2, rate3)`: marginal rates
  over three quantity bands (0 to limit1, limit1 to limit2, and above limit2).
  Negative quantities contribute zero; bounds are strictly positive and
  increasing; fixed nonnegative rates only (no implicit currency or tax).
- `rescale(x, low, high, start, end)`: linear mapping with saturation
  at both ends; permits descending scales. Explicit fixed endpoint values.

The existing typed compiler lowers these calls to existing arithmetic,
min/max, and bounded postfix operations; no new runtime opcodes, arbitrary
JavaScript, network requests, or executable prompt text. A formula may nest
these operations, refer to named constants, and feed other named results.
Inputs must have explicit domains. The existing numerical interval proof,
dependency validation, 160-token expansion cap, source regeneration,
browser preview, and publication checks still apply. Unsupported or unsafe
expressions request clarification rather than silently falling back.

Example (EN, same structured natural-language grammar in SQ and FR):

```
Create a professional website for a materials workshop. With exactly 2 pages: Home, Prices.
Add a multi-variable calculator called Material budget.
Visitors enter Quantity as a decimal number from one to one hundred.
Visitors enter Capacity as a whole number from two to twenty.
Calculate Intermediate using the formula band(Quantity, 10, 30).
Calculate Subtotal using the formula progressive(Quantity, 10, 3, 30, 2, 1).
Calculate Allocation using the formula rescale(Capacity, 2, 20, 0, 100).
Calculate Final using the formula roundto(Subtotal + Intermediate * 0.5, 2).
Show the calculator on the Prices page.
```

At quantity 31, the subtotal is 10×3 + 20×2 + 1×1 = 71; the
intermediate quantity is 20 and the final is 81. These are local calculations,
not financial transactions. Editing a named result preserves other graph
nodes and the original source/version until a verified edit is saved.

Tests: `node --test tests/v18-piecewise-code.test.mjs`.
Browser/export/publication proof (loopback only):
`XSUS_MAIN_DIR=/path/to/main node tests/v18-piecewise-code-browser-pilot.mjs`.
The pilot uses actual generated source, independent expected results at
threshold boundaries, three viewports, archive export, private source save,
local publication and withdrawal, and main preview artifact parity.
