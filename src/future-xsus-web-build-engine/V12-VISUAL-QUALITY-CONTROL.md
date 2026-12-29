# XSUS Web V12.7 — Visual Quality Control

A new private-browser check detects a class of defect that the V7.15 geometry
score alone could not see: a visible control may have a normal-sized
rectangle but refuse pointer input. The trusted probe now measures inherited
`pointer-events: none` and sampled hit-testing of rendered controls.
Five interior points are sampled where a control is sufficiently inside the
current viewport. A confirmed blocked control caps the quality score at
69/100 and makes the browser quality run fail. Success does not increase the
existing rubric's positive score. The lowest-view 85/100 target is unchanged.

This is bounded measurement, not a promise that every possible click works:
ordinary below-fold, clipped/ambiguous, or unobservable controls are counted
as unmeasured rather than as successful. The compiler's own immersive
image-view control can be probed below the fold by temporary private-preview
scrolling, immediately restored. No user forms are submitted, public links
followed, content or coordinates sent. Labels are considered for native
associated inputs; intentionally disabled or hidden controls are excluded.
The 400-control limit is shown explicitly. Old receipts remain readable; a
partial or impossible new counter is rejected.

Native "Explore this page" disclosures and their existing local anchor
destinations are checked as well as native mobile navigation. The probe
restores the original disclosure state.

The Studio reports the checked, blocked and unmeasured control counts per
view, with a localized finding. A generic overlay is diagnosed, not blindly
rewritten. For the known generated V12.5 image viewer only, a measured
pointer-disabled control can trigger **Improve measured design**. The repair
adds a page-specific exact trusted CSS rule for that control alone, keeping
the original images, text, HTML content, links and runtime. It does not
enable disabled submit buttons or alter an unknown component. The proposal's
paired before/after verification requires new valid comparable evidence,
no lost coverage or new failures, and measurable improvement. Approval
saves only a new private version, never a public release.

## Reproduce

```sh
node --test src/future-xsus-web-build-engine/tests/v12-pointer-quality.test.mjs
node src/future-xsus-web-build-engine/scripts/run-regression.mjs
npm install --no-audit --no-fund --no-package-lock --save=false playwright-core@1.66.1 @sparticuz/chromium@158.0.1
node src/future-xsus-web-build-engine/tests/v12-pointer-quality-browser-pilot.mjs
```

The browser pilot injects controlled pointer blocking only in disposable
local SQ/EN/FR test sources, checks a real overlay and an offscreen control,
then measures 81 real private views, including independent paired
before/after runs. It verifies exact source history and a real modal click
after repair. It uses no internet publication or actual visitor records.
