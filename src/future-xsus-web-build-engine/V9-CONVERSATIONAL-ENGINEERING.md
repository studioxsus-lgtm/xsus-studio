# XSUS Web V9.4 — Conversational Engineering

The existing saved-program editor now supports compound changes to typed
input ranges and choice options, mixed with previous graph/formula edits.
It operates on the verified saved graph, not unrestricted generated code.

Examples (the tool and field names must exist):
- EN: In tool "Rental estimate", set range of "Days" to 1..45 and change value of option "Premium" in "Package" to 25 and change formula of "Total" to "Base plus Extra plus 5".
- SQ: Në mjetin "Oferta", ndrysho kufijtë e fushës "Ditët" në 1 deri 45 dhe ndrysho vlerën e opsionit "Premium" të fushës "Paketa" në 25 dhe ndrysho formulën e "Totali" në "Baza plus Shtesa plus 5".
- FR: Dans le programme « Estimation », modifiez les limites de « Jours » à 1..45 et modifiez la valeur de l’option « Premium » du champ « Offre » à 25 et modifiez la formule de « Total » en « Base plus Supplément plus 5 ».

The existing explicit “Edit program …:” syntax and semicolon-separated
multi-target requests remain supported. Following a saved edit the focused
program supports follow-up commands, e.g. Add option "Family" in "Package"
with value 35 and rename option "Premium" in "Package" to "Gold".
Choice options can be added, removed (minimum two), renamed or assigned an
explicit distinct numeric value. Integer/decimal bounds keep their original
kind. Missing/ambiguous targets, conflicting edits, unsupported actions,
invalid domains, dangling/cyclic formulas and no-op edits are rejected.
Program fields still cannot authorize transactions or online payments;
typed tools cannot yet be linked across pages.

The whole proposal is replayed on the server against the current saved
revision, recompiles canonical HTML/JS, preserves unrelated blocks/data,
and must pass static/browser quality verification before owner approval.
The client derives exact old/new domain values from verified source and
shows them before approval. The previous version is unchanged and can
be restored. There is no automatic publication.
Tests include SQ/EN/FR, real isolated HTTP/DOM, a Chromium pilot with three
viewports, historical revision, forged/stale proposal rejection, private
collection preservation and unchanged legacy runtime.
