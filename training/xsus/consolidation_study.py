"""Reproducible simulation using a separate per-day history oracle."""
import argparse
import json
import random
from datetime import date,timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from consolidation_model import ConsolidatedMemory, merge
from semantic_memory_study import VALUES
from formalization_model import digest


def evaluate():
    rng=random.Random(848031)
    inventory=[]
    history={}
    revisions={}
    duplicates=blocked=repeated=reviews=deletions=checks=0
    start=date(2025,1,1)
    with TemporaryDirectory() as folder:
        path=Path(folder)/'synthetic.sqlite'
        for i in range(800):
            scope=('user'+str(rng.randrange(4)),'project'+str(rng.randrange(3)))
            records=history.setdefault(scope,{})
            rev=revisions.setdefault(scope,0)
            field=rng.choice(sorted(VALUES))
            day=start+timedelta(days=i//2)
            remove=i%11==0
            value=rng.choice(VALUES[field])
            batch=[{field:value} for _ in range(1+i%4)]
            inventory.append([scope,field,day.isoformat(),remove,value,len(batch)])
            with ConsolidatedMemory(path,*scope,'writer'+str(i)) as m:
                if remove:
                    m.commit({},rev,confirmed=True,forget=[field],day=str(day))
                    if field in records:
                        del records[field]
                        rev+=1
                        deletions+=1
                else:
                    duplicates+=merge(batch)['duplicates']
                    prev=records.get(field)
                    if prev and prev[0]!=value:
                        try:
                            m.consolidate(batch,rev,confirmed=True,day=str(day))
                        except ValueError:
                            blocked+=1
                        else:
                            raise AssertionError('replacement accepted')
                    m.consolidate(batch,rev,confirmed=True,replace=True,day=str(day))
                    if not prev or prev[0]!=value:
                        records[field]=(value,{day})
                        rev+=1
                    elif day not in prev[1]:
                        prev[1].add(day)
                        repeated+=1
                        rev+=1
                    assert m.consolidate(batch,rev,confirmed=True,day=str(day))['revision']==rev
                revisions[scope]=rev
            with ConsolidatedMemory(path,*scope,'reader') as m:
                ranked=m.ranked(day=str(day))
                assert ranked['revision']==rev
                assert {r['field'] for r in ranked['items']}==set(records)
                expected=[]
                for key,(v,dates) in records.items():
                    age=(day-max(dates)).days
                    status='active' if age<90 else 'review'
                    reviews+=status=='review'
                    score=max(60-age,0)+10*min(4,len(dates))
                    expected.append((status!='active',-score,key))
                    item=next(x for x in ranked['items'] if x['field']==key)
                    assert (item['first'],item['last'],item['days'])==(str(min(dates)),str(max(dates)),len(dates))
                    assert (item['value'],item['status'],item['score'],item['age'])==(v,status,score,age)
                    checks+=1
                assert [r['field'] for r in ranked['items']]==[k for _,_,k in sorted(expected)]
        for scope in history:
            with ConsolidatedMemory(path,*scope,'cleanup') as m:
                m.clear(revisions[scope],confirmed=True)
                assert not m.snapshot()['facts'] and not m._support()
        with ConsolidatedMemory(path,'demo','app','initial') as m:
            m.commit({'Platform':'Android'},0,confirmed=True,day='2026-01-01')
            samples=[m.ranked(day='2026-01-01'),m.ranked(day='2026-04-01')]
            m.commit({'Platform':'Android'},1,confirmed=True,day='2026-04-01')
            samples.append(m.ranked(day='2026-04-01'))
    return dict(seed=848031,inventory=digest(inventory),sessions=len(inventory),scopes=len(history),
                duplicateInputs=duplicates,repeatDays=repeated,blockedReplacements=blocked,
                deletions=deletions,reviewRows=reviews,recordChecks=checks,
                productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-rankings',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2)+'\n')
    print(report)
