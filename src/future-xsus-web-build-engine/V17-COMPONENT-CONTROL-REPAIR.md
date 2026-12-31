# XSUS Web V17.9 — verified autonomous control repair

The V15.9 repair engine restored missing trusted scripts, stylesheet blocks
and references. V17.9 additionally repairs derived controls in generated
package configurators and multi-step guides, without inferring their business
meaning. Examples include missing/incorrect checkbox index or type, result
live region/count/reset marker, mismatched radio group or ordinal, accessible
radio label, guide progress live region and initially disabled navigation.

Only the exact known generated section shape is eligible. All other bytes
remain unchanged. The repaired section must independently satisfy the
canonical component renderer. Visible price, integer minor-unit value,
currency, bounds, option labels, step order, and contents are not changed.
The trusted runtime must be unchanged or completely absent and recoverable
by the previous rule; modified executable code, arbitrary injected
attributes, deleted content, changed monetary definitions or unverified
styles cannot be guessed away. No arbitrary JS executes in diagnosis.

The server independently reconstructs candidate source on the authenticated
saved revision and binds exact component IDs, report, hashes and QA receipt.
Browser client independently checks the derived transformation and the
known runtime and stylesheet. Candidate backend QA, all-page 3-device
browser quality check and owner approval are required before saving.
An unresolved or forged proposal cannot modify the saved version. Previous
versions, private collection data and newer legitimate configuration remain
preserved. No auto-publication, orders or online payments.

Use existing Check and propose repairs / Kontrollo dhe riparo gabimet /
Vérifiez et réparez les erreurs.

Tests: node --test tests/v17-control-repair.test.mjs.
Browser pilot: XSUS_MAIN_CHECKOUT=/path/to/main node
tests/v17-control-repair-browser-pilot.mjs. Real candidate previews, guide
navigation/reset, configurator totals/reset, unaffected program results
and authenticated record retention SQ/EN/FR. Local visitor publications are
no-index and withdrawn after testing.
