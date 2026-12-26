# XSUS Web V7.14 — Visual Similarity Detection

This phase extends the existing V7.2 atomic design reservation with a weighted
comparison. Changes to the hero, card layout, navigation and typography are
preferred to merely changing a decorative motif. Selection still honors explicit
design choices and known business requirements. The reservation considers the
last saved design axes when available in addition to prior generated axes.

A separate, source-based similarity report compares the current saved revision
with anonymous visual profiles of the owner's other completed projects.
Home and inner-page silhouettes use actual supported HTML/CSS layout classes,
structural counts, controlled typeface families and coarse palette bins. Layout and
structure contribute 86%, typography 9%, palette 4%, motif 1%. A score >=85/100
flags a very similar design; **this is a heuristic similarity score, not design
quality or screenshot/pixel similarity**. Recoloring alone cannot make a nearly
identical composition look original to the detector. Unrecognized custom CSS and
image content are not fully assessed.

Profiles contain only fixed enums and bounded counts, no names, text, paths,
visitor data, raw CSS, image identifiers or brand signatures. They are scoped to
one owner; trashed projects are excluded from the report. Existing projects are
incrementally indexed (at most four per comparison); the Studio displays
comparison coverage and unindexed count, not the identity or source of peers.
Profiles persist in the existing registry, with latest saved-source updates when
a new revision is accepted. Indexing failure does not block owner source
recovery. No new database or external provider is used. Scores do not silently
rewrite explicit requested designs or block otherwise functional publication.

## Evidence (isolated persistent runtime)

- 1,723 engine tests, 51 HTTP/browser integration tests, 3,142 main tests;
  one pre-existing skip in main.
- 100 generated drafts from an identical restaurant request with reviewed core
  fixtures: 100 distinct source profiles and 100 distinct reserved axis sets,
  100 preserved functional contracts. Of 4,950 pair comparisons, 515 were
  very similar (>=85), average 65.4, maximum 99. These are source comparisons,
  not proof of 100 distinct rendered or production websites.
- 12 same-sector projects (SQ/EN/FR), 36 pages, 108 Chromium rendered page/device
  views plus controls, 12 distinct measured desktop geometry signatures.
  108 private publication-preview receipts, 144 functional checks, 156 backend
  checks; one of 66 source-profile pairs was very similar in this pilot.
- Independent stark recolor of one rendered source (#FAF6F5 to #171717):
  identical measured geometry, structural similarity 100/100, overall 96/100.
- Owner isolation, restart, exact saved source, exclusion of trashed projects,
  explicit styles, and prior V6 functionality tested. No public project or real
  customer record was created by these tests. Online payments unchanged/off.

Production rollout is separately verified. V7.15 assesses design quality;
V7.16 repairs weak designs; V7.18 remains the final 100-site visual verification.
