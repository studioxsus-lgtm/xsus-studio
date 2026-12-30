# XSUS Web V13.9 — Project Memory

The private, sealed per-project decision journal now records a compact canonical tier schedule (language, pricing mode, currency, ordered thresholds and rates), alongside the already-supported typed input settings. It never stores visitor data, prompts, executable formulas or credentials. The maximum remains 100 checkpoints and 20 full source versions.

For saved V13.3/V13.6 projects, earlier journal entries can be enriched from their retained, hash-verified full source. A missing historical source is never reconstructed; new checkpoints retain the schedule even after source snapshots expire. Recall is permitted only along a continuous saved identity history (tool ID, page, title, quantity identity and type, pricing mode, currency, language and number of tiers). A replacement, whole-site restore, missing or broken checkpoint, or changed tool identity breaks that lineage.

Supported commands in the existing conversation field:
- EN: Restore tier schedule of tool "Workshop estimate" from version 1
- SQ: Rikthe tarifimin me nivele të mjetit "Oferta" nga versioni 1
- FR: Restaurez le barème de l’outil "Estimation" de la version 1
- EN: Restore rate of tier 2 in tool "Workshop estimate" from version 1
- SQ: Rikthe pragun e nivelit 1 në mjetin "Oferta" nga versioni 1
- FR: Restaurez le tarif de la tranche 2 dans l’outil "Estimation" de la version 1

The current quantity bounds, unrelated tool graphs, layout, links, private records, all other site source and payment policy are preserved. Recall uses the existing V13.6 canonical tier compiler with the current quantity domain; malformed, unchanged, incompatible or over-eight-field changes are rejected (request one tier instead). The server recomputes the exact candidate from the authorized saved revision and checkpoint. A browser verification receipt and explicit proposal acceptance are required; the journal only records saved versions. The existing project decision memory panel shows actual saved schedules and eligible recall commands; the proposal displays the recalled version and exact tier label changes.

Tests: `node --test tests/v13-project-memory.test.mjs`, `node tests/v13-project-memory-browser-pilot.mjs` (local isolated HTTP/Chromium, no external traffic), regression and browser HTTP suites. No new services or extra cost.
