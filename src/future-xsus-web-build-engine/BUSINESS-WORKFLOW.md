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

## Editing linked guides with AI
Use the existing project editor, not Generate new website. Supported actions:
add, remove or rename an option; add, remove, rename or reorder a step.
A named guide may be disambiguated by page, and "this guide" refers only to the
last accepted guide in saved project memory. Example:
```
Ndrysho opsionin "2" në "3" në hapin "Sasia" në udhëzuesin "Planifiko vizitën";
Riemërto hapin "Numri i personave" në "Persona" në këtë udhëzues;
Zhvendos hapin "Sasia" para hapit "Artikulli" në këtë udhëzues.
```
The three changes are one proposal, not three writes. Existing linked
business labels cannot be silently removed or changed to unrelated roles;
guest and basket counts remain actual integers 1–100. The stock and booking
confirmation rules still run on the server. Candidate bytes are independently
replayed from the saved version; the exact shared JavaScript remains unchanged.

To apply the same edit to two pages with the same named guide:
```
Në faqet "Kreu" dhe "Vizitat", shto opsionin "Miq" në hapin "Grupi" në udhëzuesin "Planifiko vizitën";
Bëji faqet "Kreu" dhe "Vizitat" më elegante.
```
The request is accepted only if every target exists and every operation can
be applied. Other pages and functions are preserved. The grouped report
identifies changed pages, untouched page source and shared CSS. An ambiguous
guide or invalid option aborts the entire proposal. No automatic publication.

## Professional verification
The saved-version publication quality audit now derives business test cases
from the actual enabled forms, the canonical guide steps and the selected
public catalogue snapshot, rather than counting only the guide navigation.
For each linked guide it checks draft copy and duplication/length limits,
guest selection and preservation, available order quantity and independently
calculated total, non-overwriting and unavailable options where present, and
blocked private submission. The private quality iframe restores the initial
form values and emits only fixed diagnostic codes and aggregate counts.
The checked device report shows the number of business cases within the
functional total. It does not publish or submit anything. The proposal audit
still uses an empty business snapshot and does not claim inventory checks.

The Node and DOM-plus-HTTP regression suite covers Albanian restaurant,
English bicycle repair workshop, and French hotel workflows. It runs the
actual private quality probe, deliberately removes the contact action to
confirm a failed result, and checks actual isolated HTTP submissions,
server-side stock/capacity, owner isolation, and saved-edit persistence.
This is a bounded test of supported workflow paths, not certification of
arbitrary generated websites or a full security audit.
