# XSUS Web V16.1 — role-based scenario intelligence

A business brief may use ordinary role-based user stories independent of
its industry. A story may be a sentence in the brief, a standalone line,
or a bullet in a dedicated `## User stories` / `## Historitë e përdoruesve`
/ `## Scénarios utilisateurs` block. Examples:

- As a visitor, I want to obtain a quotation so that I can plan my budget.
- As an owner, I need to review quote requests.
- As a visitor, I must not be able to submit an order request.
- Si vizitor, dua të kërkoj një konsultim.
- Si administrator, dua të miratoj kërkesat për takime.
- En tant que visiteur, je veux demander un devis.

The engine normalizes these role/action requirements into existing
business contracts, not sector templates. Explicit prohibitions remain
prohibitions. Owner stories for public capabilities need a corresponding
visitor story, so that a management request does not accidentally expose
a new public workflow. Common consultation/quotation aliases resolve
to actual request workflows. Motivations are optional, narrowly
descriptive context, not executable conditions or extra functionality.

The same language supports named stories referring to typed declarations:
`As a visitor, I want to use the configurator "Print quote" on page "Prices".`
`As a visitor, I want to use the calculator "Estimate" on page "Prices".`
`As an owner, I want to manage the private collection "Requests" on page "Requests".`
`As an owner, I want to run the private report "Approved totals" in collection "Requests".`
SQ and FR equivalents are supported. A referenced program, component,
collection or report must be fully declared, uniquely bound and supported
by the existing compiler. Unknown operations, owner restrictions,
conflicts, missing named declarations and unrecognized purposes ask for
clarification; they never become fake buttons. No payments, external
email or arbitrary code are enabled.

Initial generation verifies the exact story coverage before storing the
archive. The durable owner-only project memory remembers the normalized
stories, and recomputes coverage from canonical source on each saved
version. The UI shows per-story coverage and route in project memory,
with a clear distinction between source coverage, browser tests, owner
configuration and publication. If a later saved version loses a declared
function, publication preflight and commit reject it, preserving a
previous release. The owner can restore the required function or use a
new revised project; this phase does not automatically rewrite the
original story contract.

Verification commands:
```sh
node --test tests/v16-scenario-intelligence.test.mjs
XSUS_MAIN_DIR=/path/to/main node tests/v16-scenario-browser-pilot.mjs
node scripts/run-regression.mjs
node --test tests/browser/*.test.mjs
```

Local acceptance pilot: 12 projects (SQ/EN/FR, business, configurator,
interdependent formula and private reports), 30/30 stories, 90 rendered
page/device checks and 12 real owner coverage views using main's UI,
153 browser interactions, 48 backend controls, 30 withdrawn loopback
URLs. Mock core transport and synthetic identities only; generation,
compilation, publication, persistent memory, HTTP and Chromium are real
local execution. The focused set includes 46 tests; it exercises missing,
unauthorized and ambiguous requirements, inline story clauses,
descriptive motivation, preserved versions and publication rejection.
No production user data, paid service or online payment is used.

### Approved storage adjustment
The operator approved increasing the default per-owner physical artifact quota from 40,000,000 to 50,000,000 decimal bytes. The 20,000,000-byte per-artifact cap, 100,000,000-byte global cap, owner isolation, physical quota checks and Render plan remain unchanged. No project removal is required or authorized.
