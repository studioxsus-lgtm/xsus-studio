# XSUS Web V7.16 — Automatic Design Repair

After the V7.15 private browser quality audit, the Studio automatically selects
supported measured findings per page and offers **Improve measured design**.
The user does not need to specify CSS or technical commands. Pages already
meeting the score target are left alone except for measured layout/control
defects. Unsupported findings remain visible for review. The previous explicit
V1 visual-repair commands still work.

The V2 recipe supports overflow, clipping, target areas, navigation, weak
headings, small text, tight line-height, long prose lines, overlapping sibling
panels, and contrast treatment of known text surfaces. Contrast treatment
preserves the root palette, skips media-containing panels and refuses custom
background image URLs rather than removing them. The canonical CSS is appended,
never replaced; page-body classes activate only the requested repairs. Other
HTML/CSS/JS/collection content, data definitions, images, existing versions and
business logic remain intact. Newly created pages do not inherit local repair
markers. Explicit SQ/EN/FR commands are also supported.

## Real, paired before/after verification

The server independently recomputes the exact request and checks owner,
revision, source and functional preservation. For V2 it returns the exact
saved-source baseline alongside each proposed-source private preview, using
the same empty operational snapshot, after source integrity checks. Each
batch contains at most two page pairs; no public submissions or customer
records are used. The existing proposal receipt is scoped to the exact
candidate and all rendered pages.

The Studio measures the before and after for every page at 390, 768 and
1280 pixels. It independently computes V7.15 scores, checks every targeted
kind measurably improves, requires no measured score/defect/coverage or
business-function regression on any view, and refuses approval if any
paired measurement is missing or there is no improvement. It displays the
lowest before and after scores, improved/regressed view counts, and whether
85/100 was reached. A partially improved result is explicitly labeled;
it is not called a target success. The user must approve the non-destructive
proposal before it becomes a new saved revision. No automatic public release.

The server enforces exact source and preview receipts; these are not remote
browser attestation. The normal Studio separately enforces browser-evidence
comparison before saving. This is bounded corrective CSS, not unrestricted
generative redesign or a promise to repair every visual issue.

## Evidence (isolated persistent runtime, reviewed core fixtures)

Three real same-sector generated websites, one in each of EN/SQ/FR:
the measured planner selected menu and reservations pages, leaving the
remaining home page unchanged. Each site improved **82 → 93/100**
(average 87 → 97), 6/9 device views improved, zero regressions, target 85
reached. Heading defects on both selected pages 3 → 0 per page; uncertain or
failed contrast counts on menu 21 → 0 and reservations 27 → 3 (the latter
includes disabled control contrast that remains uncertain). The audit
did not claim every background was checked.

81 real Chromium views (initial audit plus paired before/after on all
pages), 108 functional checks, 39 isolated backend checks. Source and
collection definition preserved and exact version 2 recovered after runtime
restart. No public project or real customer record changed.

Tests reject unchanged/regressed/missing baseline comparisons, lost controls
or business functions, unsupported repairs, other-owner access, stale or
missing receipts, and copying local repair classes to new pages.
Online payments remain off. Production rollout is verified separately.

Final local regression: 1,732 engine tests, 51 HTTP/browser integration
tests, and 3,147 main tests passed; one pre-existing skip in main.
