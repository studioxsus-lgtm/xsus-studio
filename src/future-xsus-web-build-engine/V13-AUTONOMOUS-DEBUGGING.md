# V13.7 — Autonomous debugging of generated controls

The existing repair request (SQ/EN/FR) now diagnoses missing generated numeric input/output elements, incorrect numeric `min/max/step`, and absent or incorrect result `aria-live`. A candidate is reconstructed from the existing typed program graph, not from inference or an older rate schedule. Every other byte of the component must match; all graphs must compile to the exact already-saved JavaScript. No changed rule, identity, author text, arbitrary HTML, custom code, or ambiguous/multiple contract changes are silently overwritten.

The server returns component-scoped repairs through the existing authenticated proposal API, with before/after diagnostics, exact candidate replay, unchanged collection schema/records, and required quality receipt. The client independently checks the allowed control slots and unchanged runtime. The owner reviews the candidate before saving a new version. Publication requires all existing gates. Online payments remain disabled.

Run:
- `node --test tests/v13-autonomous-debugging.test.mjs`
- `node tests/v13-autonomous-debugging-browser-pilot.mjs /path/to/main-checkout`

The isolated pilot creates SQ/EN/FR projects, deliberately damages saved generated controls, checks authenticated proposal and approval enforcement, tests real Chromium across three devices, retains earlier versions and private records, then withdraws all isolated releases. This is a bounded recovery mechanism, not a general-purpose debugger or permission to guess business logic.
