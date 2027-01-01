# XSUS Web V20.2 — combined complex website generation

A new explicit private-management outline permits a single, readable request
to combine visitor pages, named journeys, multi-result calculators,
interactive content, owner-side collections, approved-record reports, private
read APIs and a private dashboard. Five named API fields can appear in any
order. Dashboard widgets are individual bullets. Both the authenticated
preflight and actual generation lower the new syntax to the same audited,
bounded contracts; no arbitrary code, SQL, external I/O, payments or access
changes. Missing or duplicate fields, public APIs, wrong private bindings
and conflicts with the older API syntax fail before either core runs.
Existing prompts are unchanged. Public rendering never includes private
records or analytics endpoints.

## Albanian complete example

```text
Krijo website profesional për një punishte druri.
## Faqet: 3
### Kreu
### Kërkesat
### Çmimet
## Logjika funksionale
- Krijo një koleksion privat me emrin Kërkesa druri.
- Regjistro Kodi si tekst të detyrueshëm.
- Regjistro Mënyra si zgjedhje të detyrueshme midis "Tërheqje" dhe "Dërgesë".
- Regjistro Sasia si numër i plotë të detyrueshëm nga një deri në njëqind.
- Regjistro Tarifa si numër dhjetor të detyrueshëm nga një deri në pesëdhjetë.
- Regjistro Transporti si numër dhjetor të detyrueshëm nga zero deri në pesëdhjetë.
- Regjistro Buxheti si numër dhjetor të detyrueshëm nga një deri në 5000.
- Bëje Kodi unik.
- Kufizo koleksionin në tridhjetë regjistra.
- Përdor konstanten Norma = 0,8.
- Llogarit Totali me formulën (Sasia * Tarifa + Transporti) * Norma.
- Prano vetëm nëse Totali <= Buxheti.
- Krijo raport privat me emrin Totale të miratuara duke mbledhur Totali për regjistrat e miratuar të grupuar sipas Mënyra.
- Krijo raport privat me emrin Mesatarja e miratuar duke mesatarizuar Totali për regjistrat e miratuar.
- Krijo raport privat me emrin Numri në pritje duke numëruar regjistrat në pritje.
- Menaxho koleksionin në faqen Kërkesat.
- Shto një kalkulator me disa variabla me emrin Oferta e servisit.
- Klientët vendosin Orët si numër i plotë nga një deri në njëzet.
- Klientët zgjedhin Paketa nga Bazë=12 | Premium=20 | Sport=28.
- Klientët vendosin Pjesët si numër dhjetor nga zero deri në pesëdhjetë.
- Llogarit Totali me formulën (Baza + Pjesët) * 0,9.
- Llogarit Baza me formulën Orët * (Paketa + 3).
- Llogarit Zbritja me formulën Baza + Pjesët - Totali.
- Përdor një kompozim me një kolonë për kalkulatorin.
- Shfaqe në faqen Çmimet.
## Menaxhimi privat
### Panel privat: "Paneli i punishtes"
- tregues "Mesatarja e ofertës" nga raporti "Mesatarja e miratuar" në koleksionin "Kërkesa druri"
- tregues "Kërkesa në pritje" nga raporti "Numri në pritje" në koleksionin "Kërkesa druri"
- grafik "Totali sipas mënyrës" nga raporti "Totale të miratuara" në koleksionin "Kërkesa druri"
- tabelë "Ofertat e miratuara" nga API "Ofertat"
### API private: "Ofertat"
- rendit: "Totali" zbritës
- fushat: "Kodi", "Totali"
- kufiri: 2
- koleksioni: "Kërkesa druri"
- statusi: miratuar
### API private: "Kodet në pritje"
- rendit: "Kodi" rritës
- fushat: "Kodi"
- kufiri: 1
- koleksioni: "Kërkesa druri"
- statusi: në pritje
## Komponentët interaktivë
- Tabelë krahasimi me renditje: Krahasimi i shërbimeve
Kolonat: Shërbimi | Ditët | Çmimi | Niveli
Rreshti: Servisi B | 10 | 100 EUR | Avancuar
Rreshti: Servisi A | 2 | 25 EUR | Bazë
Rreshti: Servisi C | 2 | 25 EUR | Avancuar
Rreshti: Servisi D | 5 | 50 EUR | Standard
Faqja e komponentit: Kreu
- FAQ me harmonikë: Pyetje për shërbimet
Pyetje: Si të zgjedh? | Krahaso rreshtat.
Pyetje: A kërkohet pagesë? | Jo. Vetëm informacion.
Pyetje: A ka detaje? | Hap pyetjen.
Faqja e komponentit: Çmimet
## Rrugëtimet e vizitorëve
### Llogarit dhe kontakto
- Kreu → Çmimet → Kërkesat
```

English uses ## Private management and ### Private API: "Name" or
### Private dashboard: "Name"; named API fields Collection, Fields, Status,
Sort, Limit. French uses ## Gestion privée, ### API privée: "Nom",
### Tableau de bord privé: "Nom"; Collection, Champs, Statut, Tri, Limite.
See the multilingual verification fixtures for full examples.

## Verification

Run `node --test tests/v20-complex-website.test.mjs` and
`node tests/v20-complex-website-browser-pilot.mjs` (requires playwright-core
and @sparticuz/chromium, or CHROMIUM_PATH). The latter uses actual Chromium,
HTTP gateway, isolated persistent store and synthetic records with fixture
core transport, loopback-only publication and withdrawal. No real user projects
or production quota are changed. Production deployment and health require
separate live verification.
