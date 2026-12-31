# XSUS Web V16.3: advanced generated numeric code

The original typed dependency graph now accepts six fixed-arity operations:
min(a, b), max(a, b), abs(a), round(a), ceil(a), floor(a). They are composable
and accept nested arithmetic or another derived output. The same canonical
function names work in SQ/EN/FR. In SQ/FR a decimal comma is allowed, so put
a space after a two-argument separator (e.g. min(Sasia, Kapaciteti)).
Round is to a whole number using Math.round (ties towards positive infinity);
for two decimal places use round(value * 100) / 100 with bounded operands.

Example:
Create a professional website for a ceramics workshop. With exactly 2 pages: Home, Prices.
Add a multi-variable calculator called Material estimate.
Visitors enter Quantity as a decimal number from one to one hundred.
Visitors enter Capacity as a whole number from two to twenty.
Calculate Limited using the formula min(Quantity, Capacity).
Calculate Packages using the formula ceil(Limited / 3).
Calculate Total using the formula round(Packages * 2.5).
Calculate Difference using the formula abs(Quantity - Capacity).
Calculate Whole using the formula floor(Quantity / 2).
Calculate Highest using the formula max(Total, Difference).
Show the calculator on the Prices page.

At Quantity=8.5, Capacity=12, the six outputs are 8.5, 3, 8, 3.5, 4, 8.
Values are illustrative requester-defined numeric rules, not real pricing.

- Exact operator arities, bounded input domains and conservative interval
  proof for every intermediate value. Unknown calls, raw code, wrong arity,
  missing references, unsafe ranges and potential division by zero fail closed.
- At V16.3 the extension belonged only to typed multi-output programs, not legacy
  single-result calculators or server-side collection expressions. V16.4 extends
  server collections separately (see V16-ADVANCED-BACKEND-GENERATION.md). Function
  calls in branches can be expressed through preceding derived outputs;
  existing conditional grammar is not widened.
- The source emitter creates canonical, checked JavaScript from approved
  numeric nodes. Public/private previews execute a new fixed CSP-hashed
  interpreter, not prompt code. V1/V2 runtime and existing source bytes are
  preserved; no eval, network access, new service, storage or online payment.
- Independent QA oracle and range proof evaluate the same functions. Tested
  offline exports and localhost HTTP publication; no public production QA.
- Verification: 6 isolated SQ/EN/FR sites, 36 HTTP and 18 offline browser
  views, 1,296 actual output comparisons, 72 invalid input checks and 12
  temporary routes withdrawn. Six engine/frontend artifact parity checks.
  Local test core responses are fixtures; production is verified separately.
