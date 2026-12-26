# XSUS Web V8 · Phase 1 — Business Intelligence
A bounded multilingual goal compiler translates explicit business objectives
into reviewed V6 capabilities and a private owner-facing goal report, while
preserving V7's design pipeline. It does not execute business transactions
during generation, invent prices/dates, authorize another user, or authorize
publication. Online payments remain inactive.

Examples (one goal sentence on its own line):
- EN: Create a bicycle repair website. No online payments.
  Business goals: receive quote requests and accept appointment requests
- SQ: Krijo website për dyqan biçikletash. Pa pagesa online.
  Qëllimet e biznesit: shfaqë produktet dhe menaxhojë stokun
- FR: Créez un site professionnel pour une boutique. Sans paiement en ligne.
  Objectifs de l’entreprise : accepter des commandes et gérer le stock

The goal families are contact/quote enquiries (ordinary owner inbox, not
a formal quote generator), booking requests (owner confirmation), catalogue
display, order requests (stock-safe server operations, no online payments),
and owner-managed inventory. Exact goal clauses are recognized in EN/SQ/FR
and sent as canonical capability requirements to the independent reviewed
core pipeline. Generation checks for actual connected source routes; a
strict structure that cannot contain the requested function is rejected.
Mixed unsupported goals, ambiguous operations and conflicting existing
exclusions require clarification, not half-completed generation. Catalog or
inventory alone cannot enable order requests. Other explicit order requests
in the base brief/ordered journey retain authority.

The version origin stores only goal IDs, not user business data. The report
rechecks saved source on every revision and provides routes, actors,
existing owner actions and prerequisites; it makes no claim that opening
hours, stock, price or publication have been verified. This is separate
from the actual production quality and publication gates. No new database
service, role grant, external requests or payment processor is introduced.

Next phases extend the actual business operations beyond this bounded V6
bridge. Faturim/CRM/advanced HR or business automation are not enabled by
phase 1. Existing collection/workflow testing, role checks and V7 visual
diversity retain their own tests. The new isolated HTTP integration test
uses actual contact, reservation, order and stock routes with disposable
test data, checks private memory and unpublishes each temporary release.
