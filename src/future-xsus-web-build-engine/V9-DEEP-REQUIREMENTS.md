# XSUS Web V9.1 — Deep Requirement Intelligence

The real generation and persistent-runtime admission path now recognizes explicit
visitor/customer and owner/administrator abilities expressed in EN, SQ, FR,
instead of requiring a special "Business goals" field. It compiles coordinated,
multi-action sentences into the existing typed V8 goal and requirement-policy
contracts, including role-specific permission boundaries. The same parser is
called before allocating a persistent generation job and during actual
generation. Future/Hyper still handle the canonical reviewed brief through
their existing independent contracts; no core code, provider, or API changed.

Examples:

- EN: Customers must be able to request a quote and request an appointment with
  owner confirmation; the owner must be able to confirm booking requests.
- SQ: Klientët duhet të kenë mundësi të shohin produktet dhe çmimet; pronari
  duhet të ketë mundësi të menaxhojë stokun. Klientët nuk duhet të kenë mundësi
  të dërgojnë një kërkesë për porosi.
- FR: Les visiteurs doivent pouvoir envoyer une demande de commande et le
  propriétaire doit pouvoir gérer le stock. Les visiteurs ne doivent pas
  pouvoir payer en ligne.

The compiler treats exact supported negative visitor abilities as exclusions,
not feature requests. Positive and negative requirements are reconciled with
ordinary instructions, declared page counts, and existing explicit business
goals. A contradiction, unknown action in a recognized ability sentence,
unsupported owner restriction, unmodelled condition/quantity, or ambiguous
quoted target results in localized clarification instead of a partial
implementation. An ordinary quoted or labeled marketing-text line is left
unchanged. Catalog/stock alone does not grant ordering. Price, capacity, hours,
stock, identity and authority remain configured/verified by the owner; no
online payments, fiscal billing or new external service is activated.

Scope: this is a bounded semantic grammar for supported website operations,
not an unrestricted language model or arbitrary code generator. Informal
paraphrases outside the recognized grammar may still require explicit wording.
The private project-memory analysis reports the actual connected source routes
and required owner configuration; it does not claim that a draft is published,
or that business data has been configured.

Verification:
- `node --test tests/business-intelligence.test.mjs`: original V8 cases,
  three new multilingual role-driven generations, conflict/unknown tests,
  pre-allocation rejection, genuine isolated HTTP forms, order/stock,
  booking confirmation, negative ordering, restart and owner-only reports.
- `node tests/v9-requirement-pilot.mjs`: optional real Chromium pilot with
  playwright-core and @sparticuz/chromium, twelve generated views at
  390/768/1280 px, 18 route/goal checks, noindex and withdrawn test releases.
  Local Future/Hyper transport is a controlled fixture; actual source
  generation, persistence and HTTP publication run in the real engine.
