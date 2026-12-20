"""Synthetic graph replay with an independent Cartesian path oracle."""
from association_model import AssociationMemory
from tempfile import TemporaryDirectory
from pathlib import Path
from itertools import product
from fractions import Fraction as F
from formalization_model import digest
import argparse
import random
import json

DAY='2026-01-01'
FACTS=dict(Platform='Android',Storage='Cloud',Access='Team',Language='SQ',
           Focus=['orders','clients','payments'])
QUERIES={'Platform':['platforma','platform','plateforme'],
         'Storage':['ruajtja','storage','stockage'],
         'Access':['qasja','users','utilisateurs'],
         'Language':['gjuha','language','langue'],
         'feature/orders':['porositë','orders','commandes'],
         'feature/clients':['klientët','customers','clients'],
         'feature/payments':['pagesat','payments','paiements']}


def edge(a,b,w=80,rel='related'):
    return dict(source=a,target=b,weight=w,relation=rel)


def oracle(seed,links,hops):
    weights={(x['source'],x['target']):x['weight'] for x in links}
    best={seed:(F(1),[seed])}
    for size in range(1,hops+1):
        for suffix in product(sorted(QUERIES),repeat=size):
            route=[seed,*suffix]
            q=F(1)
            for pair in zip(route,route[1:]):
                if pair not in weights:
                    break
                q*=F(weights[pair],100)
            else:
                dst=route[-1]
                if dst not in best or q>best[dst][0]:
                    best[dst]=(q,route)
    return best


def evaluate():
    rng=random.Random(849031)
    inventory=[]
    samples=[]
    checks=hits=indirect=mutations=0
    with TemporaryDirectory() as d:
        path=Path(d)/'study.sqlite'
        for i in range(120):
            owner='owner'+str(i%10)
            project='project'+str(i//10)
            keys=sorted(QUERIES)
            pairs=[(a,b) for a in keys for b in keys if a!=b]
            links=[edge(a,b,rng.choice([25,50,75,90,100]),rng.choice(['related','requires','supports']))
                   for a,b in rng.sample(pairs,8+i%14)]
            inventory.append(links)
            with AssociationMemory(path,owner,project,'writer') as m:
                m.commit(FACTS,0,confirmed=True,day=DAY)
                m.links(links,1,confirmed=True,day=DAY)
            with AssociationMemory(path,owner,project,'reader') as m:
                for seed in keys:
                    hops=1+i%3
                    best=oracle(seed,links,hops)
                    order=sorted(best,key=lambda k:(k!=seed,-best[k][0],len(best[k][1]),k))
                    for query in QUERIES[seed]:
                        result=m.retrieve(query,hops=hops,day=DAY)
                        assert result['seeds']==[seed] and [x['node'] for x in result['hits']]==order
                        for hit in result['hits']:
                            q,route=best[hit['node']]
                            assert hit['strength']==str(q) and hit['path']==route
                            assert hit['score']==str(70*q)
                            hits+=1
                            indirect+=not hit['direct']
                        checks+=1
                        if i==2 and seed=='feature/orders':
                            samples.append(dict(query=query,result=result))
                    for key,v in [('binding','bad'),('hits',[])]:
                        assert not m.verify(query,dict(result,**{key:v}),hops=hops,day=DAY)
                        mutations+=1
                m.clear(2,confirmed=True)
                assert not m.retrieve('focus',day=DAY)['hits']
                assert not m._db.execute('SELECT count(*) FROM xsus49_edges WHERE owner=? AND project=?',
                                         (owner,project)).fetchone()[0]
    return dict(seed=849031,graphs=len(inventory),inventory=digest(inventory),languages=['sq','en','fr'],
                queryChecks=checks,hits=hits,indirectHits=indirect,mutationsRejected=mutations,
                clearedScopes=len(inventory),productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-paths',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2,ensure_ascii=False)+'\n')
    print(report)
