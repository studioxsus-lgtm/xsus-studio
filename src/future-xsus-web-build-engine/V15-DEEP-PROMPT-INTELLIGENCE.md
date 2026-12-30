# XSUS Web V15.1 — Deep Prompt Intelligence

V15.1 introduces a hierarchical specification compiler in the existing Future
XSUS Web Build Engine. It understands an explicit Markdown outline (a common
format for long AI-generated briefs), separates literal site copy from real
visitor/owner requirements, and delegates bounded programs and relational
data definitions to the already-audited V14 compilers. It does **not** create
an unrestricted language model or execute arbitrary requested code.

## Example (English; use EN in Project settings)

    Create a professional website for a print workshop.
    ## Pages: 4
    ### 1. Home
    - Heading: Print with care
    - Text: We discuss every print project.
    - Button: See prices | Prices
    #### About
    - Text: Choose paper and ink during consultation.
    - Card: Premium paper | Select paper with the owner.
    - Layout: split
    ### 2. Prices
    - Heading: Calculate materials
    - Text: The result is an estimate, not an invoice.
    ### 3. Contact
    - Heading: Request a quote
    ### 4. Reservations
    - Heading: Request a booking
    ## Functional requirements
    ### Visitors
    - request a quote
    - request a reservation with owner confirmation
    ### Owner
    - manage reservation requests
    ### Visitors must not
    - place orders
    - pay online
    ## Functional logic
    - Add a multi-variable calculator called Paint estimate.
    - Visitors enter Width as a decimal number from one to twenty.
    - Visitors enter Height as a decimal number from one to ten.
    - Visitors enter Coverage as a decimal number from one to fifteen.
    - Visitors enter Rate as a decimal number from two to fifty.
    - Calculate Total by multiplying Litres by Rate.
    - Calculate Area by multiplying Width by Height.
    - Calculate Litres by dividing Area by Coverage.
    - Show the calculator on the Prices page.

SQ: "## Faqet", "## Kërkesat funksionale",
"### Vizitorët", "### Pronari", "### Vizitorët nuk duhet",
"## Logjika funksionale". FR: "## Pages du site",
"## Exigences fonctionnelles", "### Visiteurs", "### Propriétaire",
"### Visiteurs ne doivent pas", "## Logique fonctionnelle".
The corresponding localized natural verbs and explicit content labels are
supported by the language grammars. A flat functional list may state a
complete supported role sentence instead of inheriting a role heading.

## Guarantees and limits

- Structure is opt-in via the Markdown pages header; unchanged V6–V14
  requests continue through their existing path. Explicit page count and
  numbered headings are checked; 2–30 uniquely named pages. Optional nested
  sections, exact labeled headings/text/cards/buttons/layouts. Literal
  blockquotes are copy, not commands. Unknown field or instruction, duplicate
  heading, malformed or missing destination, conflicting grant/exclusion and
  unsupported action result in clarification rather than a silent substitute.
- Role headings give scope only to their own bullet actions. Permission,
  pricing, formulas and data are lowered into existing validated source
  compilers; no new payment or arbitrary JS execution privileges. Logic
  must be completely consumed, bounded and refer to a declared page.
- Existing Future/Hyper review remains independent. Compiler validates actual
  page/section order, copy, linked CTA destinations, requested business
  features, exclusions and generated formula/table contracts. The persistent
  runtime rechecks the generated source before storing it and records the
  declared page names and count in existing private project memory.
- Operational contact/reservation requests require approved publication;
  bookings require configured owner capacity/hours and confirmation.
  Payment processing remains off. No database or infrastructure change.
- Run node --test tests/v15-deep-prompt-intelligence.test.mjs to verify positive,
  alternative formatting, ambiguous and malicious requests, tampered source,
  authenticated HTTP, private memory, operation boundaries and reopening.
  Run node tests/v15-deep-prompt-browser-pilot.mjs for a separate real Chromium
  and loopback gateway test across SQ/EN/FR, formula, collection and combined variants
  at 390/768/1280px. Upstream transport is controlled for isolated tests.
