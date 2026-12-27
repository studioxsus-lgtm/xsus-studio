# XSUS Web V9.5 — Project Memory
The existing owner-only version store now commits a compact decision journal
atomically with each accepted saved revision. It retains up to 100 decisions
while the existing full source history still retains 20 snapshots. Each known
entry records revision, saved change type, supported operations/paths, prior
version reference, and exact canonical typed program inputs. Existing retained
snapshots seed the journal on the next save; missing older history is never
invented. The journal is integrity-checked and scoped to the same owner/project.
Neither raw prompts nor visitor records are stored in the journal. A pending
or rejected proposal never becomes a decision. A full website replacement or
whole-version restore establishes a conservative new recall boundary.

The Studio panel More options → Project analysis and memory → Project
decision memory distinguishes complete source snapshots from compact memory
and lists exact past input values and changes.

Request examples:
- English: Restore input settings of tool "Rental estimate" from version 1
- Shqip: Rikthe parametrat e mjetit "Oferta" nga versioni 1
- Français: Restaurez les paramètres de l’outil « Estimation » de la version 1
- Single field: Restore field "Days" in tool "Rental estimate" from version 1

An explicit recall matches a unique current tool, same stable ID/path/title,
field key/label and domain kind (all fields must correspond for an all-input
request). It works even after the older full-source snapshot expires if the
verified checkpoint remains in the journal and within the same lineage.
The engine recompiles only the input definitions, preserves current formulas,
other source, and records, and independently replays the exact candidate
against saved memory before generating a revision-bound QA receipt. The
client verifies scope and shows exact before/after differences. Approval
creates a fresh saved revision; it does not publish. No general unrestricted
memory or financial actions are enabled.

Tests: 100-entry retention, old-source recall, saved history migration,
owner isolation, checksum tampering, incompatible lineage rejection, exact
domain-only changes, browser QA and HTTP/Chromium in SQ/EN/FR.
