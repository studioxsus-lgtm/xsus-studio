"""Experimental, explicitly scoped SQLite memory for XSUS app conversations."""
import json
import re
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from formalization_model import require
from clarification_model import CATALOG, LANGS
from dialogue_model import ALIASES, normalize, extract
from reference_model import LABELS, NOUN, command, resolve, question

TOPICS={
    'Platform':'platform|platforma|platformen|plateforme|sistemi operativ|operating system',
    'Storage':'storage|data storage|ruajtja|ruajtjen|te dhenat|stockage|donnees',
    'Language':'language|gjuha|gjuhen|langue',
    'Access':'access|audience|users|perdoruesit|qasja|acces|utilisateurs',
    'Focus':'focus|last topic|tema e fundit|sujet precedent'
}
INDEX={term:key for key,terms in TOPICS.items() for term in terms.split('|')}
for field,choices in ALIASES.items():
    for terms in choices.values():
        for term in terms.split('|'):
            INDEX[term]=field
for term in NOUN:
    INDEX[term]='Focus'
PATTERN=re.compile(r'(?<!\w)(?:'+'|'.join(map(re.escape,sorted(INDEX,key=lambda x:(-len(x),x))))+r')(?!\w)')
ID=re.compile(r'[A-Za-z0-9][A-Za-z0-9_-]{0,63}')
KEYS=set(CATALOG)|{'Focus'}


class StaleRevision(ValueError):
    pass


def validate(key,value):
    require(type(key) is str and key in KEYS,'unknown memory key')
    if key=='Focus':
        require(type(value) is list and 1<=len(value)<=len(LABELS) and
                all(type(x) is str and x in LABELS for x in value) and
                len(set(value))==len(value),'invalid focus')
    else:
        require(type(value) is str and value in CATALOG[key][1],'invalid preference')


def propose(text):
    """Return a reviewable proposal. Never persist an extracted statement."""
    mentions=extract(text)
    candidates={}
    for field,value,kind in mentions:
        require(kind in ('positive','correction'),'explicit positives only')
        require(field not in candidates or candidates[field]==value,'ambiguous value')
        candidates[field]=value
    require(candidates,'no supported facts')
    return candidates


