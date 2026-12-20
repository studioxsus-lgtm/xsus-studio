"""Directed retrieval over explicitly confirmed, scoped memory associations."""
from fractions import Fraction as F
from collections import defaultdict
from datetime import date
from formalization_model import require, digest
from planning_model import integer, fields
from probabilistic_model import exact
from semantic_memory_model import INDEX, PATTERN, NOUN, StaleRevision, normalize
from consolidation_model import ConsolidatedMemory, day_number, REVIEW_DAYS

RELATIONS=('related','requires','supports')
MAX_EDGES=64
MAX_WALKS=20000


def field_of(node):
    return 'Focus' if node.startswith('feature/') else node


def seeds_for(text,nodes):
    keys=set()
    for hit in PATTERN.finditer(normalize(text)):
        token=hit.group()
        if token in NOUN:
            keys.add('feature/'+NOUN[token])
        elif INDEX[token]=='Focus':
            keys.update(k for k in nodes if field_of(k)=='Focus')
        else:
            keys.add(INDEX[token])
    return sorted(keys.intersection(nodes))


def rank_path(path):
    strength,route=path
    return -strength,len(route),route


def search(seeds,edges,hops):
    """Dynamic programming by exact path length. Positive cycles cannot improve a result."""
    adj=defaultdict(list)
    for (a,b),e in edges.items():
        adj[a].append((b,F(e['weight'],100)))
    layer={s:(F(1),(s,)) for s in seeds}
    best=dict(layer)
    for _ in range(hops):
        new={}
        for src,(strength,path) in layer.items():
            for dst,w in adj[src]:
                candidate=(strength*w,path+(dst,))
                if dst not in new or rank_path(candidate)<rank_path(new[dst]):
                    new[dst]=candidate
        for dst,candidate in new.items():
            if dst not in best or rank_path(candidate)<rank_path(best[dst]):
                best[dst]=candidate
        layer=new
    return best


def exhaustive(seeds,edges,hops):
    """Enumerate simple paths independently for certificate replay."""
    winners={}
    work=0
    stack=[((s,),1) for s in seeds]
    while stack:
        path,numerator=stack.pop()
        work+=1
        require(work<=MAX_WALKS,'verification work limit')
        key=path[-1]
        q=F(numerator,100**(len(path)-1))
        old=winners.get(key)
        if old is None or q>old[0] or (q==old[0] and (len(path),path)<(len(old[1]),old[1])):
            winners[key]=(q,path)
        if len(path)<=hops:
            for (a,b),edge in edges.items():
                if a==key and b not in path:
                    stack.append((path+(b,),numerator*edge['weight']))
    return winners


