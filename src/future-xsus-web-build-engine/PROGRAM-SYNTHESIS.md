# XSUS Web V4 — original bounded program synthesis
The compiler accepts custom numerical inputs and several independently defined or dependent outputs. It constructs a directed acyclic dependency graph, validates references and rejects missing inputs, duplicate aliases, cycles, unknown operators and arbitrary executable code. Definitions may be in any order; evaluation follows the graph. The original source includes responsive HTML, styles, a distinct JavaScript artifact with emitted arithmetic functions, and the graph. The public/private reviewed renderer runs a fixed CSP-pinned interpreter of the same validated graph, **not** arbitrary project JavaScript. Exported JS implements each output using compiled arithmetic and conditional expressions. Independent browser tests compare the exported functions and published interpreter against authored expected values.

Example (Albanian):
```
Krijo website për servis biçikletash. Pa pagesa online.
Mjet interaktiv: Oferta
Fushat: Orët; Tarifa; Materialet
Rezultatet: Totali = Nëntotali plus TVSH; Nëntotali = Orët shumëzuar me Tarifa plus Materialet; TVSH = Nëntotali shumëzuar me 20%
```
Equivalent English/French labels: `Interactive tool / Outil interactif`, `Fields / Champs`, `Results / Résultats`, optional `Tool page / Page de l’outil` (SQ: `Faqja e mjetit`). Semicolons separate fields and output definitions. Existing page paths can be specified. Explicit identifiers are also accepted, e.g. `hours=Hours` and `gross=Gross: subtotal + tax`. Use natural arithmetic phrases, symbols, percent, or `if(field >= number, yes, no)` (SQ `nëse(...)`, FR `si(...)`), with arithmetic references to declared inputs or outputs. No assumptions about real prices, tax rates, or other values are made. The example uses an explicitly supplied hypothetical 20% for QA, not tax advice.

Limits: up to four programs per project, one to eight numeric inputs, two to six outputs, up to 12 combined identifiers. No automatic backend, payments, network access, user-supplied scripts, loops, or trained neural generation. Blank or nonnumeric fields show guidance; undefined branches show an error without corrupting independent outputs. Explicitly limited to numeric graphs, not unrestricted software synthesis or arbitrary language interpretation. A new source-level edit of these programs is not yet a conversational edit capability. Generic edits must preserve graphs and their generated artifact. Quality checks use eight independent synthetic vectors per program, including empty and zero inputs; they do not prove all possible values or branches.
