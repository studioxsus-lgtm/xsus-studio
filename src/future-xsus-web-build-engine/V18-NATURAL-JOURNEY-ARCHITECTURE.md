# XSUS Web V18.2 — natural intent-to-architecture

V18.2 connects V18.1 author-centred role requests with named, branching
visitor navigation. Users can describe an actual route in ordinary sequential
language instead of manually supplying arrow-separated specification lines.

Examples (after the visitor actions and pages have been requested):

- EN: For the journey "Visit plan", start on page "Home", then either request a
  quote or request a consultation, then browse the products and prices.
- SQ: Për rrugëtimin "Plan", nis nga faqja "Kreu", pastaj ose kërkojnë një
  ofertë ose kërkojnë një konsultim, pastaj të shohin produktet dhe çmimet.
- FR: Pour le parcours "Visite", commencez sur la page "Accueil", puis soit
  demander un devis soit demander une consultation, puis consulter les
  produits et les prix.

The exact page names and requested outcome functions resolve against the
reviewed website model. One choice stage supports two or three explicitly
declared alternatives; consecutive choice stages are bounded to four complete
paths, all validated by the existing named-architecture graph compiler.
Common continuation pages merge branches. A named public calculator or
configurator can participate in the same graph as ordinary pages. The original
arrow syntax still works.

Quotes protect titles containing punctuation or conjunctions. Invalid names,
missing routes, private/denied/unsupported actions, unmarked branching,
cycles, conflicting termination, ambiguous targets and excess paths require
clarification. No new role, payment, booking, order, publication or external
side effect is authorized by a navigation edge. State remains owned by the
existing server. Existing source verification, version history and publication
gates remain authoritative; a tampered guided link blocks publication.

Run in the engine directory:

```sh
node --test tests/v18-natural-journey.test.mjs
node tests/v18-natural-journey-browser-pilot.mjs
node scripts/run-regression.mjs
```

The Chromium pilot requires playwright-core and @sparticuz/chromium. It uses
real ephemeral persistent stores, a real local HTTP gateway, fixture upstream
core responses, synthetic visitor data, and actual rendered page/navigation
actions on phone, tablet and desktop. It publishes only to loopback and
withdraws every test URL. It never publishes an actual user's website.
Existing engine/Render configuration and payment status are unchanged.
