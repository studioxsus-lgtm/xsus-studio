"""Reopen and reverse reviewed corrections across all ordered study pairs."""
import argparse
import json
from itertools import permutations, product
from pathlib import Path
from tempfile import TemporaryDirectory
from association_study import DAY,FACTS,QUERIES,edge
from discovery_study import LABELS,NAMES
from revision_study import batch
from history_model import HistoryMemory


def run(out):
    n=0
    samples=[]
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/'graph.sqlite'
        for (a,b),(old,new) in product(permutations(NAMES,2),permutations(LABELS,2)):
            project='p'+str(n)
            with HistoryMemory(path,'owner',project,'editor') as m:
                m.commit(FACTS,0,confirmed=True,day=DAY)
                m.links([edge(a,b,80,old),edge(b,a,80,old)],1,confirmed=True,day=DAY)
                docs=batch(a,b,old,new,('sq','en','fr'))
                report=m.review(docs,day=DAY)
                m.resolve(docs,report,[dict(index=0,action='replace')],confirmed=True,day=DAY)
                preview=m.preview_undo(3,day=DAY)
            with HistoryMemory(path,'owner',project,'reviewer') as m:
                def check(src,rel,w):
                    item=m.retrieve(QUERIES[src][1],hops=1,day=DAY)['hits'][1]['evidence'][0]
                    assert (item['relation'],item['weight'])==(rel,w)
                check(a,new,70)
                assert m.undo(preview,confirmed=True,day=DAY)==4
                check(a,old,80)
                try:
                    m.undo(preview,confirmed=True,day=DAY)
                except ValueError:
                    pass
                else:
                    raise AssertionError('stale preview accepted')
                assert m.undo(m.preview_undo(4,day=DAY),confirmed=True,day=DAY)==5
                check(a,new,70)
                docs=batch(a,b,new)
                m.resolve(docs,m.review(docs,day=DAY),[dict(index=0,action='retire')],confirmed=True,day=DAY)
                assert len(m.retrieve(QUERIES[a][1],day=DAY)['hits'])==1
                assert m.undo(m.preview_undo(6,day=DAY),confirmed=True,day=DAY)==7
                check(a,new,70)
                check(b,old,80)
                assert [e['undoOf'] for e in m.history()]==[6,None,4,3,None,None]
                if n<2:
                    samples.append(m.history())
                m.clear(7,confirmed=True)
                assert not m.history()
            n+=1
    assert n==252
    summary=dict(synthetic=True,productionReady=False,orderedPairs=42,transitions=6,
                 reopened=n,replacementsUndone=n,redone=n,retirementsUndone=n,
                 staleRejected=n,inversePreserved=n,cleared=n)
    out.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',summary),('sample-histories',samples)]:
        (out/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(summary)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    run(parser.parse_args().output)
