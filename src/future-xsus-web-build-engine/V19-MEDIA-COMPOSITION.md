# XSUS Web V19.5 — responsive premium media composition

The scoped image engine now supports explicit visual composition per named
page, in all three languages. The illustration itself remains pinned,
localized and compatible with the reviewed business.

Examples (one image and layout directive per page):
- Image on page "Home": bistro table
- Media layout on page "Home": cinematic
- Imazh në faqen "Menuja": picë
- Kompozimi i imazhit në faqen "Menuja": editorial
- Image sur la page "Expositions": galerie d’art
- Composition de l’image sur la page "Expositions": encadré

Three distinct compositions: framed preserves the entire image in a
bounded frame; editorial places the disclosure alongside the illustration
on desktop and stacks it on tablet/phone; cinematic provides a 16:9
ambient image at large widths and an uncropped 3:2 image on mobile.
Cinematic is deliberately rejected for detail subjects such as artworks
or dishes. These options use a separate direct editorial band following
the existing introduction, rather than overlaying hero copy.

Automatically use bounded editorial (detail) or framed (ambient)
presentation for compact scoped images placed outside hero art. Full-sized
original or unscoped owner images keep their previous behavior. No image
is enlarged above 125% intrinsic width in these compact compositions.
No new runtime dependencies, external photos, scripts or services.

Every candidate must preserve exact localized stock figure and placement,
match the composition marker and exact style, pass source/audit/publication
checks, and remain within V19.4's existing byte and project limits. Explicit
unknown, duplicate, incompatible or missing-page instructions clarify
rather than inventing a layout. Business source and saved projects are
not rewritten.
