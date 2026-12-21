"""Controlled mixed batches with separate training pairs and held-out decisions."""
import argparse
import json
from itertools import permutations
from pathlib import Path
from tempfile import TemporaryDirectory
from association_study import FACTS,DAY
from discovery_study import LABELS,LANGS,NAMES,sentence
from knowledge_integration_model import IntegratedMemory
from source_trust_study import check,seed


def fixture(m,a,b,old,new,langs,adverse=False):
    m.commit(FACTS,0,confirmed=True,day=DAY)
    records=seed(m,a,b,langs)
    for i,record in enumerate(records):
        for j in range(len(langs)):
            check(m,record,j,not (adverse and i==2 and j==0))
    used={frozenset((x,y)) for x,y,_,_ in records}|{frozenset((a,b))}
    c=next(x for x in NAMES if x!=a and frozenset((a,x)) not in used)
    def docs(claims):
        return [dict(id='D'+l,family=l,language=l,text=' '.join(
            sentence(x,y,r,l,neg) for x,y,r,neg in claims)) for l in langs]
    initial=docs([(a,b,old,False),(b,a,old,False)])
    m.approve(initial,m.discover(initial,day=DAY),[0,1],confirmed=True,day=DAY)
    return docs([(a,b,old,True),(a,b,new,False),(b,a,old,True),(a,c,new,False)])


def decisions(plan):
    return [dict(index=i,action=r['action']) for i,r in enumerate(plan['rows'])]


def run(out):
    n=0
    samples=[]
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/'trial.sqlite'
        for a,b in permutations(NAMES,2):
            for old,new in permutations(LABELS,2):
                project='p'+str(n)
                langs=(LANGS[n%3],LANGS[(n+1)%3])
                with IntegratedMemory(path,'owner',project,'editor') as m:
                    docs=fixture(m,a,b,old,new,langs)
                    plan=m.plan_knowledge(docs,day=DAY)
                    actions=decisions(plan)
                    assert sorted(r['action'] for r in actions)==['approve','replace','retire']
                    assert m.apply_knowledge(docs,plan,actions,confirmed=True,day=DAY)==6
                    if n<2:
                        samples.append(plan)
                with IntegratedMemory(path,'owner',project,'reader') as m:
                    assert len(m.history()[0]['changes'])==3
                    for row in plan['rows']:
                        x,y=row['source'],row['target']
                        assert m.explain(x,y)['action']==row['action']
                        assert all(m.verify_document(x,y,6,d) for d in docs)
                    assert m._stored()[a,b]['relation']==new and (b,a) not in m._stored()
                    try:
                        m.apply_knowledge(docs,plan,actions,confirmed=True,day=DAY)
                    except ValueError:
                        pass
                    else:
                        raise AssertionError('stale plan')
                    assert m.undo(m.preview_undo(6,day=DAY),confirmed=True,day=DAY)==7
                    assert len(m._stored())==5 and all(m._stored()[pair]['relation']==old
                                                      for pair in [(a,b),(b,a)])
                n+=1
    assert n==252
    summary=dict(synthetic=True,productionReady=False,orderedPairs=42,transitions=6,
                 mixedBatches=n,decisions=3*n,sourceMatches=6*n,staleRejected=n,atomicUndos=n)
    out.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',summary),('sample-plans',samples)]:
        (out/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(summary)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    run(parser.parse_args().output)
