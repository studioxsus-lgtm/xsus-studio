# XSUS Web V18.9 — Structured selection and guided quotation

The V18.8 rich data format now supports three more functional components:
native single-choice selectors, guided multi-step journeys, and bounded local
price configurators. Each requires explicit data and a page. For example:

    - Option selector: Packages
      Choice option: Basic | Core service
      Choice option: Plus | Consultation included
      Component page: Prices
    - Step-by-step selector: Prepare the visit
      Wizard step: Group | Family | School
      Wizard step: Time | Morning | Afternoon
      Component page: Prices
    - Package configurator: Estimate
      Base price: 25 EUR
      Choice limits: 1 | 2
      Priced option: Inspection | 12.50
      Priced option: Cleaning | 5
      Priced option: Advice | 0
      Component page: Prices

Equivalent Albanian headings: Zgjedhës paketash, Udhëzues me hapa,
Konfigurues paketash; Opsioni i zgjedhësit, Hapi i udhëzuesit, Çmimi bazë,
Kufijtë e zgjedhjes, Opsioni me çmim, Faqja e komponentit.
French: Sélecteur de forfaits, Assistant par étapes, Configurateur de forfait;
Option du sélecteur, Étape de l’assistant, Prix de base, Limites de choix,
Option chiffrée, Page du composant.

The guided journey retains the visitor's choices locally until reset. The
configurator calculates exact minor currency units, enforces minimum and
maximum selected options, and is only an estimate: no order or payment
is submitted. Choice selectors require 2–6 options; wizards 2–5 steps with
2–5 options each; configurators 2–8 options. Existing validators reject
missing, duplicate, contradictory or invalid data before changes are saved.
No custom execution, invented prices, or automatic publishing. The same
blocks support adding components to a saved project through a reviewed
proposal with independent server replay and preserved version history.

Run:
- node --test tests/v18-selection-blocks.test.mjs
- node tests/v18-selection-blocks-browser-pilot.mjs
