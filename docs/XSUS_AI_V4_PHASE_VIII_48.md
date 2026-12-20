# XSUS AI V4 VIII.48 — Memory consolidation and preference changes

ConsolidatedMemory extends the local VIII.47 SQLite store. It keeps
one summary per current preference and scope. No historical transcript,
previous preference value or per-day event list is added.

## Two-session example

Run from the archive root using Python 3.12 with PYTHONPATH=training/xsus.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from consolidation_model import ConsolidatedMemory, from_turns

with TemporaryDirectory() as folder:
    path = Path(folder) / "memory.sqlite"
    batch = from_turns(["në frëngjisht", "in French", "en français"])
    assert batch["duplicates"] == 2 and not batch["conflicts"]
    with ConsolidatedMemory(path, "alice", "app", "first") as m:
        m.commit(batch["updates"], 0, confirmed=True, day="2026-01-01")
    with ConsolidatedMemory(path, "alice", "app", "later") as m:
        assert m.ranked(day="2026-04-01")["items"][0]["status"] == "review"
        m.commit({"Language":"FR"}, 1, confirmed=True, day="2026-04-01")
        record = m.ranked(day="2026-04-01")["items"][0]
        assert record["days"] == 2 and record["status"] == "active"
```

The example simulates confirmation. The caller must collect real consent
before passing confirmation flags. Use synthetic data for this experiment.

## Consolidation policy

- merge groups up to 64 canonical proposals by field. Order matters for
  Focus because a later reference may select the last feature.
  from_turns uses VIII.47 extraction. Both methods return proposals only.
- consolidate accepts only conflict-free batches. It does not choose a
  majority winner. Replacing a different stored value requires both
  confirmed=True and replace=True. The expected revision must match.
- First and last confirmation dates and the number of distinct confirmed
  UTC days are updated atomically with the active fact. Same-day repeats
  have no effect. A later confirmation advances the project revision.
  Replacing a value starts its evidence summary anew. Earlier dates for
  the same active field are rejected. The host supplies trusted dates
  for replay or defaults to the current UTC day.
- ranked computes a priority score of max(60 - ageDays, 0) plus
  10 times min(confirmedDays, 4). This heuristic is for ordering only.
  It is not a probability or a measure of truth. Active items precede
  other items. Equal scores sort by field name.
- At 90 days since the last confirmation the record requires review.
  This experimental threshold does not delete the record. Legacy records
  without dates also require confirmation. clarify and resume bypass
  stale defaults and stale focus. The current brief still takes precedence.
  The inherited snapshot, recall and review methods expose stored facts
  regardless of age. Use ranked for freshness and clarify for defaults.
- SQLite triggers clear summaries on VIII.47 deletions and replacements.
  Old clients do not enforce freshness. All clients should use the new
  interface when the review policy matters.

## Measurements and limitations

Seed 848031 exercised 800 synthetic write sessions across 12 owner/project
scopes with separate reopen checks. The independent in-memory oracle kept
full date sets. All 2,772 record comparisons matched. The test identified
1,092 duplicate inputs, 222 later confirmation days, 400 blocked implicit
replacements and 57 field deletions. The two hash seeds reproduced
identical reports and samples. Local regression passed 751 previous
tests plus 25 dedicated tests including concurrent updates and rollback.

This is deterministic policy logic over a restricted vocabulary. No model
training, background scheduler, production identity integration, database
encryption or live user import is included. Scope isolation relies on
the trusted host. A database file must be protected independently.
