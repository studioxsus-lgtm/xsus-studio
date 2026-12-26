# XSUS Web V5 — coordinated AI code edits

The saved-program editor now supports explicit cross-page link creation,
remapping and removal, plus relative adjustments to existing outputs without
requiring users to supply replacement formulas. A request can combine these
with existing formula, component label and field operations on the two tools.

Albanian examples (names refer to real saved programs):
```text
Ndrysho programin "Llogaritja": Lidhe me programin "Përmbledhja" duke kaluar "Totali" me "Vlera", "Orët" me "Kohëzgjatja"
Ndrysho programin "Llogaritja": Rrit rezultatin Baza me dhjetë për qind; Rilidh fushat "Baza" me "Vlera", "Orët" me "Kohëzgjatja"; Ndrysho programin "Përmbledhja": Ul rezultatin Përfundimi me 5%
Ndrysho programin "Llogaritja": Hiq lidhjen ndërmjet faqeve
```

English: `Connect to program "Estimate review" transferring "Total" to "Quote amount"`,
`Remap transfer "Base" to "Quote amount"`, `Increase the result Base by ten percent`.
French: `Reliez au programme "Récapitulatif" en transférant "Total" vers "Montant"`,
`Remappez le transfert "Base" vers "Montant"`, `Augmentez le résultat Base de dix pour cent`.
The explicit sending program must be identified, and the receiving program must
exist on a different page. Creation requires both programs initially unlinked.
A transfer is a one-way numeric workflow, not a payment or trusted server price.

The editor resolves the final field graph atomically, adds the reciprocal
peer operation explicitly, recompiles the real HTML and numeric JavaScript,
and validates all original unrelated source bytes and collection definitions.
A user can remove an old field and remap its former connection in one request
if the final graph remains valid. Unknown fields, conflicting formulas,
duplicate destinations, ambiguous tools and unintended link changes fail
before any save. Relative percentages apply to both existing conditional
branches, preserving their predicates and dependency references.

Link creation derives a deterministic binding from the server-verified project
identity, source revision, pair and mapping; remapping rotates the prior
project-scoped binding. Old handoff links fail closed after remapping. The
server replays the exact request against the owner's saved source and revision,
and the client checks the reciprocal change and allowed paths. The proposal
requires the existing checked preview receipt before saving. The functional
impact report identifies both modified pages and transfer changes. The
cross-page behavior is independently exercised through the exported script
and isolated HTTP release; published visitor values remain editable estimates.

No general-purpose neural code generator or arbitrary JavaScript execution
is introduced; the existing bounded program compiler and safe private preview
are retained. Private records, payments and unrelated modules are unchanged.
