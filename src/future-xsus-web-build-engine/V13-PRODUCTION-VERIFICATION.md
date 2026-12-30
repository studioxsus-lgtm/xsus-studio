# V13.10 — Production verification

This acceptance suite verifies the existing V13 engine, not a new unbounded language model. It uses **100 positive prompts**, across ten sectors (heritage, restaurants, retail, repair, rental, education, lodging, events, services and portfolio), and a separate ten-case adverse suite. Ninety prompts are thirty distinct core briefs translated into EN, SQ and FR. Ten additional creative briefs test content-weighted composition and a protected interactive calculation. Each case declares its expected number of pages, required behavior and language before execution.

## Reproduce

From the engine checkout, with Node and the pinned browser tooling installed locally:

```sh
npm install --no-save --no-package-lock playwright-core@1.66.1 @sparticuz/chromium@158.0.1
node src/future-xsus-web-build-engine/tests/v13-production-verification-browser.mjs /tmp/xsus-v1310-report.json
node --test src/future-xsus-web-build-engine/tests/v13-production-verification.test.mjs
node src/future-xsus-web-build-engine/scripts/run-regression.mjs
node --test src/future-xsus-web-build-engine/tests/browser/*.test.mjs
```

The full browser gate returns nonzero for missing or failed evidence, including missing route transitions, incorrect calculations, rejected valid business records, accepted invalid records, incomplete responsive views, or a public route still reachable after withdrawal. The optional third argument filters cases for a diagnostic pilot; such a subset cannot certify V13.10. Browser execution uses loopback HTTP, actual engine generation, actual publication runtime and ephemeral storage in batches of five. Upstream Future/Hyper transport is a controlled minimal contract fixture, not a live upstream evaluation. No external traffic or published production projects are created by this suite. The browser uses 390, 768 and 1280 CSS pixel viewports; these are not physical devices.

Additional focused V13 browser pilots cover conversational edits and sealed memory, derived program-control repair, measured adaptive-card clipping repair, and exported source behavior. The final live sample must be tested separately using the authenticated Studio, the real integrated service, and private projects only unless the owner explicitly approves a public QA release. Never count a refusal, a static check, or a passing fixture as a live end-to-end website. Design scores are technical measures, not independent artistic-quality judgments. No online payments are enabled. These are bounded generated capabilities, not unrestricted code generation.
