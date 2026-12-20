"""Consolidation of confirmed app preferences over UTC calendar days."""
from contextlib import contextmanager
from datetime import datetime, timezone, date
from formalization_model import require
from semantic_memory_model import Memory, KEYS, StaleRevision, validate, propose
from clarification_model import compile_brief, reason

REVIEW_DAYS = 90


def day_number(day):
    if day is None:
        return datetime.now(timezone.utc).date().toordinal()
    require(type(day) is str and len(day)==10, 'ISO date required')
    parsed=date.fromisoformat(day)
    require(parsed.isoformat()==day,'invalid date format')
    return parsed.toordinal()


def merge(proposals):
    """Collapse identical canonical values. Return disagreements for review."""
    require(type(proposals) is list and 1<=len(proposals)<=64,'batch size')
    unique={}
    count=0
    for proposal in proposals:
        require(type(proposal) is dict and 1<=len(proposal)<=len(KEYS),'proposal')
        for field,value in proposal.items():
            validate(field,value)
            count+=1
            values=unique.setdefault(field,[])
            if value not in values:
                values.append(value[:] if type(value) is list else value)
    return dict(updates={k:v[0] for k,v in unique.items() if len(v)==1},
                conflicts={k:v for k,v in unique.items() if len(v)>1},
                duplicates=count-sum(map(len,unique.values())))


def from_turns(turns):
    require(type(turns) is list and 1<=len(turns)<=64,'turn count')
    return merge([propose(text) for text in turns])


class ConsolidatedMemory(Memory):
    """Maintain one compact evidence summary per active VIII.47 fact."""
    def __init__(self,path,owner,project,session):
        super().__init__(path,owner,project,session)
        self._db.executescript("""
        CREATE TABLE IF NOT EXISTS xsus48_support(
            owner TEXT NOT NULL, project TEXT NOT NULL, field TEXT NOT NULL,
            first_day INTEGER NOT NULL, last_day INTEGER NOT NULL, days INTEGER NOT NULL,
            CHECK(first_day>0 AND last_day>=first_day AND days BETWEEN 1 AND last_day-first_day+1),
            PRIMARY KEY(owner,project,field));
        CREATE TRIGGER IF NOT EXISTS xsus48_forget AFTER DELETE ON xsus47_facts
        BEGIN
          DELETE FROM xsus48_support WHERE owner=OLD.owner AND project=OLD.project AND field=OLD.field;
        END;
        CREATE TRIGGER IF NOT EXISTS xsus48_replace AFTER INSERT ON xsus47_facts
        BEGIN
          DELETE FROM xsus48_support WHERE owner=NEW.owner AND project=NEW.project AND field=NEW.field;
        END;
        """)

    @contextmanager
    def _transaction(self,write=False):
        # The outer write owns both the VIII.47 commit and the support update.
        if self._db.in_transaction:
            yield
        else:
            with super()._transaction(write):
                yield

    def _support(self):
        return {k:(first,last,n) for k,first,last,n in self._db.execute(
            'SELECT field,first_day,last_day,days FROM xsus48_support WHERE owner=? AND project=?',
            self._scope)}

    def commit(self,updates,expected_revision,*,confirmed=False,replace=False,forget=(),day=None):
        today=day_number(day)
        with self._transaction(True):
            before=self._snapshot()
            old=self._support()
            result=super().commit(updates,expected_revision,confirmed=confirmed,
                                  replace=replace,forget=forget)
            changed={}
            for key,value in updates.items():
                previous=old.get(key)
                if previous:
                    require(today>=previous[1],'out-of-order confirmation')
                if previous and before['facts'][key]['value']==value:
                    if today==previous[1]:
                        continue
                    changed[key]=(previous[0],today,previous[2]+1)
                else:
                    changed[key]=(today,today,1)
            if changed:
                revision=expected_revision+1
                if result['revision']==expected_revision:
                    self._db.execute('UPDATE xsus47_revisions SET rev=? WHERE owner=? AND project=?',
                                     (revision,*self._scope))
                for key,summary in changed.items():
                    self._db.execute('INSERT OR REPLACE INTO xsus48_support VALUES(?,?,?,?,?,?)',
                                     (*self._scope,key,*summary))
                    self._db.execute('UPDATE xsus47_facts SET source=?,rev=? WHERE owner=? AND project=? AND field=?',
                                     (self._session,revision,*self._scope,key))
            return self._snapshot()

    def consolidate(self,proposals,expected_revision,*,confirmed=False,replace=False,day=None):
        batch=merge(proposals)
        require(not batch['conflicts'],'conflicting batch requires review')
        return self.commit(batch['updates'],expected_revision,confirmed=confirmed,replace=replace,day=day)

    def ranked(self,*,day=None):
        """Rank by a transparent heuristic. Age alone never deletes a fact."""
        today=day_number(day)
        with self._transaction():
            snap=self._snapshot()
            support=self._support()
            items=[]
            for key,fact in snap['facts'].items():
                row=support.get(key)
                if row is None:
                    items.append(dict(field=key,**fact,status='undated',score=0,days=0,age=None))
                    continue
                first,last,n=row
                age=today-last
                require(age>=0,'read before last confirmation')
                score=max(0,60-min(age,60))+min(n,4)*10
                items.append(dict(field=key,**fact,status='review' if age>=REVIEW_DAYS else 'active',
                                  score=score,days=n,age=age,first=date.fromordinal(first).isoformat(),
                                  last=date.fromordinal(last).isoformat()))
            items.sort(key=lambda x:(x['status']!='active',-x['score'],x['field']))
            return dict(revision=snap['revision'],items=items)

    def clarify(self,brief,language='sq',*,day=None):
        require(compile_brief(brief) is not None,'inconsistent brief')
        view=self.ranked(day=day)
        defaults,conflicts,review={},{},{}
        current=brief['known']
        for record in view['items']:
            field=record['field']
            if field not in brief['costs']:
                continue
            if field in current:
                if current[field]!=record['value']:
                    conflicts[field]=dict(saved=record['value'],current=current[field])
            elif record['status']!='active':
                review[field]=record['status']
            else:
                defaults[field]=record['value']
        candidate=dict(brief,known={**defaults,**current})
        incompatible=compile_brief(candidate) is None
        return dict(revision=view['revision'],conflicts=conflicts,review=review,
                    applied={} if incompatible else defaults,skipped=defaults if incompatible else {},
                    result=reason(brief if incompatible else candidate,language))

    def resume(self,text,language='sq',*,day=None):
        with self._transaction():
            view=self.ranked(day=day)
            if any(r['field']=='Focus' and r['status']!='active' for r in view['items']):
                return dict(decision='clarify',reason='focus-needs-confirmation',
                            intents=[],revision=view['revision'],actionsExecuted=False,productionReady=False)
            return super().resume(text,language)
