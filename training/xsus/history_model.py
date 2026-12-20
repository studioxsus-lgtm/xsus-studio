"""Transactional history and reviewed recovery for directed relationships."""
import json
from datetime import date
from association_model import MAX_EDGES,field_of
from consolidation_model import REVIEW_DAYS,day_number
from formalization_model import digest,require
from probabilistic_model import exact
from revision_model import RevisionMemory

RETENTION=100


def stamp(number):
    return date.fromordinal(number).isoformat()


def values(record):
    return (record['relation'],record['weight']) if record else (None,None)


class HistoryMemory(RevisionMemory):
    def __init__(self,path,owner,project,session):
        super().__init__(path,owner,project,session)
        self._db.execute("""CREATE TABLE IF NOT EXISTS xsus52_history(
            owner TEXT,project TEXT,revision INTEGER,fields TEXT NOT NULL,payload TEXT NOT NULL,
            PRIMARY KEY(owner,project,revision))""")
        self._db.execute("""CREATE TABLE IF NOT EXISTS xsus52_last(
            owner TEXT,project TEXT,src TEXT,dst TEXT,src_field TEXT,dst_field TEXT,revision INTEGER,
            PRIMARY KEY(owner,project,src,dst))""")
        # A forgotten or replaced endpoint invalidates its whole atomic batch.
        for event,ref in [('DELETE','OLD'),('INSERT','NEW')]:
            self._db.execute(f"""CREATE TRIGGER IF NOT EXISTS xsus52_{event}_purge
                AFTER {event} ON xsus47_facts BEGIN
                DELETE FROM xsus52_history WHERE owner={ref}.owner AND project={ref}.project
                  AND instr(fields,'|' || {ref}.field || '|')>0;
                DELETE FROM xsus52_last WHERE owner={ref}.owner AND project={ref}.project
                  AND (src_field={ref}.field OR dst_field={ref}.field);
                END""")

    def _stored(self):
        return {(a,b):dict(relation=r,weight=w,day=stamp(d),revision=v,session=s)
                for a,b,r,w,d,v,s in self._db.execute(
                    'SELECT src,dst,relation,weight,day,revision,session FROM xsus49_edges '
                    'WHERE owner=? AND project=?',self._scope)}

    def history(self):
        return [json.loads(payload) for payload, in self._db.execute(
            'SELECT payload FROM xsus52_history WHERE owner=? AND project=? ORDER BY revision DESC',
            self._scope)]

    def links(self,changes,expected_revision,*,confirmed=False,replace=False,day=None):
        with self._transaction(True):
            return self._record(changes,expected_revision,confirmed,replace,day_number(day),None)

    def _record(self,changes,expected,confirmed,replace,today,origin):
        before=self._stored()
        latest=self._db.execute('SELECT payload FROM xsus52_history WHERE owner=? AND project=? '
                                'ORDER BY revision DESC LIMIT 1',self._scope).fetchone()
        if latest:
            require(day_number(json.loads(latest[0])['day'])<=today,'out-of-order history')
        rev=super().links(changes,expected,confirmed=confirmed,replace=replace,day=stamp(today))
        if rev==expected:
            return rev
        after=self._stored()
        delta=[dict(source=a,target=b,before=before.get((a,b)),after=after.get((a,b)))
               for a,b in sorted(before.keys() | after.keys()) if before.get((a,b))!=after.get((a,b))]
        for row in delta:
            a,b=row['source'],row['target']
            self._db.execute('INSERT OR REPLACE INTO xsus52_last VALUES(?,?,?,?,?,?,?)',
                             (*self._scope,a,b,field_of(a),field_of(b),rev))
        fields=sorted({field_of(row[k]) for row in delta for k in ('source','target')})
        entry=dict(revision=rev,session=self._session,day=stamp(today),undoOf=origin,changes=delta)
        self._db.execute('INSERT INTO xsus52_history VALUES(?,?,?,?,?)',
                         (*self._scope,rev,'|'+'|'.join(fields)+'|',json.dumps(entry,sort_keys=True)))
        self._db.execute('DELETE FROM xsus52_history WHERE owner=? AND project=? AND revision IN '
                         '(SELECT revision FROM xsus52_history WHERE owner=? AND project=? '
                         'ORDER BY revision DESC LIMIT -1 OFFSET ?)',(*self._scope,*self._scope,RETENTION))
        return rev

    def preview_undo(self,revision,*,day=None):
        """Undo one batch only if all of its changed pairs are still current."""
        require(type(revision) is int and revision>0,'revision')
        today=day_number(day)
        with self._transaction():
            rev,nodes,_=self._graph(today)
            history=self.history()
            entry=next((e for e in history if e['revision']==revision),None)
            require(entry is not None,'unknown or purged revision')
            require(day_number(history[0]['day'])<=today,'invalid date')
            last={(a,b):v for a,b,v in self._db.execute(
                'SELECT src,dst,revision FROM xsus52_last WHERE owner=? AND project=?',self._scope)}
            stored=self._stored()
            changes=[]
            for row in entry['changes']:
                a,b=row['source'],row['target']
                old=row['before']
                require(last.get((a,b))==revision and exact(stored.get((a,b)),row['after']),'superseded')
                require(a in nodes and b in nodes,'inactive endpoint')
                if old:
                    require(0<=today-day_number(old['day'])<REVIEW_DAYS,'expired relationship')
                if values(old)!=values(row['after']):
                    rel,w=values(old)
                    changes.append(dict(source=a,target=b,relation=rel,weight=w))
            require(changes,'no semantic change')
            require(len(stored)+sum(int(c['relation'] is not None)-int((c['source'],c['target']) in stored)
                                    for c in changes)<=MAX_EDGES,'edge limit')
            return dict(schema='xsus-history-v1',revision=rev,entry=entry,changes=changes,
                        binding=digest([self._scope,today,rev,entry,changes]),productionReady=False)

    def undo(self,report,*,confirmed=False,day=None):
        require(confirmed is True and type(report) is dict and type(report.get('entry')) is dict,
                'confirmed preview required')
        today=day_number(day)
        with self._transaction(True):
            origin=report['entry'].get('revision')
            current=self.preview_undo(origin,day=stamp(today))
            require(exact(current,report),'preview again')
            return self._record(current['changes'],current['revision'],True,True,today,origin)
