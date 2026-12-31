# XSUS Web V16.7 — Original editorial mosaic

Previous V7 dynamic page layouts pair adjacent sections in one row or create a three-column row. V13.4 optimizes card rows; V15.6 derives each section's hierarchy. V16.7 introduces a different cross-section geometry: an editorial lead that spans two grid rows beside two stacked supporting notes. The widths are synthesized from the actual reading weight (word count and heading length), with 5–8 of the 12 desktop tracks allocated to the lead; no random layout selection or cosmetic-only palette swap. All three original sections remain in their exact document order with their original content, anchor IDs, text, and links outside the group. The compiler retains approved typography families, color tokens and media. It enhances heading hierarchy and adds a bounded responsive editorial frame. Below 1100 px the original reading order is stacked.

Example (EN):
```
Create a museum website. No online payments.
Editorial mosaic on page "Home": "Origins" | "Conservation" | "Visitor notes"
WEBSITE PAGES:
1. Home
- Heading: Museum collection
- Section: Origins
- Text: The regional archive documents traditional crafts and their cultural context.
- Section: Conservation
- Text: Learn about careful conservation.
- Section: Visitor notes
- Text: Read the visitor information.
2. Contact
```
SQ: `Mozaiku editorial në faqen "Kreu": "Origjina" | "Konservimi" | "Shënime"`.
FR: `Mosaïque éditoriale sur la page "Accueil" : "Origines" | "Conservation" | "Notes"`.
Automatic group selection when requested: `Editorial mosaic: adaptive`, `Mozaiku editorial: adaptiv`, `Mosaïque éditoriale : adaptative`. This detects adjacent static text sections where the first has sufficient reading load; it does not invent content. Default is unchanged for prior requests. Off: `off`, `jo`, `désactivée`.

Explicit targets must be three unique consecutive informational sections on a real declared page. Fixed layout, a conflicting visual rhythm, hidden content, interactive controls, linked media or unresolved targets are not overridden. Existing automatic flow layout is replaced only on the chosen page(s). Every unmarked section spans the grid, including independent functional components. Subsequent manual composition clears the markers; runtime guards disable the mosaic if a grouped section is edited into a protected interactive one or the group is no longer adjacent. Initial compilation verifies the exact bounded markers, recomputed weights, source and CSS before storage and again at the persistent boundary. No new runtime script, service, external images or payments.

Verify: `node --test tests/v16-editorial-mosaic.test.mjs`; `node tests/v16-editorial-mosaic-browser-pilot.mjs` with Chromium and optional QA_SCREENSHOT_DIR. Tests hold design seeds fixed and vary text burden across SQ/EN/FR, verify calculated desktop geometry and smaller-screen stack, actual local calculator outputs, private QA and offline exports. Local pilot uses core fixtures and temporary loopback-only publication; distinct production verification is required.