class Memory:
    """The host binds a trusted owner and project. Session is provenance only."""
    def __init__(self,path,owner,project,session):
        require(all(type(x) is str and ID.fullmatch(x) for x in (owner,project,session)),'scope')
        self._scope=(owner,project)
        self._session=session
        self._db=sqlite3.connect(str(Path(path)),isolation_level=None,timeout=5)
        self._db.execute('PRAGMA secure_delete=ON')
        self._db.executescript("""
        CREATE TABLE IF NOT EXISTS xsus47_revisions(
            owner TEXT, project TEXT, rev INTEGER NOT NULL,
            PRIMARY KEY(owner,project));
        CREATE TABLE IF NOT EXISTS xsus47_facts(
            owner TEXT, project TEXT, field TEXT, value TEXT NOT NULL,
            source TEXT NOT NULL, rev INTEGER NOT NULL,
            PRIMARY KEY(owner,project,field));
        """)

    def close(self):
        self._db.close()

    def __enter__(self):
        return self

    def __exit__(self,*args):
        self.close()

    @contextmanager
    def _transaction(self,write=False):
        self._db.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
        try:
            yield
            self._db.commit()
        except BaseException:
            self._db.rollback()
            raise

    def _snapshot(self):
        row=self._db.execute('SELECT rev FROM xsus47_revisions WHERE owner=? AND project=?',
                             self._scope).fetchone()
        revision=row[0] if row else 0
        facts={}
        for key,raw,session,v in self._db.execute(
                'SELECT field,value,source,rev FROM xsus47_facts WHERE owner=? AND project=? ORDER BY field',
                self._scope):
            value=json.loads(raw)
            validate(key,value)
            require(type(v) is int and 0<v<=revision and ID.fullmatch(session),'invalid record')
            facts[key]=dict(value=value,session=session,revision=v)
        return dict(revision=revision,facts=facts)

    def snapshot(self):
        with self._transaction():
            return self._snapshot()

    def recall(self,query):
        """Map multilingual topic phrases to canonical fields without storing the query."""
        text=normalize(query)
        keys=set()
        specific=set()
        for match in PATTERN.finditer(text):
            word=match.group()
            keys.add(INDEX[word])
            if word in NOUN:
                specific.add(NOUN[word])
        snap=self.snapshot()
        result={}
        for k,r in snap['facts'].items():
            if k not in keys:
                continue
            if k=='Focus' and specific:
                subset=[x for x in r['value'] if x in specific]
                if not subset:
                    continue
                r=dict(r,value=subset)
            result[k]=r
        return dict(revision=snap['revision'],facts=result)

    def review(self,proposed):
        """Current-turn values override saved defaults for this preview only."""
        require(type(proposed) is dict and len(proposed)<=len(KEYS),'proposal')
        snap=self.snapshot()
        effective={k:r['value'] for k,r in snap['facts'].items()}
        conflicts={}
        for k,v in proposed.items():
            validate(k,v)
            if k in effective and effective[k]!=v:
                conflicts[k]=dict(saved=effective[k],proposed=v)
            effective[k]=v
        return dict(revision=snap['revision'],effective=effective,conflicts=conflicts)

    def commit(self,updates,expected_revision,*,confirmed=False,replace=False,forget=()):
        """Atomic compare-and-swap. A replacement needs an explicit second flag."""
        require(confirmed is True and type(replace) is bool,'confirmation required')
        require(type(expected_revision) is int and expected_revision>=0,'revision')
        require(type(updates) is dict and len(updates)<=len(KEYS),'updates')
        require(type(forget) in (tuple,list) and len(forget)<=len(KEYS)
                and all(type(k) is str and k in KEYS for k in forget)
                and not set(forget)&set(updates),'deletion')
        require(updates or forget,'empty change')
        encoded={}
        for k,v in updates.items():
            validate(k,v)
            encoded[k]=json.dumps(v,separators=(',',':'))
        with self._transaction(True):
            before=self._snapshot()
            if before['revision']!=expected_revision:
                raise StaleRevision('reread before updating')
            old=before['facts']
            changed=[k for k in encoded if k not in old or old[k]['value']!=updates[k]]
            removed=set(forget)&set(old)
            require(replace or not any(k in old for k in changed),'explicit replacement required')
            if not changed and not removed:
                return before
            revision=expected_revision+1
            self._db.execute('INSERT OR REPLACE INTO xsus47_revisions VALUES(?,?,?)',
                             (*self._scope,revision))
            for k in removed:
                self._db.execute('DELETE FROM xsus47_facts WHERE owner=? AND project=? AND field=?',
                                 (*self._scope,k))
            for k in changed:
                self._db.execute('INSERT OR REPLACE INTO xsus47_facts VALUES(?,?,?,?,?,?)',
                                 (*self._scope,k,encoded[k],self._session,revision))
            return self._snapshot()

    def clear(self,expected_revision,*,confirmed=False):
        return self.commit({},expected_revision,confirmed=confirmed,forget=sorted(KEYS))

    def clarify(self,brief,language='sq'):
        """Use confirmed preferences as defaults for missing fields only."""
        import clarification_model
        require(clarification_model.compile_brief(brief) is not None,'inconsistent brief')
        snap=self.snapshot()
        current=brief['known']
        defaults={}
        conflicts={}
        for field,record in snap['facts'].items():
            if field not in brief['costs']:
                continue
            if field not in current:
                defaults[field]=record['value']
            elif current[field]!=record['value']:
                conflicts[field]=dict(saved=record['value'],current=current[field])
        candidate=dict(brief,known={**defaults,**current})
        incompatible=clarification_model.compile_brief(candidate) is None
        if incompatible:
            candidate=brief
        return dict(revision=snap['revision'],conflicts=conflicts,
                    applied={} if incompatible else defaults,
                    skipped=defaults if incompatible else {},
                    result=clarification_model.reason(candidate,language))

    def resume(self,text,language='sq'):
        """Interpret one reference against explicitly saved positive feature focus."""
        require(language in LANGS,'language')
        cmd=command(normalize(text).strip(' .!?'))
        require(cmd is not None,'unsupported reference')
        op,pol,ref=cmd
        snap=self.snapshot()
        source=snap['facts'].get('Focus')
        group=source['value'] if source else []
        targets=resolve(ref,group,group)
        return dict(decision='parsed' if targets else 'clarify',revision=snap['revision'],
                    source=source,actionsExecuted=False,productionReady=False,
                    question=None if targets else question(group,language),
                    intents=[dict(operation=op,target=x,polarity=pol) for x in targets])


def propose_focus(turns,language='sq'):
    """Only take positive feature references from a replayable VIII.46 result."""
    import reference_model
    result=reference_model.reason(turns,language)
    require(result['decision']=='parsed' and reference_model.verify(turns,language,result),
            'unresolved conversation')
    targets=list(dict.fromkeys(e['target'] for e in result['intents']
                               if e['polarity']=='requested' and e['operation']!='remove'))
    if len(targets)>1 and 'app' in targets:
        targets.remove('app')
    validate('Focus',targets)
    return {'Focus':targets}
