# XSUS Web V19.3 — Contextual multimedia by page

Users may now explicitly choose a relevant, locally pinned illustration per
named page, including different subjects for the same website:

- EN: Image on page "Home": bistro table
- EN: Image on page "Menu": pizza
- SQ: Imazh në faqen "Kreu": tavolinë restoranti
- SQ: Imazh në faqen "Menuja": picë
- FR: Image sur la page "Accueil" : table de bistrot
- FR: Image sur la page "Menu" : pizza

Up to three named pages; use none / asnjë / aucune to exclude generated
illustration on that page. Scoped mode only adds the images explicitly
assigned. Unknown or duplicate page names, conflicting global directives,
incompatible subject/sector, owner-photo restrictions, existing imagery or
source budget exhaustion require clarification instead of silently omitting
an image or replacing an owner photo. No invented URLs or paid runtime APIs.

Image content is pinned, and each actual page is verified before storing:
local JPEG hash, intrinsic dimensions, localized alt and disclosure,
correct hero or separate editorial placement (after the page H1 when the page has no hero wrapper), independent per-image fit
rules, unchanged source functions and publication authorization. Detail
images preserve the complete composition; ambient images allow a wide cover
crop on desktop. Caption remains outside the image. Responsive layout and
existing owner image/photo edits remain authoritative. V19.2 graphic
composition now respects explicit detail fitting, even on adaptive heroes.

New cultural-space illustration: stock-images/culture-workshop.mjs. Generated
with the built-in image tool from this prompt: “Generic community cultural
center, inviting contemporary multipurpose room with a long shared workshop
table, books and neutral woven textiles, warm natural side light, restrained
premium editorial photograph; no people, logos, text, flags or specific
real institution.” Original 1536×1024, encoded to 720×480 baseline JPEG,
41,013 bytes, SHA-256 ed4544b2cf91f357bda560f50943b37b33505629b502a719e3e55fca13c9e9c2.
This depicts a generic illustrative room, not actual premises or cultural
artifacts. Now 13 locally pinned illustrations.

Verification: node --test tests/v19-scoped-media.test.mjs;
node tests/v19-scoped-media-browser-pilot.mjs. Eight isolated sites,
63 browser views, 36 verified image placements across viewports, 27
intentional exclusions, 52 backend checks, exact image bytes and caption
layout, four distinct assets; all 21 local public routes withdrawn.
