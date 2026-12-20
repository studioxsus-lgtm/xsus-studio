# VIII.51 · Revising stored relationships

RevisionMemory reviews an active directed edge against a supplied SQ, EN or FR batch. Each entry shows the stored relationship, sentence references, support counts, reason and proposed result. A review does not modify the graph.

| Result | Rule |
| --- | --- |
| keep | Two corroborating families support the existing label without a competing affirmative label. No write or freshness reset occurs. |
| hold | Insufficient evidence, unmatched text, inactive link, contradiction or ambiguous correction. |
| retire | At least two families explicitly deny the old label using distinct normalized sentences and no positive alternative exists. |
| replace | Two families each deny the old label and affirm the same alternative. Both denials and both affirmations must differ after normalization. |

Contradictions take priority over vote counts. Any unmatched sentence blocks the batch. A different label by itself never refutes an old one. A replacement has a conservative heuristic weight of 70. There is no statistical confidence estimate.

## Example

From the experiment root, put training/xsus on PYTHONPATH. In an application the authorized reviewer must inspect the originals and explicitly select each action.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from association_study import DAY, FACTS, edge
from revision_model import RevisionMemory

docs = [
    dict(id='D1', family='A', language='sq',
         text='Porositë nuk kërkojnë ruajtjen. Porositë mbështesin ruajtjen.'),
    dict(id='D2', family='B', language='en',
         text='Orders do not require storage. Orders support storage.')
]
with TemporaryDirectory() as folder:
    with RevisionMemory(Path(folder)/'graph.sqlite','alice','app','review') as m:
        m.commit(FACTS,0,confirmed=True,day=DAY)
        m.links([edge('feature/orders','Storage',80,'requires')],1,confirmed=True,day=DAY)
        report=m.review(docs,day=DAY)
        row,=report['reviews']
        assert row['action']=='replace' and row['after']['relation']=='supports'
        decisions=[dict(index=0,action='replace')]
        rev=m.resolve(docs,report,decisions,confirmed=True,day=DAY)
        assert rev==3 and m.retrieve('orders',day=DAY)['hits'][1]['evidence'][0]['relation']=='supports'
```

## Verification and limits

The write transaction replays the review against owner, project, day, inputs and graph revision. It validates every selected index and action before applying a single atomic batch through VIII.49. One stale or blocked decision rejects the batch. Stored graph metadata follows VIII.49. This phase keeps no persistent source ledger or historical rollback log. Callers remain responsible for identity, authorization, source independence and retaining review reports if needed. Other low-level graph APIs retain their existing permissions.

The synthetic study covers 42 ordered node pairs × 6 label transitions. Each of the 252 cases tests persistence after reopening, retirement, inverse-edge preservation, stale review rejection, duplicate content, conflicting evidence, insufficient sources and retention. Tests use controlled grammar and synthetic examples only. Performance on unrestricted prose is unknown.
