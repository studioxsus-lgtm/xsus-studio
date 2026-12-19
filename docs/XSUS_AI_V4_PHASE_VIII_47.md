# XSUS AI V4 VIII.47 — Persistent semantic memory and context retrieval

This experiment uses a local SQLite database. A trusted host supplies
the file path and authenticated owner, project and session IDs. Queries
are scoped by owner and project. Session IDs identify the source of a
saved value so later sessions can recover the same project context.

## Run a two-session example

Use Python 3.12 from the archive root with PYTHONPATH=training/xsus.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from semantic_memory_model import Memory, propose, propose_focus

with TemporaryDirectory() as folder:
    path = Path(folder) / "memory.sqlite"
    with Memory(path, "alice", "app", "first") as m:
        facts = propose("Dua aplikacion Android në shqip")
        facts.update(propose_focus(["Shto porositë dhe klientët"]))
        m.commit(facts, 0, confirmed=True)
    with Memory(path, "alice", "app", "second") as m:
        assert m.recall("plateforme")["facts"]["Platform"]["value"] == "Android"
        assert m.resume("Testo të fundit")["intents"][0]["target"] == "clients"
        review = m.review({"Platform":"IOS"})
        assert review["conflicts"]["Platform"]["saved"] == "Android"
        m.commit({"Platform":"IOS"}, review["revision"], confirmed=True, replace=True)
        assert m.clear(2, confirmed=True)["facts"] == {}
```

The example simulates confirmation. A real host must obtain consent before
setting the confirmation flags. The example uses a temporary folder.
A persistent deployment would need durable storage and access controls.

## Behavior

- propose extracts supported positive preference candidates using VIII.44.
  propose_focus takes positive feature mentions from a verified VIII.46
  turn and excludes removals. Neither operation writes to storage.
- Only canonical Platform, Storage, Access, Language and ordered Focus
  values are retained. The API does not write transcripts or query text.
- snapshot returns current records with revisions and provenance. recall
  selects concepts through Albanian, English and French aliases. Feature
  queries return the matching subset of focus. Unknown topics return no
  facts. This is controlled vocabulary retrieval.
- review previews replacements without writing. clarify uses stored
  defaults only for missing fields in a VIII.43 brief. Explicit current
  facts win. If defaults together contradict every available candidate,
  they are skipped as a group and the original brief is used.
- commit requires explicit confirmation, an expected revision and a
  separate replacement flag for changed values. A stale change raises
  StaleRevision. Changing several keys and forgetting others is atomic.
  A no-op keeps the revision unchanged. Rollback preserves prior values.
- clear removes active facts while retaining the scope revision to block
  stale writes after deletion. The API keeps no historical value log.
- resume handles a single supported reference against saved focus.
  Ambiguous references request clarification. No action is executed.

## Measurements

Seed 847031, 600 synthetic write sessions and 600 reopen checks across
20 owner/project scopes. The independent dictionary oracle matched
1,800 localized lookups, 374 changed writes and 64 field deletions.
The experiment rejected 243 unapproved replacements and 575 stale writes.
All 20 scopes remained empty after clear and reopen. Three cross-session
reference examples passed. The report and examples reproduced under
a second Python hash seed.

The 28 dedicated tests include a separate Python process, a synchronized
two-writer race, injected transaction failure, scope separation, conflict
handling, retrieval and deletion. The previous 723 tests passed locally.

## Limits

Local research only. No account authentication, production database,
encryption layer, backup erasure, retention scheduler or public routing
is implemented. SQLite scope filtering relies on trusted caller identities.
File access bypasses the application interface. Clearing active records
does not guarantee removal from backups or storage media. Use synthetic
data for the experiment. No long-term user history was imported.
