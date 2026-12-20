# VIII.50 · Multilingual relationship discovery

This experiment runs on feature/xsus-ai-core. It proposes directed requires, supports and related edges from short SQ, EN and FR app statements. Discovery is read-only. The caller reviews sentence references against the original documents and explicitly confirms selected indices. The caller controls authorization and source family assignment.

Run with PYTHONPATH=training/xsus from the experiment root.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from association_study import FACTS, DAY
from discovery_model import DiscoveryMemory

docs = [
    dict(id='D1', family='A', language='en', text='Orders require storage.'),
    dict(id='D2', family='B', language='fr', text='Les commandes nécessitent le stockage.')
]
with TemporaryDirectory() as folder:
    with DiscoveryMemory(Path(folder)/'graph.sqlite','alice','app','review') as m:
        m.commit(FACTS,0,confirmed=True,day=DAY)
        report = m.discover(docs,day=DAY)
        item, = report['candidates']
        assert item['status']=='eligible' and item['support']==2
        assert m.verify_discovery(docs,report,day=DAY)
        m.approve(docs,report,[0],confirmed=True,day=DAY)
        assert m.retrieve('orders',day=DAY)['hits'][1]['node']=='Storage'
```

## Admission and limitations

A maximum matching pairs distinct declared source families with distinct normalized affirmative sentences. Two matches are required. The weight is min(90, 40 + 15 × matches), a ranking heuristic without probability calibration. Source identities and real independence require external verification. Translations and paraphrases can still represent one underlying claim.

The grammar recognizes a finite vocabulary, active affirmations, active denials and selected passive affirmations. Any unmatched sentence blocks new admissions in that batch. Direct denials, competing positive labels for an ordered pair, inactive endpoints and existing links prevent automatic additions for the affected candidates. An existing edge cannot be replaced through this API.

Approval recomputes the report inside a write transaction and checks project, owner, date, revision, inputs and selected candidates. The graph retains link metadata only. Document references and fingerprints remain in the report. Earlier unapproved evidence is outside the scope of later batches. The report digest supports replay and does not authenticate a source.

## Synthetic evaluation

Seven nodes yield 42 ordered pairs and 126 labeled pairs. All 1,008 generated sentences matched their expected direction, polarity, voice and label. All 126 admitted edges were retrieved. Each pair also passed contradiction, copied sentence, single-family, modified binding and stale replay controls. These template checks measure implementation consistency only. Free text performance remains unmeasured.

Run python -S training/xsus/discovery_study.py --output artifacts/xsus-discovery-v40 to reproduce the report.
