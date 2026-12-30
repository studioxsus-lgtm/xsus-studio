# XSUS Web V13.5 — Dynamic Business Logic

The existing collection compiler now supports conditional obligations in SQ,
EN and FR. Before V13.5, numeric comparisons operated on required numbers;
a delivery choice could not make an otherwise optional address mandatory.

Example (no online payment, no external database):

```
Data collection: Equipment requests
Fields: Method = choice(Pickup|Delivery); Address? = text; Units = integer 1-30; Rate = decimal 1-500; Budget = decimal 1-20000
Access: public requests
Rules: maximum 30
Business rules: Calculate Total as Units times Rate; Require Address is provided and Total <= Budget when Method == "Delivery"; Require Units <= 10 when Method == "Pickup"
Collection page: Requests
```

SQ: `Kërko Adresa është plotësuar dhe Totali <= Buxheti kur Mënyra == "Dërgesë"`.
FR: `Exigez Adresse est renseignée et Total <= Budget lorsque Mode == "Livraison"`.

Each trigger and consequence accepts one or two typed conditions (AND or OR).
Choice equality/inequality uses a required declared choice with an exact
quoted option. Presence checks apply to optional declared text, email, date,
integer, decimal or choice fields. Numeric comparisons use existing required
numeric or derived fields. Zero is present; blank normalized text is absent.
A false trigger makes the obligation inactive. All active consequences must
hold after server-derived calculations. Unknown, contradictory syntax, extra
conditions, optional choice comparisons and injected schema keys are refused.

Saved schema fingerprints include the new predicates. The existing storage,
revision, roles, approval, capacity and workflow contracts remain unchanged.
Owner create/update and public submissions use the same normalized
validation. Rejected requests do not change records/revisions; clients cannot
supply computed totals. Public forms explain conditions from the saved schema,
not from unsanitized prompt text. Existing forms without obligations are
unchanged. No executable user code or SQL, online processing, payments, or
external service. This is bounded compilation, not a general-purpose model.

Verification: unit matrix (480 combinations in three languages), HTTP
create/update rejection and persistence tests, isolated Chromium form tests.
