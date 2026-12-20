"""Synthetic source attribution across multilingual relationship decisions."""
import argparse
import json
from itertools import permutations, product
from pathlib import Path
from tempfile import TemporaryDirectory
from association_study import DAY,FACTS
from discovery_study import LABELS,NAMES,LANGS
from revision_study import batch
from provenance_model import ProvenanceMemory


def run(out):
    n=verified=0
    samples=[]
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/'graph.sqlite'
        for (a,b),(old,new) in product(permutations(NAMES,2),permutations(LABELS,2)):
            project='p'+str(n)
            initial=batch(a,b,old,None,LANGS,False)
            correction=batch(a,b,old,new,LANGS)
            denial=batch(a,b,new,None,LANGS)
            with ProvenanceMemory(path,'owner',project,'editor') as m:
                m.commit(FACTS,0,confirmed=True,day=DAY)
                m.approve(initial,m.discover(initial,day=DAY),[0],confirmed=True,day=DAY)
                for docs,action in [(correction,'replace'),(denial,'retire')]:
                    m.resolve(docs,m.review(docs,day=DAY),[dict(index=0,action=action)],confirmed=True,day=DAY)
            with ProvenanceMemory(path,'owner',project,'reader') as m:
                assert m.explain(a,b)['action']=='retire'
                for rev,docs,kind in [(2,initial,'approve'),(3,correction,'replace'),(4,denial,'retire')]:
                    for d in docs:
                        report=m.explain(a,b,revision=rev,language=d['language'])
                        assert report['action']==kind and report['explanation']
                        assert m.verify_document(a,b,rev,d)
                        assert not m.verify_document(a,b,rev,dict(d,text=d['text']+' '))
                        verified+=1
                for d in initial:
                    assert [e['revision'] for e in m.trace(d['id'])]==[4,3,3,2]
                m.undo(m.preview_undo(4,day=DAY),confirmed=True,day=DAY)
                result=m.explain(a,b)
                assert [e['action'] for e in result['chain']]==['undo','replace']
                assert result['chain'][1]['after']['relation']==new
                if n<2:
                    samples.append(result)
                m.clear(5,confirmed=True)
                assert not m.trace(initial[0]['id']) and not m.explain(a,b,revision=3)['chain']
            n+=1
    assert n==252 and verified==2268
    summary=dict(synthetic=True,productionReady=False,orderedPairs=42,transitions=6,
                 reopened=n,decisionsChecked=3*n,sourceMatches=verified,modifiedRejected=verified,
                 reverseLookups=3*n,restoredOrigins=n,cleared=n)
    out.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',summary),('sample-explanations',samples)]:
        (out/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(summary)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    run(parser.parse_args().output)
