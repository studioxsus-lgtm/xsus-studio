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
