# Connected visitor workflows
The public renderer connects a reviewed wizard to the website's real enabled
services. It uses fixed, CSP-hashed JavaScript; all actions require a visitor
click and none submits a request or writes browser storage. The existing
contact, booking and order handlers remain the only submission endpoints.
No payment integration is added.

## Example (Albanian)
Create a single-page restaurant website containing the Home, Menu,
Reservations and Contact sections. Configure the booking schedule and capacity,
add public catalogue items named Pica and Sallatë, and enable catalogue/order
publication only when desired. Generate or add the following wizard:
```
Shto një udhëzues me hapa "Planifiko vizitën" në faqen "Kreu": "Numri i personave" me opsionet "2", "4"; "Artikulli" me opsionet "Pica", "Sallatë"; "Sasia" me opsionet "1", "2".
```
On the real publication preview, complete the wizard. Copy its summary into
the contact draft, apply its explicit guest count or set its exact published
product and quantity in the basket. The visitor can edit the form before
submitting on the public website. Product inquiry buttons are available when
a catalogue and contact form share the same page. Other enabled services on
different pages get ordinary navigation links; selections and personal data
are not transported across pages.

Supported explicit field labels include Number of guests / Numri i personave /
Nombre de personnes, Product / Artikulli / Article and Quantity / Sasia /
Quantité. Ambiguous forms, unmatched catalogue items, unavailable quantities
and existing nonempty fields are not overwritten. The message is appended
without duplication and never truncated. Preview has no release/request token
and cannot submit. Real booking still requires owner confirmation and
capacity/schedule checks; order requests reserve server-validated stock.
Standalone exported source does not include these backend-dependent public
forms; use the publication preview to test the complete linked workflow.

## Tests
Engine regression uses the Node standard library. The separate GitHub DOM
suite uses the repository's existing jsdom development dependency:
```sh
npm install --no-audit --no-fund --no-package-lock
node --test src/future-xsus-web-build-engine/tests/browser/*.test.mjs
```
These tests run actual localized wizard and linking scripts, serialize their
HTML forms, submit to an isolated persistent HTTP gateway, and verify records,
stock, pending reservations, privacy and disabled private submission. They
are not a replacement for viewport tests in Studio.
