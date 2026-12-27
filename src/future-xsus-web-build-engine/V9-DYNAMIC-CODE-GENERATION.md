# XSUS Web V9.3 — Dynamic Code Generation

The V9 engineering plan now drives generation of local interactive programs
with explicitly typed input domains, custom dependent formulas, original HTML
controls, responsive CSS and original JavaScript. No sector template or
hardcoded price is used to calculate results.

Example (EN):
    Interactive tool: Rental estimate
    Fields: Days [integer 1..30]; Package [choice Basic=10|Premium=20]; Extra [decimal 0..50]
    Results: Base = Days times Package; Total = Base plus Extra
    Tool page: index.html

SQ uses `numër i plotë`, `dhjetor`, `zgjedhje`; FR uses `entier`,
`décimal`, `choix`. Ordinary numeric fields remain supported unchanged.
Input domains are explicit: integers or decimals within an inclusive range,
or two to six named choices with distinct, finite numeric values. Missing,
ambiguous, unknown, duplicate or unbounded declarations ask for clarification.
Local estimates do not enable ordering, payment, submission, fiscal billing or
trust in client prices. Typed fields must remain within one tool for now;
cross-page transfer remains supported for the existing ordinary numeric
tools and a typed transfer request explicitly asks for clarification.

The compiler binds the typed numeric contract to each generated JS artifact
as a canonical numeric manifest, so changing a choice value or range changes
the exported code even if the arithmetic is unchanged. Generated source
contains only validated arithmetic, keys and numeric domains, never
executable user text or option labels. The HTML stores and renders the
escaped choice labels and actual select/number controls. The new, versioned
trusted runtime validates choices and range/integer boundaries even if a
visitor tampers with DOM options or input attributes; invalid values clear
results. Original V5–V9.2 runtime bytes and trusted published legacy scripts
are unchanged. Private Studio and publication use only the correct fixed,
audited interpreter under CSP, never arbitrary project scripts.
The plan and private program analysis record the actual connected source and
typed inputs. Editing an existing formula preserves its domain, and generated
source recovery includes the canonical typed styles.

Verification:
- Five new permanent source tests: EN/SQ/FR generation, graph/plan, invalid
  and forged domains, source recompilation, safe publication and legacy
  byte identity, deterministic and value-sensitive compiled artifact.
- Three permanent authenticated HTTP/browser (DOM) tests, one per locale:
  real exported code, private preview, public localhost release, QA probe
  positive and negative boundaries, persisted typed program and unpublish.
- Optional v9-typed-program-pilot.mjs: real Chromium for EN/SQ/FR at 390/768/
  1280 px; eight interactions each (72 in total), including dropdown
  switching, integer/decimal boundaries, responsive geometry and CSP.
  Local Future/Hyper transport is a controlled fixture. The engine's actual
  compiler, storage, server, preview and publication are used.
- Main tests verify native ESM source-byte parity with the engine, sandbox
  selection of V2 and absence of arbitrary project code execution, and real
  typed input changes. Existing V6–V8 and V9.1/9.2 remain preserved.
