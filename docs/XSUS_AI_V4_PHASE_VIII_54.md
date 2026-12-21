# VIII.54 · Assessing source families

SourceTrustMemory provides an opt-in approval path for new directed links. The host supplies verified source identities, independent external verdicts, trusted dates and authorized sessions. Merely accepting a graph link never earns trust.

## Worked synthetic example

Run from the experiment root with training/xsus on PYTHONPATH. This fixture simulates checks on historical decisions. A real reviewer must inspect each source separately.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from association_study import FACTS,DAY
from revision_study import batch
from source_trust_study import seed,check
from source_trust_model import SourceTrustMemory

with TemporaryDirectory() as folder:
    with SourceTrustMemory(Path(folder)/'graph.sqlite','alice','app','reviewer') as m:
        m.commit(FACTS,0,confirmed=True,day=DAY)
        a,b='feature/orders','Storage'
        records=seed(m,a,b)
        docs=batch(a,b,'requires',deny=False)
        assert m.assess_sources(docs,day=DAY)['assessments'][0]['reason']=='insufficient-track-record'
        for record in records:
            for index in (0,1):
                check(m,record,index)
        result=m.assess_sources(docs,day=DAY)
        assert result['assessments'][0]['reason']=='well-supported'
        assert m.approve_assessed(docs,result,[0],confirmed=True,day=DAY)==5
```

## Decision rules

Each record_check call binds the reviewed document and zero-based sentence to a retained VIII.53 decision. Repeating the same receipt sentence or reusing an external check ID within a family is rejected. Checks are scoped to owner and project. The active window includes today and the previous 89 days. When the original history batch is purged, its checks are removed.

| Tier | Rule within the window |
| --- | --- |
| unknown | No applicable checked pairs |
| limited | One or two consistent pairs without adverse outcomes |
| established | At least three consistent pairs without adverse outcomes |
| caution | One or more adverse pairs |

Each unordered pair contributes once per family. An adverse verdict takes priority. Assessment excludes the proposed pair in both directions. All contributors must be established and at least two must match distinct normalized statements. Discovery conflicts, unsupported text and existing graph restrictions remain binding. The write transaction recalculates the assessment and requires explicit confirmation.

## Boundaries

These thresholds are experimental policy choices. They have no calibrated probability interpretation. The caller must enforce source identity, independence, reviewer qualification and clock integrity. An incorrect verdict cannot be amended in place. Standard approve, resolve and manual writes retain their prior behavior. Call approve_assessed for enforcement on new discoveries. No public deployment is included.

The synthetic study varies 42 directed pairs and three labels across 252 projects. Each pair and label is tested with favorable and adverse review histories. The 1,512 simulated checks test policy consistency only. Run python -S training/xsus/source_trust_study.py --output artifacts/xsus-source-trust-v44 to reproduce the report.
