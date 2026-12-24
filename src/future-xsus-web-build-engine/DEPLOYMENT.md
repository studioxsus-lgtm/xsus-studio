# Future XSUS Web Build Engine deployment

Use the dedicated branch future-xsus-web-build-engine. Select the custom Blueprint path src/future-xsus-web-build-engine/render.yaml in Render, or configure an equivalent single-instance Node web service manually. Keep the repository root as the working directory. The starter service and persistent disk may incur charges; approve pricing before provisioning.

Supply the six unset environment variables through Render secrets/settings. Use verified HTTPS core endpoints implementing the Web contract 1.0.0, not assumed App endpoints. XSUS_AUTH_URL is the Supabase project origin; XSUS_AUTH_PUBLIC_KEY is its publishable key. Never commit tokens. The persistent registry requires one writer; do not scale horizontally.

Run node src/future-xsus-web-build-engine/probe-cli.mjs with configured core credentials before accepting production traffic. A successful /ready check alone does not prove external core compatibility. Verify authenticated POST /projects, GET /projects, GET /projects/:id/download, cross-user isolation, and persistence after restart. Generated artifacts remain drafts. Do not connect the public XSUS Web frontend until these checks pass.

Rollback: stop traffic and redeploy the previous verified commit, retaining the persistent disk. Back up data before schema changes. No deployment is performed by this file.

## Independent source synthesis, initial arithmetic compiler

The existing cores review the website request. The Future Web interpretation endpoint currently returns the validated prompt and the Hyper Web planning endpoint is rule-based. Neither endpoint has been shown to emit original arbitrary source code via a trained model. This phase deliberately implements a bounded source compiler rather than misrepresenting those endpoints as a generative LLM.

A prompt may contain up to six explicitly described calculators with owner-supplied business formulas. The compiler constructs their actual HTML, responsive CSS and safe browser-local arithmetic program. Example (each field must be used; use ASCII field identifiers):

```
Create a website for a repair service. No online payments.
Calculator: Labor estimate
Fields: hours=Hours; rate=Hourly rate; materials=Materials
Formula: hours * rate + materials
Result: Estimated total
Calculator page: index.html
```

Albanian labels: `Kalkulatori`, `Fushat`, `Formula`, `Rezultati`, optional `Faqja e kalkulatorit`. French labels: `Calculateur`, `Champs`, `Formule`, `Résultat`, optional `Page du calculateur`. The supported expression grammar is decimal numbers, declared fields, parentheses, unary minus and `+ - * /`. Inputs are blank until a visitor enters values; division by zero/out-of-bounds results are reported rather than displaying a fake result. Undefined rules require clarification. No rate, fee, data persistence, or payment is invented. The public renderer reconstructs the trusted runtime only from validated calculation markup; arbitrary website JS remains excluded. Both the exported script and the real publication preview support local calculation. Confirm actual browser interaction as well as static code validity before claiming a live capability.

## Revision-bound source dependencies and proposal impact

The owner-only saved-version memory now derives a static literal dependency graph from that exact version's files: HTML navigation, anchors, stylesheet/script and local asset references, CSS imports and URLs, and bounded literal JavaScript import/export/require references. It computes the transitive pages using shared resources, incoming page links, and missing files or anchors. External addresses are counted without exposing URLs or requesting them. Dynamic references are counted as unresolved; this is not general JavaScript control-flow or runtime verification. Display lists are bounded and explicitly indicate truncation. No project data is sent to another provider.

Every server-generated proposal is compared with its authoritative saved baseline before a receipt is issued. It reports direct changes, pages using changed resources, incoming linked pages, and new broken dependencies. Newly introduced missing literal references or an incomplete bounded scan block the proposal; pre-existing defects remain available for diagnosis and repair. Manual drafts and version history remain under the user's control. The publication checks from prior phases still apply independently. Both reports are authenticated, and the browser validates their path scope before showing them as text under Project analysis and memory or the already existing proposal review area.

## Conversational functional edits

The owner can edit a generated calculator in an existing project without replacing the website. Exact quoted names resolve to one saved block, optionally scoped to a quoted page (e.g. `on page "index.html"`). The compiler validates all existing field identifiers and formulas; input changes require the complete revised formula in the same command. Examples:

```
Change the formula of calculator "Estimate" to "hours * rate + materials + 10"
Change its formula to "hours * rate + materials"
Add field "delivery" with label "Delivery" to calculator "Estimate" and formula "hours * rate + materials + delivery"
Remove field "delivery" from calculator "Estimate" and formula "hours * rate + materials"
Change the field label "hours" in calculator "Estimate" to "Working hours"
Change the result label of calculator "Estimate" to "Estimated value"
```

Equivalent Albanian and French commands are supported. A calculator-specific operation preserves the rest of the website's source bytes, then uses the existing revision-bound proposal and acceptance receipt. A follow-up only uses a uniquely identified, accepted section context. Unrelated AI edits must keep previously identified calculator input identifiers, formulas, output labels, local-only note and trusted script connection intact. Calculation definitions appear in saved project memory with their source paths, field names, formulas and script connection status. The proposal preview permits only the fixed built-in calculator interpreter under an opaque sandbox and nonce; it never runs the project's supplied arbitrary JavaScript. Real publication preview and actual production browser tests remain separate evidence.

## Functional verification and bounded repair

The owner-only multi-page quality audit now builds a synthetic arithmetic test plan from each valid saved calculator definition. A separate server-side expression-tree oracle derives expected outputs for two valid input vectors, an empty-state vector and a zero-edge vector. It marks formulas without sufficient valid vectors inconclusive rather than claiming success. The private audit iframe exercises the actual trusted runtime's input events, compares visible output, restores input defaults and posts only aggregate test counts. The browser requires that report as well as layout evidence; failed/inconclusive results, missing source script references or unavailable measurements block publication approval in the current Studio UI. The direct publication API independently refuses incomplete calculator source or missing runtime references; it does not claim to verify the browser test receipt. The audit never submits forms, visits links, sends user values, or runs arbitrary user scripts. The normal single-page preview and actual public release never receive synthetic test instrumentation. This is bounded functional verification, not exhaustive testing or verification of backend services.

The existing Check and propose repairs action diagnoses missing calculator source script/reference even when visitor markup is otherwise functional. A missing reserved engine artifact can be restored using the exact built-in interpreter and its known script reference, but altered existing JS or an invalid/missing formula requires review and is not fabricated. Repairs remain proposals with an exact revision and acceptance receipt; the user can test the restored calculator in the trusted proposal preview, then rerun the private quality audit after acceptance. No business records or payments are touched.
