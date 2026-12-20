# VIII.52 · Relationship history and recovery

Use HistoryMemory for every graph writer in a project. Direct links, approved discoveries and reviewed corrections through this class record the changed ordered pairs, previous and new values, session, date and revision in the same SQLite transaction. Existing databases start logging on the first write through this class. Earlier clients can bypass logging and should be upgraded before enabling recovery.

## Undo a replacement

Run from the experiment root with training/xsus on PYTHONPATH. A host should show the preview to the authorized reviewer and wait for confirmation before submitting it.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from association_study import FACTS, DAY, edge
from history_model import HistoryMemory

with TemporaryDirectory() as folder:
    with HistoryMemory(Path(folder)/'graph.sqlite','alice','app','review') as m:
        m.commit(FACTS,0,confirmed=True,day=DAY)
        m.links([edge('Storage','Access',80,'requires')],1,confirmed=True,day=DAY)
        m.links([edge('Storage','Access',70,'supports')],2,confirmed=True,replace=True,day=DAY)
        preview=m.preview_undo(3,day=DAY)
        assert preview['changes']==[edge('Storage','Access',80,'requires')]
        assert m.undo(preview,confirmed=True,day=DAY)==4
        assert m.history()[0]['undoOf']==3
        assert m.undo(m.preview_undo(4,day=DAY),confirmed=True,day=DAY)==5
```

## Boundaries

* Undo targets one recorded batch. A subsequent edit of any affected pair blocks it. Unrelated changes require a fresh preview. The transaction verifies scope, day, revision and complete preview.
* Restoration confirms the previous label and weight under the current session and date. Metadata-only renewals cannot be undone. Inactive endpoints and expired prior relationships cannot be restored.
* The newest 100 batches per owner and project are retained. The latest revision marker per pair survives pruning to detect intervening edits. Forgetting or replacing a fact purges affected markers and entire batches touching that field. Clearing a project removes its history. Recovery excludes forgotten facts, raw documents and the original evidence.
* The host controls identity, authority and database access. This local experiment provides no independent backup or tamper-resistant audit log.

## Evaluation

42 directed pairs × 6 label transitions give 252 synthetic cases. Each reopens the database, undoes a correction, rejects stale replay, reapplies the correction, recovers a retired edge, checks the reverse link and clears history. Run python -S training/xsus/history_study.py --output artifacts/xsus-history-v42 to reproduce the report.
