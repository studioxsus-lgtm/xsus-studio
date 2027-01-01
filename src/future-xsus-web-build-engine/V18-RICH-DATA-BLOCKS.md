# XSUS Web V18.8 — Rich structured data generation

The engine now accepts explicit multi-line data blocks for interactive sortable
tables and exclusive FAQ accordions in Albanian, English and French. Owners can
enter whole rows without quoting every value, inside an ordinary brief or
inside the Interactive components block of a structured website request.

Example:

    - Sortable comparison table: Prices
      Columns: Package | Days | Price
      Row: Basic | 2 | 25 EUR
      Row: Premium | 5 | 50 EUR
      Component page: Prices
    - Accordion FAQ: Questions
      Question: Can I compare packages? | Use the column headings to sort.
      Question: Are online payments enabled? | No.
      Component page: Prices

Use the equivalent labels Tabelë krahasimi me renditje, Kolonat, Rreshti,
Faqja e komponentit, FAQ me harmonikë and Pyetje in Albanian; Tableau
comparatif triable, Colonnes, Ligne, Page du composant, FAQ accordéon and
Question in French. Separate actual cell values using |. The explicit page
field is required for rich blocks. Use quoted prose when a literal value
contains the separator. Legacy standard table and FAQ formats remain valid.

The data, labels and exact page are preserved: no invented prices, inferred
missing fields, external execution or automatic publication. The parser
rejects malformed, duplicate or incomplete definitions and unknown page
targets before generation of structured briefs. Both syntax forms compile into
the same reviewed table/FAQ contracts and pinned runtime. Existing versions,
private records, security gates and payments are unchanged.

Run `node --test tests/v18-rich-blocks.test.mjs`, and
`node tests/v18-rich-components-browser-pilot.mjs --v18-blocks`. The latter
exercises authenticated stores, loopback-only publication, offline exports
and actual browser interactions on three devices in all three languages.
