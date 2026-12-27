# XSUS Web V8 · Phase 2 — Advanced E-Commerce

The existing published catalogue and owner-approved offline request flow now
use one accessible, interactive cart on each enabled catalogue page:
- Product search/categories retain selections; plus/minus and direct quantity
  entry share the same fields, including products hidden by a filter.
- A separate basket lists selected products, quantities and line subtotals,
  supports individual removal and clear-all, and shows product/unit counts.
- Empty, invalid, mixed-currency, more than 20 distinct products, and more
  than 100 units block request submission in the browser. The service still
  enforces the same limits, current stock, price/offer snapshot, idempotency
  and owner-confirmed order transitions under the existing atomic store.
- The localized submission receipt includes approved product names, quantities
  and line totals without customer name, email, product internal IDs or
  request tokens.
- Private preview uses the same cart but cannot submit even if quantities and
  contact details are entered. No payment, tax calculation, delivery charge,
  external integration or shared/cross-page cart is introduced. The subtotal
  is explicitly product-only. No browser storage or third-party calls.
- Without JS, the original quantity fields and server-validated order request
  remain available; the enhanced controls are hidden until mounted.

Languages EN/SQ/FR; existing V6/V7 source, customer privacy, accessibility,
CSP script hashes, merchant opt-in and approval gates are retained.

Verification: existing engine tests, new DOM tests for the five cart scenarios
(including negative inputs, filter preservation, clear/remove, and preview
locking), and an optional independent actual Chromium pilot on disposable
localhost HTTP releases. The pilot creates three projects, validates 390,
768 and 1280px, actually submits a fixture order for EUR 28 in each language,
verifies both stocks, cancels and verifies restoration, then unpublishes.
It uses only a reviewed fixture for the upstream core transport, never live
customer records or payment information.
