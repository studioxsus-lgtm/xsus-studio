# XSUS Web V4 — evidence-bound generated-code repair

The existing "Check and propose repairs" / "Kontrollo dhe riparo gabimet"
command now diagnoses generated program declarations, exact JavaScript,
script/stylesheet references, known stylesheet blocks and collection contracts.
It proposes a repair only when every blocking static/publication finding is
resolved. It never executes raw user JS to infer intent.

* Missing generated JS is compiled from the canonical validated numeric graph.
  An existing mismatched JS file is replaced only if the previous saved
  canonical artifact proves the exact intended code, or the existing code is the
  previous canonical artifact and the currently saved declaration is valid.
* Missing/duplicate references to known reserved resources are repaired without
  inventing new assets. Missing known program CSS blocks are restored only as
  complete absent blocks; partial custom rule corruption requires review.
* An invalid/missing program or collection declaration is recovered from the
  immediately preceding saved canonical version only when the exact section
  bytes outside that single declaration attribute are identical. A structurally
  valid newer declaration, changed labels/content, ambiguous identity or missing
  history is never silently overwritten. Collection fingerprint and existing
  private records remain unchanged.
* The publication gate rejects reserved program/collection sections with missing
  declarations; private schemas cannot accidentally become publicly visible.
* The authenticated proposal API independently recomputes the candidate against
  saved source/history. UI checks its scope, canonical JS and complete CSS
  additions; new generated repairs always require private browser quality
  verification on all pages/devices before the exact proposal can be accepted.
  No real visitor request is sent, and no publication is modified.

This is bounded source repair, not arbitrary JS debugging, SQL reconstruction,
backend record migration or neural code repair. Unverified errors are returned
for review. Nothing is auto-saved or published. The owner approves the verified
candidate, and history preserves the damaged and repaired revisions.
