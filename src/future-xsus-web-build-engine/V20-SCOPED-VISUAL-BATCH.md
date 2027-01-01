# XSUS Web V20.3 — atomic AI edits across saved pages

The existing single-page conversational editor accepts an explicit multi-page
visual batch in SQ, EN and FR. It groups exact named pages independently, so
the owner can edit each page's built-in illustration, media composition and
motion with a single saved-source proposal. Supported example:

```text
Ndryshime vizuale në disa faqe:
- Imazh në faqen "Kreu": pjatë me perime
- Kompozimi i imazhit në faqen "Kreu": kornizë
- Animacionet në faqen "Kreu": asnjë
- Imazh në faqen "Menuja": sanduiç
- Kompozimi i imazhit në faqen "Menuja": kornizë
- Animacionet në faqen "Menuja": kinematografik
```

EN header: Visual changes on multiple pages:
FR header: Modifications visuelles sur plusieurs pages :

2–4 exact saved page titles or HTML paths, 2–8 scoped lines, one instruction
per axis per page. Different target aliases for the same path cannot evade
the duplicate check. Relative references are not accepted in this batch.
Single-page behavior stays unchanged, including relative follow-ups. Image
replacement is available only for authentic compatible built-in illustrations.
No owner photos, functional code, amounts, fields, data, schemas, navigation
or page structure is modified. Unsupported lines, invalid crops, missing
pages, ambiguous targets and an entirely unchanged target reject the batch
as a whole. Each page's axes are compiled in stable image/layout/motion order.

The Studio independently binds the named scopes, checks exact paths,
unchanged unrelated classes/content, verified pinned illustration bytes,
file membership and mandatory quality plan. The server independently replays
the exact whole proposal from the authoritative revision. Before saving, the
existing browser verification and review/approval rules apply. One new version
is saved only on approval; prior revisions remain accessible. Multi-page
batches clear single-page conversational focus, so an unnamed follow-up
cannot accidentally edit the wrong page. No auto-publication or online payments.

## Verification
- 9 focused tests covering SQ/EN/FR, accepted/invalid batches, server replay,
  forged candidate, unauthorized access, quality receipt, record persistence,
  saved revision and stale edits.
- Main browser-client guard tests for exact declared paths, private scope,
  pinned images, no unwanted source edits and mandatory verification.
- `XSUS_MAIN_CHECKOUT=/path/to/main node tests/v20-visual-batch-browser-pilot.mjs`:
  3 actual generated projects; 27 baseline and 27 proposal Chromium views at
  390/768/1280 px; 18 changed, 9 exact preserved proposal views; 18 extra
  reduced-motion checks; 39 server backend checks; 3 private records and
  prior revisions verified after one approved batch each. Controlled core
  transport; isolated stores; no internet publication or customer data.
