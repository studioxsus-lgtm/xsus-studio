# XSUS Web V19.8 — page-scoped illustration editing

Replace a verified, saved XSUS catalog illustration on one page using SQ, EN or FR.
Examples:

* `Ndrysho imazhin në faqen "Menuja" në pjatë me perime.`
* `Change image on page "Menu" to plated dish.`
* `Changez l’image sur la page "Menu" en plat de légumes.`

A follow-up can target the last saved page: `Image on this page: sandwich`.
Up to three distinct operations (image subject, layout, motion) may target the same page in
one proposal. The existing browser verification and explicit approval are required before
saving; previous versions remain available. No change to owner photographs, other pages,
business data, or functions. The asset's existing resolution tier and website language are
preserved. The actual pinned JPEG, alternative text and illustration disclosure are replaced
together. The final source respects the existing size bounds; if it cannot fit, no change is saved.
An ambient cinematic illustration may only become a detail illustration if the same request
selects a non-cinematic layout. Only exact verified inline catalog illustrations and compatible
subjects are supported; arbitrary photos, external URLs, image removal and embedded hero
art are not supported by this edit. Generation from scratch is unchanged.

Tests: `node --test tests/v19-illustration-edit.test.mjs`.
Browser pilot: `node tests/v19-illustration-edit-browser-pilot.mjs` (requires Chromium).
