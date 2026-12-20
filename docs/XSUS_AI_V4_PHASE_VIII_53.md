# VIII.53 · Knowledge provenance and evidence memory

Use ProvenanceMemory for all graph writes. Each approval, correction, retirement, manual change and undo records its origin in the same SQLite transaction as the relationship and history. Only selected decisions receive evidence. References include the declared family, document ID, language, zero-based sentence index, polarity, direction, normalized sentence fingerprint and exact document digest. Raw sentences stay outside the database.

## Example

Run with training/xsus on PYTHONPATH. The host must authorize the reviewer and obtain explicit confirmation before writing.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from association_study import FACTS, DAY
from provenance_model import ProvenanceMemory

docs=[
    dict(id='D1',family='A',language='sq',text='Porositë kërkojnë ruajtjen.'),
    dict(id='D2',family='B',language='fr',text='Les commandes nécessitent le stockage.')
]
with TemporaryDirectory() as folder:
    with ProvenanceMemory(Path(folder)/'graph.sqlite','alice','app','editor') as m:
        m.commit(FACTS,0,confirmed=True,day=DAY)
        report=m.discover(docs,day=DAY)
        revision=m.approve(docs,report,[0],confirmed=True,day=DAY)
        result=m.explain('feature/orders','Storage',language='sq')
        assert result['action']=='approve' and result['chain'][0]['claims'][0]['yes']==2
        assert m.trace('D1')[0]['revision']==revision
        assert m.verify_document('feature/orders','Storage',revision,docs[0])
```

## Interpretation

* explain returns the latest recorded decision or an explicit revision. The explanation is available in SQ, EN and FR. The chain links a restored edge to its previous decision while retained. Use retrieve for current freshness and availability.
* trace lists all retained sentence references for the supplied document ID in this owner and project. A reused ID can refer to distinct versions. Compare documentDigest and revision.
* verify_document checks the exact source fields and replays sentence extraction for one specific decision. For restored edges, supply the original decision revision. Even whitespace changes affect the exact document digest.
* Source authenticity, factual accuracy, independence and access control remain host responsibilities. Digests permit equality checks and may disclose predictable inputs through guessing. Use opaque IDs and treat the database as sensitive.
* History pruning after 100 batches, fact replacement, forgetting and clearing also remove corresponding receipts. Missing provenance is reported as unknown. Earlier writers cannot supply missing records retrospectively.

## Synthetic evaluation

The study covers 42 ordered pairs and six label transitions per pair. Each project is reopened after approval, correction and retirement. Three documents per decision yield 2,268 exact checks and 2,268 modified copies with added whitespace. The study also verifies reverse lookup, restoration and purge. Run python -S training/xsus/provenance_study.py --output artifacts/xsus-provenance-v43 to reproduce the report.
