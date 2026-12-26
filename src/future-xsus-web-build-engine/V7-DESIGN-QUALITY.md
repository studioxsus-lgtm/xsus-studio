# XSUS Web V7.15 — Design Quality Engine

Evaluate the exact saved or proposed website in private sandboxed browser
previews at 390, 768 and 1280 CSS pixels. The established V6 functional and
publication verification remains separate. No score authorizes publication;
the 85/100 visual target is advisory in this phase.

The engine's trusted private layout script measures actual rendered content,
including sibling panel intersections, visible body font size, numeric
line-height, measured long prose lines, primary visible heading prominence,
computed known contrast, clipped text, interactive targets, navigation,
semantic structure and broken resources. It sends counts only; no text,
selectors, URLs, screenshots, field values, visitor records or raw geometry.
If the optional probe fails, existing functional verification remains usable,
but the interface does not invent a design score.

The deterministic rubric (identical implementation in engine and Studio):

| Category | Points | Evidence |
| --- | ---: | --- |
| Layout | 30 | horizontal overflow, clipped text, overlapping sibling panels |
| Typography | 25 | readable sizes, line-height, line width and visible heading hierarchy |
| Contrast | 20 | confirmed compliant text over measurable backgrounds |
| Controls/navigation | 15 | target areas, labels and native mobile disclosure |
| Visual integrity | 10 | main/heading structure, browser errors and available media |

Criteria with no applicable elements are excluded from their category's
denominator; a website is not penalized merely for not having images or forms.
Unknown contrast does not earn affirmative credit. Low measurement coverage
(less than 50% known contrast or numeric line height), a scan limit or absence
of a visible primary heading makes a score provisional below the target.
Confirmed low contrast or undersized basic controls also caps scores at 84.
Critical clipping, overlap, overflow, navigation, label, structure, image or
browser failures cap scores at 69. The website grade is the **lowest** view,
not an average that hides a bad phone screen; the average and coverage are shown
separately. Missing/partial runs do not have a final site grade.

This is a measurable visual presentation heuristic, not an aesthetic model,
screenshot similarity measure, accessibility certification or proof of every
interaction. Gradient and image contrast can remain unknown and needs review.
The UI shows the score and actual findings under Publish website → Full website
quality check; successful verified AI proposals also show the visual score.
Ratings are scoped to the current run and invalidated by revision or options
changes. Phase 16 will address below-target designs; phase 17 expands performance
and accessibility checks.

## Verification (isolated persistent runtime, reviewed core fixtures)

- Five dedicated engine unit tests including malformed counts, no evidence,
  critical caps and incomplete coverage. Three Studio tests cover localized
  reporting, invalid messages and lowest-view aggregation.
- Strong reference page: 100/100 on phone, tablet and desktop. The same HTML
  with intentionally poor CSS: 31/100 on all three devices (overflow, tiny text,
  poor contrast and other real detected issues). These are local test fixtures.
- Six generated websites (restaurant and museum, SQ/EN/FR), 15 pages, 45 real
  private Chromium device views. 279 functional checks and 78 isolated backend
  checks passed. 27/45 views met the visual target; 12 views had incomplete
  measurement coverage. Two of six websites met the target on every view.
  Site scores: restaurant EN/SQ/FR 82 each; museum EN 98, SQ 98, FR 84.
  Observed uncertain contrast and weak heading hierarchy are preserved as
  actionable findings, not hidden by changing the target.
- 1,728 engine and 3,145 main regression tests; one pre-existing skip in main.
  Engine and Studio rubric SHA-256:
  a541db2b88459cee50fc571ca2c4742e83a46d97ecde5a4724b7f6a1b527902e.

No online payments activated, no new databases, no public sites or real
customer records created by the pilot. Production verification is separate.
