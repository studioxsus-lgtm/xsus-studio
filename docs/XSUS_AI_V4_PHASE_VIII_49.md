# XSUS AI V4 VIII.49 — Associative memory and knowledge graph retrieval

AssociationMemory extends the local VIII.48 database with confirmed
directed links. Only stored active preferences and explicit focus features
are nodes. The host supplies trusted owner, project and session IDs.

## Example

Run from the archive root using Python 3.12 with PYTHONPATH=training/xsus.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from association_model import AssociationMemory

with TemporaryDirectory() as folder:
    path = Path(folder) / "memory.sqlite"
    day = "2026-01-01"
    with AssociationMemory(path, "alice", "app", "first") as m:
        m.commit({"Focus":["orders","clients"],"Storage":"Cloud"},
                 0, confirmed=True, day=day)
        m.links([
            dict(source="feature/orders",target="feature/clients",relation="related",weight=80),
            dict(source="feature/clients",target="Storage",relation="requires",weight=90)
        ], 1, confirmed=True, day=day)
    with AssociationMemory(path, "alice", "app", "later") as m:
        result=m.retrieve("porositë",day=day)
        assert m.verify("porositë",result,day=day)
        assert result["hits"][-1]["path"] == ["feature/orders","feature/clients","Storage"]
        assert result["hits"][-1]["strength"] == "18/25"
```

This illustrative association is supplied by the example. It does not
imply all orders require cloud storage. Each host should confirm links
before setting the confirmation flag.

## Semantics

A node is one of Platform, Access, Language, Storage or feature/ followed
by a canonical focus name. The VIII.47 multilingual index recognizes
topics. A query mentioning a preference value retrieves its field and
can return a different stored value. It is not a value equality filter.

Each ordered pair has at most one label (related, supports or requires)
and integer weight from 1 to 100. All labels follow the stated direction.
The application records source session, date and revision. Weights express
caller-defined relevance. They have no calibrated probability meaning.
Labels are preserved on paths without deriving new logical assertions.

Use links with a confirmed batch and the current revision. A different
weight or label needs replace=True. Set both weight and relation to None
for explicit deletion. Reconfirming an unchanged link on a later day
refreshes its date. A scope stores up to 64 edges including stale edges.
Delete or refresh stale edges explicitly. Fact deletion or replacement
purges incident edges, including through VIII.47. Replacing the complete
Focus list purges all its edges. A later reconfirmation of the same fact
through VIII.48 preserves its links.

Both endpoints and the link must be active. A confirmation age of 90 days
or more makes an edge ineligible. Search depth is zero to three hops.
The best route maximizes the product of weights divided by 100 per hop.
Ties favor fewer edges and then lexical path order. Direct matches come
first. Within groups, ranking uses route strength times the target's
VIII.48 priority score. Each hit includes the path and source records.
No new fact is saved by retrieval.

The solver uses dynamic programming. Independent simple-path enumeration
checks the best routes before returning them. Replay shares the vocabulary,
active graph and output formatting. It rejects altered results and stale
scope revisions. The binding includes scope, query, date, limits and
revision. It does not provide authentication.

## Evidence and bounds

Seed 849031 produced 120 synthetic graphs with seven nodes each.
A Cartesian reference enumerator checked 2,520 localized searches,
11,106 hits, including 8,586 indirect hits, and 1,680 rejected output
mutations. Clearing all 120 scopes removed their edges. Two hash seeds
gave identical reports and samples. Local tests passed across 776 prior
cases and 27 new tests. They cover cycles, ties, concurrent writes,
aging, rollback, scope separation and deletion.

Research only. The graph requires confirmed input and a protected SQLite
file. No account integration, automatic relationship discovery, external
service, language model training or production routing is included.
