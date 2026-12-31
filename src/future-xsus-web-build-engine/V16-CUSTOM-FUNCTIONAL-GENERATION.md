# XSUS Web V16.6 — Custom functional directories
The generator can create an independently interactive directory with exact supplied records, category and accent-insensitive search, explicit results per page (1–12), bounded previous/next navigation, match count, page count, no-results state and reset. Up to 40 entries per list, four lists per page. Searches/categories reset to the first result page, never retain an invalid page index. Reset restores the full list and returns keyboard focus to search. Multiple lists keep independent state. This is a local information directory, not live inventory, orders or database access.

Example (EN):
```
Create a museum website with two pages: Home, Exhibitions. No online payments.
Filter list: Museum directory
Entry: Paintings | Art | Modern art
Entry: Coins | History | Ancient coins
Entry: Sculpture | Art | Marble sculpture
Page size: 2
Filter list page: Exhibitions
```
SQ: `Lista me filtra:`, `Artikull:`, `Artikuj për faqe: 2`, `Faqja e listës:`.
FR: `Liste filtrable:`, `Entrée:`, `Articles par page: 2`, `Page de la liste:`.

The optional page-size declaration is bounded and malformed values require clarification. Fixed V2 runtime, pinned by CSP and canonical source inspection; previous unpaginated releases retain original runtime behavior. Exported HTML, private preview and published sanitized pages use the same reviewed behavior. Old saved files are not migrated automatically. Changing entries preserves page size; additions follow the existing approval workflow. Modified JS is not executed or silently repaired. A missing reviewed script can be restored. Browser QA tests seven baseline and seven pagination-specific cases including order, disabled bounds, filtered result counts, and reset; the UI validates the additional quality contract against actual markup.

Verify: `node --test tests/v16-paginated-filter.test.mjs`, `node --test tests/browser/v16-paginated-filter-dom.test.mjs` after installing the existing root dev dependencies, and `node tests/v16-paginated-filter-browser-pilot.mjs` with Chromium. The browser pilot uses local isolated fixtures and temporary loopback releases.
