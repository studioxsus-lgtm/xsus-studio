# VIII.55 · Integrated knowledge decisions

IntegratedMemory brings new discoveries, existing links, source reviews and retained history into one read-only plan. Each ordered pair has one row. The row contains claims, evidence references, family assessments, previous decision metadata, proposed change and reason. A reviewer selects indices and names the exact actions to apply.

| Action | Conditions |
| --- | --- |
| approve | One eligible new claim with established contributors and no prior removal marker |
| replace | Active link with matching history, explicit refutation and joint support for the correction |
| retire | Active documented link and corroborated denial without a proposed alternative |
| keep | Existing documented link is corroborated. No write |
| hold | Evidence, history, freshness or source checks prevent a decision. No write |

Every contributing family must have at least three consistent checked pairs and no adverse pair in the last 90 days. The target pair is excluded in both directions. The review rules still require distinct formulations. Previously removed links require separate review through the history workflow. Archived or missing evidence cannot be inferred.

## Reproduce a mixed decision

Run from the root with training/xsus on PYTHONPATH. The synthetic fixture creates a baseline and simulates external reviews. In a host application, show the plan to an authorized reviewer and obtain explicit selections before applying.

```python
from tempfile import TemporaryDirectory
from pathlib import Path
from association_study import DAY
from knowledge_integration_model import IntegratedMemory
from knowledge_integration_study import fixture,decisions

with TemporaryDirectory() as folder:
    with IntegratedMemory(Path(folder)/'graph.sqlite','alice','app','editor') as m:
        docs=fixture(m,'feature/orders','Storage','requires','supports',('sq','en'))
        plan=m.plan_knowledge(docs,day=DAY)
        choices=decisions(plan)
        assert sorted(d['action'] for d in choices)==['approve','replace','retire']
        revision=m.apply_knowledge(docs,plan,choices,confirmed=True,day=DAY)
        assert len(m.history()[0]['changes'])==3
        assert m.explain('feature/orders','Storage')['action']=='replace'
        assert m.undo(m.preview_undo(revision,day=DAY),confirmed=True,day=DAY)==revision+1
```

## Consistency and scope

The write transaction recomputes the plan, including applicable family ratings. It rejects stale plans, duplicate indices and mismatched actions. The selected graph changes, history and evidence receipts share one revision. Receipts retain the policy, reason, previous revision and family count. Failure rolls back the batch. Undo operates on the recorded batch under VIII.52 rules.

This is an experimental Python API. Existing lower-level writers retain their own policies. The host must route decisions through this API for enforcement and still controls reviewer authority, dates and source independence. This phase includes no public UI or deployment.

The synthetic study tests 42 directed pairs and six relation transitions per pair. Each batch exercises three actions, database reopening, source verification, stale replay rejection and undo. Run python -S training/xsus/knowledge_integration_study.py --output artifacts/xsus-knowledge-integration-v45.
