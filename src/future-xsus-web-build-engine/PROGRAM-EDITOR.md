# XSUS Web V4 — intelligent generated-code editor

The editor transforms an explicit multilingual change request into an atomic
transaction on the saved numerical dependency graph. It validates the final
graph and recompiles its HTML, scoped CSS and original JavaScript artifact.
The rest of the website is byte-identical except for the shared generated
program JS and an append-only stylesheet of scoped layouts. Existing
calculators, FAQ, filters, components and private collection schemas remain
unchanged; no data store or publication is mutated. Unknown targets, duplicate
names, dangling references and cycles ask for clarification.

Example:
```
Ndrysho programin "Oferta" në faqen "Kreu":
Ndrysho formulën e "TVSH" në "Nëntotali shumëzuar me 10%";
Shto rezultatin "Zbritja" me formulën "Nëntotali shumëzuar me 5%";
Ndrysho formulën e "Totali" në "Nëntotali plus TVSH minus Zbritja";
Paraqitja me një kolonë.
```
English: Edit program "Quote" on page "Home": Change formula of "Tax" to
"Subtotal times 10%"; Set layout to one column.
French: Modifiez le programme "Devis" sur la page "Accueil": Modifiez la
formule de "Taxe" en "Base multiplié par 10%"; Disposition en une colonne.

Supported operations: change an unambiguous explicitly encoded percentage in ordinary language (e.g. `Ndrysho përqindjen e "TVSH" në pesëmbëdhjetë për qind`), change a formula (including declared conditions), add or
remove inputs/results, rename their labels (stable keys), reorder results,
rename the program, and choose one-column, two-column, compact or automatic
layout. Up to eight operations across up to four explicitly named programs.
Multiple program groups begin with another explicit header. All formulas are
compiled against the final node set. A removed result/input requires explicit
rewrites of every affected formula; no formula is silently guessed. Subsequent
supported operations may use the last approved section context.

Server independently replays the exact request against the owner's saved source
and rejects forged candidates. Client independently checks target regions,
canonical JS and the exact CSS extension. Functional impact reports changes in
result definitions, dependencies, layout and shared runtime. Private proposal
verification is required even if not requested by an old client; it tests all
outputs with eight synthetic cases per program and publication rendering across
three viewports. The owner must accept the verified revision. These checks are
bounded and do not claim universal verification or unrestricted arbitrary code
generation. Backend records are not included in the edit candidate.
