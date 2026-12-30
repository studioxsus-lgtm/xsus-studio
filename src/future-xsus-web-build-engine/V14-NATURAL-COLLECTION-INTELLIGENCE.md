# XSUS Web V14.5 — server-authoritative natural business rules

V14.5 converts explicitly named data requirements, typed fields, calculations
and conditional business obligations written in EN/SQ/FR into the existing
collection compiler. It uses the same canonical saved schema, authenticated
owner endpoints, server calculation/validation, persisted records, existing
publication gate and database/collection protections. No new database,
payment processor, network integration or executable prompt text is added.

Example:

> Create a website for a printing workshop. Two pages: Home, Requests. No online payments.
> Create a private data collection called Print requests.
> Record Method as a required choice between "Pickup" and "Delivery".
> Record Address as optional text.
> Record Copies as a required whole number from one to one hundred.
> Record Rate as a required decimal number from one to fifty.
> Record Budget as a required decimal number from one to 5000.
> Limit the collection to thirty records.
> Calculate Base by multiplying Copies by Rate.
> If Copies is at least ten, set Discount to 10 percent of Base, otherwise set it to zero.
> Calculate Total by subtracting Discount from Base.
> Require Address is provided and Total is at most Budget when Method equals "Delivery".
> Require Copies is at most twenty when Method equals "Pickup".
> Manage the collection on the Requests page.

SQ: "Krijo një koleksion privat me emrin Porosite e drurit.",
"Regjistro Sasia si numër i plotë të detyrueshëm nga një deri në njëqind.",
"Kërko Adresa është plotësuar dhe Totali nuk kalon Buxheti kur Menyra është \"Dergese\"."
FR: "Créez une collection de données privée nommée Demandes couture.",
"Enregistrez Quantité comme nombre entier obligatoire de un à trente.",
"Exigez Adresse est renseignée et Total ne dépasse pas Budget lorsque Mode est \"Livraison\"."
See complete runnable fixtures for the three different sets of rules.

Every named collection must declare private or public-request access, fields
with required/optional type (text, email, date, integer/decimal with explicit
bounds, or quoted choices), record limit, destination page, and one or more
calculation/acceptance rules. Optional unique-field rules are supported.
Natural binary operations and V14.3's bounded named conditional results
are lowered to the validated arithmetic AST; numerical acceptance guards and
conditional obligations use the existing typed comparison schema. Limits are
the existing storage contract's four collections, eight total fields per
collection, four computed fields, four constraints and 250 records per
collection. Both server and owner interfaces use the approved schema.
Unknown references, invalid types, missing branches, missing values, invalid
ranges, cycles, unsupported instructions and unauthorized writes fail closed.
Calculated values are server-owned and cannot be supplied by the client.

This is a bounded compositional language compiler. Native structured schemas
remain available for relational links, lookups, capacity and workflow
automation. No arbitrary SQL, external payments, inferred business rules,
or automatic public submissions are introduced. Public request forms require
explicit access, visitor consent and a separately approved publication.
Private collective records and values never appear in the public output.

Verification:
- `node --test tests/v14-natural-collection-intelligence.test.mjs`: multilingual
  generation, calculated values, compound rules, malformed inputs, owner HTTP
  creates/updates, forged fields, cross-account refusal, atomic rejection and
  persistence after reopening.
- `node tests/v14-natural-collection-browser-pilot.mjs`: real isolated
  loopback publication, three locales and three device sizes, actual form
  submissions both accepted and refused, persisted computed data, withdrawal.
- Existing engine regression runner and HTTP/DOM suite.
