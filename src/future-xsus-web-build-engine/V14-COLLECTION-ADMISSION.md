# XSUS Web V14.8 — Conversational prospective collection rules

The owner can propose a minimum or maximum for an existing required integer/decimal field in an active private collection from **Data collections → AI table rules**. The rule is prospective: new records and edits of pending records must meet it. Existing rows, including approved, pending, allocated and workflow rows, remain exactly as saved. Reviewing an old pending row does not retroactively invalidate it; any newly generated downstream row must satisfy its own admission policy. No changes are made to source files, schema fingerprints, relations, calculations, stock, status, role grants or payments by applying a policy.

Examples (choose the exact table first):
* EN: `For new records, require "Quantity" to be at most five.`
* SQ: `Për regjistrat e rinj, kërko "Sasia" maksimumi pesë.`
* FR: `Pour les nouveaux dossiers, exigez que "Quantité" soit au plus cinq.`

An optional named table prefix must match the selected table. Existing native bounds and guards remain authoritative. Unsupported, ambiguous, public, optional, computed or unknown fields fail closed. Both minimum and maximum may be set through separate approved commands. Setting a bound back to its original declaration removes that additional restriction; neither bound can exceed the declared schema. There is no arbitrary script, schema migration or retroactive data mutation.

The owner reviews the exact before/after interval, existing count, and count outside the new interval (retained) before applying it. A five-minute opaque receipt binds owner, project, source version, collection identity and collection revision; approval is explicit, stale and cross-account requests fail. Policies are atomically persisted with the existing collection state, integrity checked, recovered by existing backups, and scoped to the unchanged schema identity (operational configuration, not an historical source-version edit). An archived schema retains its policies; restoring that exact schema retains its current operational policy. The owner must explicitly change the rule to revert it. No extra storage service.

All creation paths use the same validated store: owner, authorized member and generated workflow. Public schemas cannot carry policies. Pending edits enforce the policy too. If a derived record is refused, source review, inventory allocation and all downstream changes are rolled back before any state is persisted. Existing source-schema validation and exact record checks continue unchanged. The displayed source-only backend QA report does not certify operational policy; dedicated regression and production data-flow checks cover it.

## V14.9 — prospective conditional obligations

Owner of an active private collection can additionally propose up to four typed conditional obligations. The client opts in with `rule.propose` payload `{prompt,policyVersion:2}`; response capability is `admissionConditionVersion:1`. Existing range clients remain compatible. Examples:

- EN: For new records, when "Method" equals "Delivery", require "Address" to be provided.
- SQ: Për regjistrat e rinj, kur "Mënyra" është "Dërgesë", kërko që "Adresa" të plotësohet.
- FR: Pour les nouveaux dossiers, lorsque "Mode" est égal à "Livraison", exigez que "Adresse" soit renseignée.
- EN: For new records, require "Budget" to be at least one hundred when "Quantity" is at least ten and "Method" equals "Delivery".

Only exact schema fields/choice options, required numeric or authoritative computed/lookup fields, optional scalar presence, and at most two predicates per trigger or consequence (AND/OR) are supported. A prospective conditional proposal explicitly reports historical violations; matching old records remain unchanged and no older record is deleted or revalidated against new conditions. Existing schema constraints and V14.8 ranges still apply. Approval receipts bind owner, project, source revision, collection revision and exact structured policy. New writes and pending value edits, including member and workflow writes, are validated server-side; a downstream rejection aborts the entire workflow transition. The policy overlay is persisted and backed up independently of the schema fingerprint. No automatic changes to source, public forms, payment processing, or other modules. Duplicate conditions are unchanged; additional conditions accumulate and are limited to four. No unrestricted code or arbitrary natural-language execution.
