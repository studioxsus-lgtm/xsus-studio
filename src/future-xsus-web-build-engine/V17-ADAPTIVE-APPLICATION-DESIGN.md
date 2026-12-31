# XSUS Web V17.7 — Creative Design AI for interactive tools

The new adaptive workbench changes the actual composition of generated numeric
applications, not just colors or theme names. Its deterministic, bounded visual
compiler derives tool structure from verified input and result graphs.

Example instructions (before the page specification):
- EN: Application design: adaptive or Use adaptive application design.
- SQ: Dizajni i aplikacionit: adaptiv or Përdor dizajn adaptiv të aplikacionit.
- FR: Design de l’application : adaptatif or Utilisez un design adaptatif pour l’application.

Two inputs use a balanced calculator; three or more give extra horizontal room
to the input workbench and an independent results rail. Results have an equal
visual hierarchy; two results use more prominent numeric typography than a
dense set of three or more. At smaller viewports the rails stack with unchanged
reading and keyboard order. Each tool adapts independently, including after
permitted changes. Fixed tool layouts, scoped manual edits, and explicit page
redesigns take precedence. Existing projects and requests without the directive
remain unchanged. Off/jo/désactivé disables the new treatment.

This layer uses the existing theme tokens and exact generated program markup,
formulas, transfer links, labels, accessible controls and script. No external
CSS/JS, payments, paid services, or new backend scope. A request without an
eligible generated tool is clarified rather than claiming design success.
Server validates the exact trusted layer and graph-derived
manifest before storing a draft; normal source, publication and security gates
still apply. Actual browser tests inspect rail geometry, 320/390/768/1280px,
keyboard order, calculation results, bounds, private preview, local visitor
publication and offline export. Local publications are withdrawn after testing.

Run node --test tests/v17-adaptive-workbench.test.mjs and
node tests/v17-adaptive-workbench-browser-pilot.mjs with Chromium available.