class AssociationMemory(ConsolidatedMemory):
    def __init__(self,path,owner,project,session):
        super().__init__(path,owner,project,session)
        self._db.executescript("""
        CREATE TABLE IF NOT EXISTS xsus49_edges(
          owner TEXT NOT NULL, project TEXT NOT NULL,
          src TEXT NOT NULL, dst TEXT NOT NULL, src_field TEXT NOT NULL, dst_field TEXT NOT NULL,
          relation TEXT NOT NULL, weight INTEGER NOT NULL CHECK(weight BETWEEN 1 AND 100),
          day INTEGER NOT NULL, session TEXT NOT NULL, revision INTEGER NOT NULL,
          PRIMARY KEY(owner,project,src,dst));
        CREATE TRIGGER IF NOT EXISTS xsus49_delete AFTER DELETE ON xsus47_facts
        BEGIN
          DELETE FROM xsus49_edges WHERE owner=OLD.owner AND project=OLD.project
              AND (src_field=OLD.field OR dst_field=OLD.field);
        END;
        CREATE TRIGGER IF NOT EXISTS xsus49_replace AFTER INSERT ON xsus47_facts
        BEGIN
          DELETE FROM xsus49_edges WHERE owner=NEW.owner AND project=NEW.project
              AND (src_field=NEW.field OR dst_field=NEW.field);
        END;
        """)

    def _graph(self,today):
        ranked=self.ranked(day=date.fromordinal(today).isoformat())
        nodes={}
        for rec in ranked['items']:
            if rec['status']!='active':
                continue
            field=rec['field']
            if field=='Focus':
                for feature in rec['value']:
                    nodes['feature/'+feature]=dict(rec,value=feature)
            else:
                nodes[field]=rec
        edges={}
        for a,b,rel,w,day,session,revision in self._db.execute(
                'SELECT src,dst,relation,weight,day,session,revision FROM xsus49_edges '
                'WHERE owner=? AND project=? ORDER BY src,dst',self._scope):
            require(day<=today and rel in RELATIONS and 1<=w<=100 and
                    0<revision<=ranked['revision'],'invalid edge or date')
            if a in nodes and b in nodes and today-day<REVIEW_DAYS:
                edges[a,b]=dict(source=a,target=b,relation=rel,weight=w,
                                confirmed=date.fromordinal(day).isoformat(),session=session,revision=revision)
        return ranked['revision'],nodes,edges

    def links(self,changes,expected_revision,*,confirmed=False,replace=False,day=None):
        """One mutation per ordered pair. A null relation and weight remove a link."""
        require(confirmed is True and type(replace) is bool,'confirmation required')
        require(type(expected_revision) is int and expected_revision>=0,'revision')
        require(type(changes) is list and 1<=len(changes)<=MAX_EDGES,'batch')
        today=day_number(day)
        with self._transaction(True):
            rev,nodes,_=self._graph(today)
            if rev!=expected_revision:
                raise StaleRevision('reread before updating')
            seen=set()
            dirty=False
            for item in changes:
                fields(item,('source','target','relation','weight'))
                a,b,rel,w=(item[k] for k in ('source','target','relation','weight'))
                require(type(a) is str and type(b) is str and a!=b and (a,b) not in seen,'edge identity')
                seen.add((a,b))
                args=(*self._scope,a,b)
                where=' WHERE owner=? AND project=? AND src=? AND dst=?'
                old=self._db.execute('SELECT relation,weight,day FROM xsus49_edges'+where,args).fetchone()
                if rel is None:
                    require(w is None,'deletion')
                    if old:
                        self._db.execute('DELETE FROM xsus49_edges'+where,args)
                        dirty=True
                    continue
                require(a in nodes and b in nodes and rel in RELATIONS,'unsupported link')
                integer(w,1,100)
                if old:
                    require(old[:2]==(rel,w) or replace,'replacement requires approval')
                    if old==(rel,w,today):
                        continue
                self._db.execute('INSERT OR REPLACE INTO xsus49_edges VALUES(?,?,?,?,?,?,?,?,?,?,?)',
                                 (*args,field_of(a),field_of(b),rel,w,today,self._session,rev+1))
                dirty=True
            count=self._db.execute('SELECT count(*) FROM xsus49_edges WHERE owner=? AND project=?',
                                   self._scope).fetchone()[0]
            require(count<=MAX_EDGES,'edge limit')
            if dirty:
                rev+=1
                self._db.execute('UPDATE xsus47_revisions SET rev=? WHERE owner=? AND project=?',
                                 (rev,*self._scope))
            return rev

    def _retrieve(self,text,hops,limit,day,check):
        integer(hops,0,3)
        integer(limit,1,17)
        today=day_number(day)
        rev,nodes,edges=self._graph(today)
        seeds=seeds_for(text,nodes)
        paths=exhaustive(seeds,edges,hops) if check else search(seeds,edges,hops)
        order=sorted(paths,key=lambda k:(k not in seeds,-paths[k][0]*nodes[k]['score'],
                                         len(paths[k][1]),k))
        hits=[]
        for k in order[:limit]:
            strength,path=paths[k]
            hits.append(dict(node=k,direct=k in seeds,record=nodes[k],strength=str(strength),
                             score=str(strength*nodes[k]['score']),path=list(path),
                             evidence=[edges[a,b] for a,b in zip(path,path[1:])]))
        return dict(schema='xsus-associations-v1',revision=rev,seeds=seeds,hits=hits,
                    binding=digest([self._scope,rev,text,hops,limit,today]),
                    productionReady=False,actionsExecuted=False)

    def retrieve(self,text,*,hops=2,limit=8,day=None):
        day=date.fromordinal(day_number(day)).isoformat()
        with self._transaction():
            result=self._retrieve(text,hops,limit,day,False)
            require(exact(result,self._retrieve(text,hops,limit,day,True)),'path replay failed')
            return result

    def verify(self,text,result,*,hops=2,limit=8,day=None):
        try:
            with self._transaction():
                return exact(result,self._retrieve(text,hops,limit,day,True))
        except (ValueError,TypeError,KeyError,RecursionError,AttributeError):
            return False
