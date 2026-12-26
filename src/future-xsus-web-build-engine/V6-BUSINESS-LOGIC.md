# XSUS Web V6 — Phase 1: server-authoritative business logic

V5 numeric estimates ran locally in the visitor browser. V6 adds an explicit
business rule compiler to the existing owner/project-scoped collection
engine: derived numeric record fields, conditional numeric calculations,
and acceptance constraints enforced by the actual server on create/update
and public collection submissions. Existing V1/V2 collection schemas keep
their exact identity and behavior. No new infrastructure or payment processor.

Example in Albanian (a quote and budget decision, not a financial transaction):

```text
Krijo website profesional për servis me 2 faqe: Kreu, Oferta. Pa pagesa online.
Koleksion të dhënash: Ofertat
Fushat: Sasia = numër i plotë 1-100; Çmimi = dhjetor 1-1000; Buxheti = dhjetor 1-100000
Aksesi: privat
Rregullat: maksimum 30
Rregulla biznesi: Llogarit Nëntotali si Sasia shumëzuar me Çmimi; Llogarit Zbritja si Nëntotali shumëzuar me dhjetë për qind kur Sasia të paktën dhjetë, përndryshe Nëntotali shumëzuar me 0; Llogarit Totali si Nëntotali minus Zbritja; Prano vetëm nëse Totali nuk kalon Buxheti
Faqja e koleksionit: Oferta
```

Ten units at 20 with budget 180 generates subtotal 200, discount 20, total
180. Budget 179 is rejected atomically. Editing the pending record to
nine units recomputes subtotal 180, discount 0, total 180. The owner sees
the three server-computed result fields and the constraint in the dashboard;
they cannot submit the computed fields themselves. A rejected rule leaves
the existing record/revision unchanged and retains entered values in the form.
The owner still approves or rejects pending records deliberately.

English:
`Business rules: Calculate Total as Quantity times Price; Accept only if Total <= Budget`.
French:
`Règles métier: Calculez Total comme Quantité multiplié par Prix; Acceptez seulement si Total <= Budget`.

The parser supports named required integer/decimal fields, up to four derived
fields and four acceptance guards per collection (at most eight fields total).
Derived expressions use the existing bounded arithmetic AST with one/two
threshold conditions, AND/OR and lazy branches. A guard may compare fields or
a field and a numeric literal, with one or two predicates. Names and written
numeric thresholds/percentages are resolved in SQ/EN/FR. Unknown terms,
optional numeric dependencies, cycles, unsupported statements and arbitrary
code are rejected. Numeric results are finite, bounded to magnitude 1e12,
rounded consistently to 12 significant digits; no currency conversion,
commercial rounding or tax semantics are inferred. A division by zero or
failed guard results in an explicit 422, never a successful record.

For public request collections, only actual input fields are rendered, then
the exact same server validation applies; computed inputs supplied by a
client are rejected. Private preview forms stay disabled. Stored values are
recomputed on storage verification to detect disagreement with their schema.
Access remains owner/project-isolated, revision-checked and idempotent.
References retain existing private-only behavior. Changing a schema creates
a new identity; automated migration and broader data relationships belong
to the next phase. No arbitrary SQL, unrestricted code execution, inventory
movement, notification delivery, or new role authorization is introduced.
