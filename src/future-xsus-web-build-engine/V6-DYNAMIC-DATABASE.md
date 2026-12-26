# XSUS Web V6 — Phase 2: dynamic relational data

Extend the existing owner/project-scoped collection store with V4 schemas.
A required private reference can now supply a required numeric value from an
approved linked record, including a calculated value on the target table.
The server resolves the reference during create/update, never accepts the
lookup value from a caller, and passes it into Phase 1 business logic.
Composite uniqueness additionally enforces an explicitly declared
combination of required fields instead of falsely treating each as unique.
Existing V1/V2/V3 schemas retain exact fingerprints and behavior.

```text
Krijo website profesional me 2 faqe: Kreu, Porositë. Pa pagesa online.
Koleksion të dhënash: Porositë
Fushat: Klienti = Lidhje(Klientët|Email); Produkti = Lidhje(Produktet|Kodi); Sasia = numër i plotë 1-50; Çmimi njësi = Merr nga Produkti sipas Çmimi; Buxheti = dhjetor 1-10000
Aksesi: privat
Rregullat: unik së bashku Klienti, Produkti; maksimum 30
Rregulla biznesi: Llogarit Totali si Sasia shumëzuar me Çmimi njësi; Prano vetëm nëse Totali <= Buxheti
Faqja e koleksionit: Porositë
Koleksion të dhënash: Klientët
Fushat: Emri = tekst; Email = email
Aksesi: privat
Rregullat: unik Email; maksimum 30
Koleksion të dhënash: Produktet
Fushat: Kodi = tekst; Çmimi = dhjetor 1-1000
Aksesi: privat
Rregullat: unik Kodi; maksimum 30
```

With a product approved at 12.50, four units produce a server-derived unit
price 12.50 and total 50. Budget 49 is rejected. Two orders for the same
customer/product combination are rejected; the same customer with a
different product, or the same product with a different customer, is
permitted. Lookup and calculated fields are read-only in the dashboard.
The unique combination and relationship source are visible. Rejected
duplicates preserve input for correction. The linked approved target
cannot be edited or deleted while in use. The customer and product
records remain private and the price is rechecked on record updates
and storage verification.

Other declarations:
- English: `Daily price = Lookup(Equipment|Rate)`; `unique together Customer, Equipment`.
- French: `Prix unitaire = Valeur(Service|Prix)`; `unique ensemble Client, Service`.
- Albanian shorthand: `Çmimi njësi = Vlerë(Produkti|Çmimi)`.

The lookup's first name is a reference field in the current table, not a
table name; its second name is a required numeric field of the referenced
table. Those references must be approved and in the same project/owner state.
Reference definitions remain acyclic. Optional references, nonnumeric
lookups, public lookup forms, caller-supplied derived fields and cross-project
records are rejected. Up to three composite keys, each with 2–4 distinct
required input fields; groups may include references. Compound uniqueness
works for public request collections as well, but their forms contain no
private lookups. Derived server numeric fields are never submitted by visitors.
All writes remain revision-checked, idempotent and serialized.

This is generated relational data over the existing durable
project-scoped storage (Render disk), not a new SQL or Supabase database.
There is no automatic migration of existing schemas, live price rewriting,
inventory movement, payment, or arbitrary query execution. Approved source
records are immutable. Inventory and reservation transaction coordination
remain separately scheduled. Three multilingual real HTTP lifecycle tests
include lookup into a Phase 1 computed target, invalid budget, duplicate
tuple, foreign-project ID, approved record protection, unpublish and restart.
