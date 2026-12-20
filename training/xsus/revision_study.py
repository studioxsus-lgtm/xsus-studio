"""Synthetic, exhaustive ordered-pair review of the seven study nodes."""
import argparse
import json
from itertools import permutations, product
from pathlib import Path
from tempfile import TemporaryDirectory
from association_study import DAY,FACTS,QUERIES,edge
from discovery_study import LANGS,LABELS,NAMES,sentence
from revision_model import RevisionMemory


def batch(a,b,old,new=None,langs=('sq','en'),deny=True):
    rows=[]
    for lang in langs:
        text=sentence(a,b,old,lang,deny)
        if new:
            text+=' '+sentence(a,b,new,lang)
        rows.append(dict(id='doc'+lang,family=lang,text=text,language=lang))
    return rows


def run(out):
    n=0
    samples=[]
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/'graph.sqlite'
        for (a,b),(old,new) in product(permutations(NAMES,2),permutations(LABELS,2)):
            langs=LANGS[n%3:]+LANGS[:n%3]
            project='p'+str(n)
            with RevisionMemory(path,'owner',project,'editor') as m:
                m.commit(FACTS,0,confirmed=True,day=DAY)
                m.links([edge(a,b,80,old),edge(b,a,80,old)],1,confirmed=True,day=DAY)
                def check(docs,action):
                    report=m.review(docs,day=DAY)
                    row,=report['reviews']
                    assert row['action']==action and not report['unmatched'],row
                    return report
                docs=batch(a,b,old,new,langs[:2])
                check(batch(a,b,old,None,langs[:2],False),'keep')
                check(docs[:1],'hold')
                check(docs+batch(a,b,old,None,langs[2:],False),'hold')
                check([docs[0],dict(docs[0],id='clone',family='clone')],'hold')
                report=check(docs,'replace')
                if n<3:
                    samples.append(dict(documents=docs,report=report))
                decision=[dict(index=0,action='replace')]
                assert m.resolve(docs,report,decision,confirmed=True,day=DAY)==3
                try:
                    m.resolve(docs,report,decision,confirmed=True,day=DAY)
                except ValueError:
                    pass
                else:
                    raise AssertionError('stale report accepted')
            with RevisionMemory(path,'owner',project,'reader') as m:
                def hits(node):
                    return m.retrieve(QUERIES[node][1],hops=1,day=DAY)['hits']
                assert hits(a)[1]['evidence'][0]['relation']==new
                docs=batch(a,b,new,None,langs[:2])
                report=check(docs,'retire')
                assert m.resolve(docs,report,[dict(index=0,action='retire')],confirmed=True,day=DAY)==4
                assert len(hits(a))==1 and hits(b)[1]['evidence'][0]['relation']==old
            n+=1
    assert n==252
    summary=dict(synthetic=True,productionReady=False,languages=LANGS,orderedPairs=42,
                 replacementsReopened=n,retirements=n,reversePreserved=n,kept=n,
                 contradictionsHeld=n,clonesHeld=n,singleSourcesHeld=n,staleRejected=n)
    out.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',summary),('sample-reviews',samples)]:
        (out/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(summary)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    run(parser.parse_args().output)
