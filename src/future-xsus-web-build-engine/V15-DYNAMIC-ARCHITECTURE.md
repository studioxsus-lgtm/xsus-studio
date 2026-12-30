# XSUS Web V15.2 — Dynamic Architecture

Named visitor journeys extend V15.1 hierarchical briefs. A single website can
contain multiple explicit visitor paths, and an individual path can branch and
converge. The generated page count/content and independently reviewed functional
definitions remain authoritative. The existing V13 anonymous journey syntax
continues to work for legacy prompts.

## Request example (SQ)

    Krijo website profesional për një punishte.
    ## Faqet: 5
    ### Kreu
    - Titulli: Zbulo punishten
    ### Materialet
    - Teksti: Përzgjedhja e materialeve bëhet me pronarin.
    ### Çmimet
    ### Kontakt
    ### Rezervime
    ## Kërkesat funksionale
    ### Vizitorët
    - kërkojnë një preventiv
    - kërkojnë një takim vetëm me konfirmim nga pronari
    ### Vizitorët nuk duhet
    - bëjnë porosi
    - paguajnë online
    ## Rrugëtimet e vizitorëve
    ### Krahaso materialet
    - Kreu → Materialet → Çmimet → Kontakt
    - Kreu → Çmimet → Kontakt
    ### Rezervo konsultim
    - Kreu → Materialet → Rezervime

EN uses "## Visitor journeys"; FR uses "## Parcours des visiteurs".
The V15.1 localized page/header syntax and explicit body fields remain supported.
Use the exact page title or generated relative route. The user may optionally
add the V15.1 functional logic block with V14 validated calculator/collection
declarations. If a numeric handoff is requested, its source and receiving pages
must be consecutive in at least one named journey.

## Boundaries

- 1–6 named journeys, 1–4 chains per journey (up to 12 in total), 2–12
  declared pages per chain. A journey has one entry and every terminating
  branch has no continuation in that same journey. Cycles, including cycles
  across different journeys, duplicate chains/names, missing/ambiguous pages,
  conflicting navigation directives or legacy anonymous journey combinations
  produce clarification. At most three next pages per journey at a node and
  six distinct next destinations across all journeys at a node.
- The compiler derives the actual navigation groups with each journey's own
  title and destination labels. Shared steps remain separately labelled for
  each journey. It verifies all generated sections, link labels, paths, order,
  terminal nodes and numeric handoff dependencies before storing the draft.
- The server stores the original verified plan in private project memory.
  Current source conformity is recomputed from actual source; code changes
  can invalidate the original plan without erasing history. The Studio's
  Project memory view displays the named routes and whether the saved source
  still matches, with client-side source checks. It is not a permission grant,
  publication approval or server-side transaction.
- No arbitrary code execution, external destination links, credentials, public
  access to private collection rows, or payment processing. Server rules,
  data validation, existing public publishing approval and V14 functional
  constraints remain independent.
- Regression: node --test tests/v15-named-architecture.test.mjs. Browser
  acceptance: node tests/v15-named-architecture-browser-pilot.mjs, using real
  generated source, local HTTP and Chromium with controlled core responses.
  Separate named-handoff acceptance: node tests/v15-named-handoff-browser-pilot.mjs.
  It drives the generated numeric transfer, follows the correctly named next
  route and rejects a tampered transfer hash in each language/device.
