"""Synthetic reviewer outcomes and held-out pairs for the source policy."""
from itertools import combinations,permutations,product
from tempfile import TemporaryDirectory
from pathlib import Path
import argparse
import json
from association_study import FACTS,DAY
from discovery_study import NAMES,LABELS,LANGS
from revision_study import batch
from source_trust_model import SourceTrustMemory


def seed(m,a,b,langs=('sq','en'),count=3):
    training=[pair for pair in combinations(NAMES,2) if set(pair)!={a,b}]
    records=[]
    for i,(x,y) in enumerate(training[:count]):
        docs=batch(x,y,LABELS[i%3],None,langs,False)
        rev=m.approve(docs,m.discover(docs,day=DAY),[0],confirmed=True,day=DAY)
        records.append((x,y,rev,docs))
    return records


def check(m,record,index,accurate=True,day=DAY):
    a,b,rev,docs=record
    return m.record_check(a,b,rev,docs[index],0,'case'+str(rev),
                          accurate=accurate,confirmed=True,day=day)


def run(out):
    n=0
    samples=[]
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/'trial.sqlite'
        for (a,b),label in product(permutations(NAMES,2),LABELS):
            langs=(LANGS[n%3],LANGS[(n+1)%3])
            docs=batch(a,b,label,None,langs,False)
            for adverse in (False,True):
                project='p'+str(n)+'x'+str(int(adverse))
                with SourceTrustMemory(path,'owner',project,'editor') as m:
                    m.commit(FACTS,0,confirmed=True,day=DAY)
                    records=seed(m,a,b,langs)
                    before=m.assess_sources(docs,day=DAY)
                    assert before['assessments'][0]['reason']=='insufficient-track-record'
                    for record in records[:2]:
                        for j in (0,1):
                            check(m,record,j)
                    assert m.source_profile(langs[0],day=DAY)['tier']=='limited'
                    check(m,records[-1],0)
                    check(m,records[-1],1,not adverse)
                with SourceTrustMemory(path,'owner',project,'reviewer') as m:
                    result=m.assess_sources(docs,day=DAY)
                    reason=result['assessments'][0]['reason']
                    assert reason==('adverse-history' if adverse else 'well-supported')
                    if n<2:
                        samples.append(result['assessments'][0])
                    try:
                        m.approve_assessed(docs,before,[0],confirmed=True,day=DAY)
                    except ValueError:
                        pass
                    else:
                        raise AssertionError('stale assessment')
                    if adverse:
                        try:
                            m.approve_assessed(docs,result,[0],confirmed=True,day=DAY)
                        except ValueError:
                            pass
                        else:
                            raise AssertionError('adverse approval')
                        assert m.snapshot()['revision']==4
                    else:
                        assert m.approve_assessed(docs,result,[0],confirmed=True,day=DAY)==5
                        assert m.explain(a,b)['action']=='approve'
                    m.clear(m.snapshot()['revision'],confirmed=True)
                    assert m.source_profile(langs[0],day=DAY)['tier']=='unknown'
            n+=1
    assert n==126
    summary=dict(synthetic=True,productionReady=False,heldOutDirectedPairs=42,relations=3,
                 supportedApproved=n,adverseBlocked=n,unknownHeld=2*n,limitedProfiles=2*n,
                 staleRejected=2*n,cleared=2*n,simulatedChecks=12*n)
    out.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',summary),('sample-assessments',samples)]:
        (out/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(summary)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    run(parser.parse_args().output)
