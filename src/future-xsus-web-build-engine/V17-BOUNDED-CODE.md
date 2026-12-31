# XSUS Web V17.3 — compositional, bounded code generation

Higher-level numeric expressions now compose into original, typed
multi-output calculator code without changing any runtime hash or widening
the accepted executable JavaScript. The compiler lowers six new operations
into the existing validated postfix instructions:
- clamp(x, low, high): constrain a value to explicit ordered limits;
- roundto(x, digits): round to 0–4 decimal places using Math.round semantics;
- stepceil(x, step) / stepfloor(x, step): round up/down to a specified unit;
- remainder(x, step): x - floor(x / step) * step, for a positive step;
- spread(x, y, z): maximum minus minimum of three values.

Bounds, places and steps must be explicit literals (or validated named
constants); finite positive steps are 0.000001–1e9. The operations compose
with one another, previous outputs, existing operators and V16.3 math calls.
Use a space after commas between arguments (decimal comma is supported in
SQ/FR). Every macro introduces an existing numeric opcode, so the existing
conservative typed interval proof checks all input bounds and intermediates.
Zero division, overflow, inverted bounds, nonliteral parameters, invalid
arity, unsupported code, and oversized expansions fail before core execution.
Nested expansion is bounded to 160 postfix tokens. Floating-point arithmetic
uses the existing JavaScript number/display contract; this is not an exact
financial decimal engine or automatic invoice/payment processing.

Example (each line an independent instruction):

```
Create a professional website for a precision cutting workshop. With exactly 2 pages: Home, Prices.
Add a multi-variable calculator called Cutting plan.
Visitors enter Quantity as a decimal number from one to one hundred.
Visitors enter Capacity as a whole number from two to twenty.
Calculate Limited using the formula clamp(Quantity, 2, 20).
Calculate Rounded using the formula roundto(Quantity / Capacity, 2).
Calculate Packed using the formula stepceil(Quantity, 2.5).
Calculate Whole using the formula stepfloor(Quantity, 2.5).
Calculate Remainder using the formula remainder(Quantity, 3).
Calculate Spread using the formula spread(Quantity, Capacity, Limited).
Show the calculator on the Prices page.
```

At quantity 8.5 and capacity 12, the six results are 8.5, 0.71, 10, 7.5,
2.5, 3.5. The same canonical operations work in SQ/EN/FR. Only typed
interactive program generation and program formula edits opt in. Legacy
single-result calculators and server collection formulas do not gain these
macros. Lowering uses the already reviewed local/public/preview execution
boundary, not a new model or unrestricted program execution. No new services,
permissions, external calls, public QA or online payments.

## Verification
```sh
node --test tests/v17-bounded-code.test.mjs
XSUS_MAIN_DIR=/path/to/main node tests/v17-bounded-code-browser-pilot.mjs
node scripts/run-regression.mjs
node --test tests/browser/*.test.mjs
```
Six HTTP and offline Chromium projects (36 public-loopback views, 18 offline
views, 1,296 actual output comparisons, 72 invalid inputs, 6 UI/source parity
checks, 12 withdrawn loopback routes). Fixtures control only upstream core
transport / identity; real compiler, storage, gateway, generated JS and
browser run. Production verification is separate.
