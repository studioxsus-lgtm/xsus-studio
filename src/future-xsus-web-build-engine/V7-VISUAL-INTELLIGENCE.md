# XSUS Web V7 — Phase 1: visual intelligence

The V6 functional engine and its published-project contracts are unchanged.
Phase 1 adds evidence-bound visual business understanding to the existing
generation pipeline, without a new panel, model provider, or capability.

The visual brief analyzer uses the opening instruction and explicit business /
audience declarations in EN, SQ and FR. It separates the business sector and
positioning from supplied visitor content, quoted copy and project names.
Supported restaurant positions include fine dining, family dining, quick
service and neighborhood bistro; a clearly stated but generic restaurant
receives a neutral restaurant direction. Ambiguous or absent evidence does not
invent a specialized business identity. The existing 21 sector directions
remain supported; 3 new restaurant directions extend them to 24.
The analyzer never writes inferred positioning into business records or
asserts services, opening hours, prices, or payment capability. Existing
explicit user style, typography, hero layout, palettes and graphical
exclusions retain priority.

Actual generation selects composed hero, type, card, navigation and artwork
axes using the existing validated classes and CSS. Direction is used in
the saved HTML, not displayed merely as a claimed label. No new external
fonts or images are fetched. Decorative motifs are abstract, not fake
photographs. Explicit owner-uploaded images continue to take priority.
Generation preserves pages, requirements, data collection schemas and
authorization checks. The V6 repair, isolated backend QA and publication gate
remain in place.

## Reproducible pilot and early baseline

Run the existing regression suite or:

    node --test tests/visual-intelligence.test.mjs
    node tests/v7-visual-pilot.mjs /tmp/xsus-pilot /path/to/trusted/V6-engine

The latter generates actual website source into a private directory for 12
distinct restaurant briefs (four subgroups, three languages), optionally
compares exactly the same input to a trusted V6 checkout, and runs all
applicable V6 isolated backend tests. The test compares fixed visual class
axes and section structure, ignoring brand name, text, and colors.
A recolor-only clone must remain close. Equivalent translations are separately
checked for consistent classification. The pilot measures source structure,
not perceptual similarity or a formal design-quality score.

Baseline against V6 commit cea056523c73dbe84da132fc1c53366facb07e5b:
12 generated websites, 2 distinct V6 source-axis signatures versus 4 V7
signatures; 12 of 66 V7 pairs remain close (within their subgroup), so 12
visually unique designs are **not** claimed. Exact V6 pages/features/collection
schemas were unchanged for all 12 builds; 156 isolated backend checks
passed, zero failed or inconclusive, 24 not applicable. This is a starting
measurement, not the final 100-site originality benchmark.

The user-specified 85/100 target, a robust perceptual similarity metric,
creative diversity inside each subgroup, dynamic layout, typography, images,
animation, 3D and final publication verification remain subsequent V7 work.

## Actual browser rendering

The optional pilot renderer runs only on locally generated pilot files, blocks
external HTTP traffic, renders at 390 and 1280 px, checks horizontal overflow,
one main region/heading, script errors, and computed desktop hero/type
preferences. It captures screenshots, not mockups. It needs a separately
available Playwright/Chromium installation, not production dependencies:

    node tests/v7-visual-render-pilot.mjs /tmp/xsus-pilot

For a standalone Chromium executable, set CHROMIUM_EXECUTABLE; optional
PLAYWRIGHT_MODULE and CHROMIUM_MODULE specify trusted local module file paths.

The first browser pass exposed older CSS precedence overriding the chosen type
and hero placement in some locales. Phase 1 now scopes the visual priority
rules to restaurant directions and lets explicit user layout / manual or
later redesign overrides win. The repeated local Chromium run passed all 72
V7 views (12 sites × 3 pages × 2 widths), and verified the intended computed
heading font/weight and hero placement across all 12 desktop homes.
The 24 V6 baseline home views passed basic layout checks too. These are
real rendering and regression observations, not the later 85/100 quality score.
