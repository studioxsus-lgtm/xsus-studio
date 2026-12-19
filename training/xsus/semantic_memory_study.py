"""Reopen a temporary database across synthetic sessions and compare an in-memory oracle."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import random
from semantic_memory_model import Memory,StaleRevision,propose_focus
from formalization_model import digest

VALUES={'Platform':['Android','IOS','Web'],'Access':['Team','Personal','Public'],
        'Storage':['Local','Cloud'],'Language':['SQ','EN','FR']}
TOPICS={'Platform':['platforma','platform','plateforme'],
        'Access':['përdoruesit','users','utilisateurs'],
        'Storage':['ruajtja','storage','stockage'],
        'Language':['gjuha','language','langue']}


def evaluate():
    rng=random.Random(847031)
    inventory=[]
    expected={}
    revisions={}
    updates=deletions=conflicts=stale=lookups=0
    with TemporaryDirectory() as d:
        path=Path(d)/'study.sqlite'
        for i in range(600):
            scope=('user'+str(rng.randrange(5)),'project'+str(rng.randrange(4)))
            records=expected.setdefault(scope,{})
            rev=revisions.setdefault(scope,0)
            field=rng.choice(sorted(VALUES))
            value=rng.choice(VALUES[field])
            session='session'+str(i)
            remove=i%7==0
            inventory.append([scope,field,value,remove])
            with Memory(path,*scope,session) as m:
                assert m.snapshot()==dict(revision=rev,facts=records)
                if rev:
                    try:
                        m.commit({field:value},rev-1,confirmed=True,replace=True)
                    except StaleRevision:
                        stale+=1
                    else:
                        raise AssertionError('stale write accepted')
                if remove:
                    m.commit({},rev,confirmed=True,forget=[field])
                    if field in records:
                        del records[field]
                        rev+=1
                        deletions+=1
                else:
                    preview=m.review({field:value})
                    changed=field not in records or records[field]['value']!=value
                    if changed and field in records:
                        conflicts+=1
                        assert preview['conflicts'][field]['saved']==records[field]['value']
                        try:
                            m.commit({field:value},rev,confirmed=True)
                        except ValueError:
                            assert m.snapshot()['facts']==records
                        else:
                            raise AssertionError('implicit replacement')
                    m.commit({field:value},rev,confirmed=True,replace=True)
                    if changed:
                        updates+=1
                        rev+=1
                        records[field]=dict(value=value,session=session,revision=rev)
                revisions[scope]=rev
            with Memory(path,*scope,'later') as m:
                assert m.snapshot()==dict(revision=rev,facts=records)
                for q in TOPICS[field]:
                    selected={field:records[field]} if field in records else {}
                    assert m.recall(q)==dict(revision=rev,facts=selected)
                    lookups+=1
        for scope,records in expected.items():
            with Memory(path,*scope,'final') as m:
                assert m.snapshot()['facts']==records
                assert not m.clear(revisions[scope],confirmed=True)['facts']
            with Memory(path,*scope,'afterClear') as m:
                assert m.snapshot()['facts']=={}
        with Memory(path,'example','app','one') as m:
            m.commit(propose_focus(['Shto porositë dhe klientët']),0,confirmed=True)
        samples=[]
        with Memory(path,'example','app','two') as m:
            for lang,text in [('sq','Testo të fundit'),('en','Test the last'),('fr','Teste la dernière')]:
                r=m.resume(text,lang)
                assert r['intents']==[dict(operation='test',target='clients',polarity='requested')]
                samples.append(dict(language=lang,text=text,result=r))
    return dict(seed=847031,sessions=len(inventory),inventory=digest(inventory),scopes=len(expected),
                updates=updates,deletions=deletions,conflictsBlocked=conflicts,staleWritesBlocked=stale,
                localizedLookups=lookups,reopenedAfterClear=len(expected),examples=len(samples),
                productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-sessions',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2,ensure_ascii=False)+'\n')
    print(report)
