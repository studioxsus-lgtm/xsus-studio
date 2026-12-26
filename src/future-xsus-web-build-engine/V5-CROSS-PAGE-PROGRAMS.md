# XSUS Web V5 — cross-page numeric workflows

A generated website can explicitly pass selected numeric input values and
computed results into another interactive tool on a different page. Example:

```text
Krijo website profesional me 2 faqe: Kreu, Oferta. Pa pagesa online.
Mjet interaktiv: Llogaritja
Fushat: Orët; Tarifa
Rezultatet: Baza = Orët shumëzuar me Tarifa; Totali = Baza shumëzuar me 1.2
Faqja e mjetit: Kreu
Lidh mjetin me: Përmbledhja; Totali = Vlera; Orët = Kohëzgjatja
Mjet interaktiv: Përmbledhja
Fushat: Vlera; Shtesa; Kohëzgjatja
Rezultatet: Nëntotali = Vlera plus Shtesa; Përfundimi = Nëntotali shumëzuar me 1.1 plus Kohëzgjatja
Faqja e mjetit: Oferta
```

Equivalent declarations: `Transfer to: Estimate review; Total = Quote amount`
and `Transférer vers: Récapitulatif; Total = Montant`.
Names must refer to uniquely declared tools/fields. Up to four numeric mappings;
two distinct pages per pair, no chains or cycles. Unknown or ambiguous
destinations, invalid mappings, and mismatched reciprocal definitions fail closed.

The source link is offered only for valid numeric values. On explicit navigation
the receiving tool pre-fills the mapped inputs, validates each value, and
recalculates locally with its own formulas as other inputs are entered.
In published or exported pages, the fragment is scoped by a generated
project-specific identifier and exact field mapping; it is not sent to the
HTTP server, remains on reload, and is user-visible/editable. Values are
estimates, not server-validated commercial prices. Do not pass names, email,
identifiers, secrets, or other sensitive values. No storage, checkout, inventory
change, booking, or form submission is authorized by this transfer.
Separate private projects use different bindings. Malformed, duplicate,
out-of-range or unrelated transfer values are ignored atomically.
Existing independent program artifacts retain identical bytes.

In the Studio's normal, full-screen and proposal previews, only the checked
sandboxed interpreter sends the same numeric fragment to the parent using an
ephemeral channel. The parent checks the originating iframe, nonce, reciprocal
project declarations, destination page and exact numeric field map; it renders
a new local preview, never navigates the portal or submits a form. The separate
server-rendered visitor-quality preview retains its existing page selector and
explicitly notes the navigation limitation. Publication/preview remain separate.
