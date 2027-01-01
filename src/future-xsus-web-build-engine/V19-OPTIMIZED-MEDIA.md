# XSUS Web V19.4 — adaptive illustrative image budget

Scoped media uses 13 pinned original 720×480 JPEG illustrations and 13
derived 384×256 compact JPEGs (maximum 18,000 raw bytes each). Their
parent/source hashes and actual JPEG dimensions are verified at startup.
The originals' files, provenance and localized disclosure are untouched.
The derivatives are committed assets, not a network image service. The
offline build script uses Pillow; no new runtime packages or external feeds.

For at most three requested page images, try combinations by the number of
original-resolution illustrations, preferring to retain the home image
when otherwise tied. Each candidate is built independently from the reviewed
draft and evaluated by the same real design and engineering pipeline. Only
return a candidate that satisfies every explicit source/visual requirement,
passes the scoped media verification and fits the existing 248,000-byte
serialized source cap. The existing per-file and insertion limits remain.
Do not truncate source, remove requested images, modify owner photographs,
or claim compact images are full-resolution. Unsupported requirements fail
closed with clarification. Existing saved projects are not rewritten.

Regression: all 13 parent/derivative pairs; localized disclosure and byte
identity; tampered source/report rejection; original retained when feasible;
three-page, three-illustration restaurant with reservation collection in
SQ/EN/FR; two-illustration structured museum with signature design;
owner-photo protection; unchanged business schema and source; actual
Chromium/HTTP publication on loopback with cleanup.
