# XSUS Web V7.9 — 3D Visual Engine

The visual engine produces procedural, abstract CSS 3D scenes composed of
two or three six-face solids. Four geometry recipes (sculpture, showcase,
architecture and layers) differ in the dimensions and XYZ position of their
solids. Four deterministic camera angles are available. Semantic business
positioning selects a suitable recipe; ambiguous sectors are not assigned
an unrelated illustration. Users can choose the scene explicitly or omit it.

Put the declaration before structured page/component data:
- EN: 3D style: architecture
- SQ: Stili i 3D: skulpturë
- FR: Style 3D : vitrine
- Disable: 3D style: none / Pa 3D / Sans 3D

A real native disclosure control switches the camera angle using CSS
perspective, preserve-3d and transforms. It works with touch and keyboard;
the geometry itself is decorative and marked as abstract, not a model of
the business or a real product. Reduced-motion mode switches angle without
animation. Unsupported 3D CSS receives a static fallback without a
nonfunctional toggle. No remote models, scripts, canvas/GPU dependency,
new paid provider or database.

The homepage hero content and owner/stock image are kept byte-for-byte; the
scene occupies the final full-width row inside the hero. All canonical V6 components, links, other pages and
scripts remain intact. Automatic 3D yields to existing source budget;
an explicit scene that cannot safely fit requests clarification.

Tests:
- node --test tests/depth-intelligence.test.mjs
- PLAYWRIGHT_MODULE=... CHROMIUM_MODULE=... node tests/v7-depth-pilot.mjs
