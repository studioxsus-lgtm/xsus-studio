# XSUS Web V15.6 — Creative Design AI: visual rhythm

V15.6 adds a content-directed creative hierarchy to the existing visual engines. It computes a **separate visual composition for each eligible section**, from its actual grounded title length, reading load and role. Instead of choosing a single page template, it synthesizes bounded section widths, headline dimensions, asymmetric text/media or heading/body ratios, spacing and visual focus. The same colors and brand may remain intact while the visual emphasis changes.

## Supported instructions

```text
Krijo website për një muze.
Ritmi vizual: adaptiv
Fokusi vizual në faqen "Kreu": "Koleksioni i muzeut"
## Faqet: 2
### Kreu
- Heading: Koleksioni i muzeut
- Text: Një prezantim i koleksionit.
### Kontakt
```
English: `Visual rhythm: adaptive` and `Visual focus on page "Home": "Exact heading"`.
French: `Rythme visuel : adaptatif` and `Focus visuel sur la page "Accueil" : "Titre exact"`.
Without specified focus the strongest eligible content section is chosen per page. Focus may be specified for distinct pages (up to 12). An omitted directive preserves the previous generation path. `off`, `jo` and `désactivé` disable the new treatment. Unknown, contradictory or protected requested sections require clarification rather than silently pretending to implement them.

The trusted CSS grammar emits numeric classes only, adapts to phone/tablet/desktop, and never reorders interactive controls or inserts executable code. A 3D interaction explicitly requested by the user remains protected; automatic decorative depth does not override an explicit adaptive hierarchy. Existing V13.4 card grids, manual section layouts, forms, collections, calculators, FAQ and package configurators are left intact. Palette, copy, resources, links and any actual business data are unchanged by this stage. Manual global composition clears the adaptive marks.

Before a draft is stored the server re-derives the approved hierarchy from generated source, verifies the exact classes and stylesheet, and checks standard source and quality contracts. Saved versions and downloaded source retain the same design; publication still requires independent checks and explicit approval. No new service, paid resource, or online payment is introduced.

Testing: `node --test tests/v15-creative-rhythm.test.mjs`; `node tests/v15-creative-rhythm-browser-pilot.mjs` (Chromium; private, offline and isolated loopback visitor proof). The latter holds visual seeds fixed for comparable alternate emphasis and verifies actual geometry, heading sizes, mobile overflow, calculator values, FAQ and configurator controls before withdrawing temporary local publications.
