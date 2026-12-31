# XSUS Web V16.8 — Advanced AI modifications of interactive lists

A conversation can now activate pagination on a previously generated unpaginated list, change the page size, disable pagination, and reorder an exact entry before/after another exact entry. All entries, descriptions, categories, IDs and other page content are preserved. Reordering deliberately affects result order and page membership; existing filter matching is retained.

EN:
- Change page size in list "Museum directory" on page "Exhibitions" to 2.
- Move entry "Coins" before entry "Painting" in this list.
- Show 3 items per page in this list.
- Disable pagination in this list.

SQ:
- Ndrysho numrin e artikujve për faqe në listën "Drejtoria e muzeut" në 2.
- Zhvendos artikullin "Monedha" para artikullit "Piktura" në këtë listë.
- Shfaq 3 artikuj për faqe në këtë listë.
- Çaktivizo ndarjen në faqe në këtë listë.

FR:
- Modifiez le nombre d’entrées par page dans la liste « Répertoire du musée » à 2.
- Déplacez entrée « Monnaies » avant entrée « Peinture » dans cette liste.
- Affichez 3 entrées par page dans cette liste.
- Désactivez la pagination dans cette liste.

Multiple instructions in one request are atomic. Exact names or a unique current list are required. The approved focus is persisted with the source version, making subsequent "this list" references revision-bound. Specific repeated lists on several pages can be changed together: `On pages "Home" and "Exhibitions": Change page size in list "Museum directory" to 2`. Page sizes are bounded integers 1–12; unknown, ambiguous, identical or invalid edits are rejected. Shared script upgrades/downgrades are limited to exact reviewed V1/V2 source bytes, plus a single exact pagination CSS append when necessary. No arbitrary JavaScript or source replacement. Unchanged list definitions and all business logic and data are preserved; shared runtime effects are listed for review. The visual impact report shows verified before/after page size.

The server independently replays the source edit against the saved revision and approved focus, refuses forged source, and requires candidate quality verification before accepting the new operation. The Studio verifies the exact runtime and scope, and measures every candidate page on three devices before the save action. Previous versions remain available for recovery. No automatic public publication, payment activation, additional service, or new cost.

Tests: `node --test tests/v16-filter-conversation.test.mjs`, `node tests/v16-filter-conversation-browser-pilot.mjs` with Chromium. The latter verifies SQ/EN/FR approval workflow, exact prior source, real candidate browser behavior, resize and disable, restored saved version, exported source and temporary isolated loopback publication. Separate production QA uses existing private XSUS test projects.
