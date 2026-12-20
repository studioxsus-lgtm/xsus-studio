"""Scoped evidence receipts for approved graph decisions."""
from copy import deepcopy
import json
from discovery_model import collect
from formalization_model import digest,require
from history_model import HistoryMemory,RETENTION
from semantic_memory_model import ID

MESSAGES={
    'approve': ('Dy ose më shumë familje burimesh mbështetën lidhjen me formulime të ndryshme.',
                'At least two source families supported the link with distinct statements.',
                'Au moins deux familles de sources ont confirmé le lien avec des formulations distinctes.'),
    'replace': ('Dy familje burimesh mohuan lidhjen e vjetër dhe mbështetën të njëjtin korrigjim.',
                'Two source families denied the old link and supported the same correction.',
                'Deux familles de sources ont réfuté le lien précédent et confirmé la même correction.'),
    'retire': ('Të paktën dy familje burimesh mohuan lidhjen pa propozuar një alternativë.',
               'At least two source families denied the link without proposing an alternative.',
               'Au moins deux familles de sources ont réfuté le lien sans proposer d’alternative.'),
    'manual': ('Ndryshim manual i konfirmuar pa prova dokumentare.',
               'Confirmed manual change without documentary evidence.',
               'Modification manuelle confirmée sans preuve documentaire.'),
    'undo': ('U miratua zhbërja e një ndryshimi të mëparshëm.',
             'A previous change was explicitly reversed.',
             'Une modification précédente a été annulée avec confirmation.'),
    'unknown': ('Origjina nuk është e disponueshme.','Provenance is unavailable.','Origine indisponible.')
}


def references(claims,documents):
    hashes={d['id']:digest(d) for d in documents}
    return [dict(relation=c['relation'],yes=c['yes'],no=c['no'],evidence=[
        dict({k:e[k] for k in ('document','family','language','sentence','negative','inverse','fingerprint')},
             documentDigest=hashes[e['document']]) for e in c['evidence']]) for c in claims]


class ProvenanceMemory(HistoryMemory):
    def __init__(self,path,owner,project,session):
        super().__init__(path,owner,project,session)
        self._db.executescript("""
        CREATE TABLE IF NOT EXISTS xsus53_receipts(
            owner TEXT, project TEXT, revision INTEGER, src TEXT, dst TEXT, payload TEXT NOT NULL,
            PRIMARY KEY(owner,project,revision,src,dst));
        CREATE TRIGGER IF NOT EXISTS xsus53_prune AFTER DELETE ON xsus52_history BEGIN
            DELETE FROM xsus53_receipts WHERE owner=OLD.owner AND project=OLD.project
              AND revision=OLD.revision;
        END;
        """)

    def _record(self,changes,expected,confirmed,replace,today,origin):
        rev=super()._record(changes,expected,confirmed,replace,today,origin)
        if rev==expected:
            return rev
        entry=self._entry(rev)
        original=self._entry(origin) if origin else None
        for row in entry['changes']:
            a,b=row['source'],row['target']
            prior=None
            if original and row['after']:
                old=next(c for c in original['changes'] if (c['source'],c['target'])==(a,b))
                prior=old['before']['revision']
            receipt=dict(action='undo' if origin else 'manual',revision=rev,session=self._session,
                         day=entry['day'],undoOf=origin,restoredFrom=prior,claims=[],jointFamilies=[],**row)
            self._db.execute('INSERT INTO xsus53_receipts VALUES(?,?,?,?,?,?)',
                             (*self._scope,rev,a,b,json.dumps(receipt,sort_keys=True)))
        return rev

    def _entry(self,rev):
        row=self._db.execute('SELECT payload FROM xsus52_history WHERE owner=? AND project=? '
                             'AND revision=?',(*self._scope,rev)).fetchone()
        return json.loads(row[0]) if row else None

    def _receipt(self,a,b,rev):
        row=self._db.execute('SELECT payload FROM xsus53_receipts WHERE owner=? AND project=? '
                             'AND revision=? AND src=? AND dst=?',(*self._scope,rev,a,b)).fetchone()
        return json.loads(row[0]) if row else None

    def _attach(self,rev,row,action,claims,documents):
        a,b=row['source'],row['target']
        receipt=self._receipt(a,b,rev)
        require(receipt and receipt['action']=='manual','missing decision')
        receipt.update(action=action,claims=references(claims,documents),jointFamilies=row.get('jointFamilies',[]))
        self._db.execute('UPDATE xsus53_receipts SET payload=? WHERE owner=? AND project=? '
                         'AND revision=? AND src=? AND dst=?',
                         (json.dumps(receipt,sort_keys=True),*self._scope,rev,a,b))

    def approve(self,documents,report,selected,*,confirmed=False,day=None):
        documents,report,selected=deepcopy((documents,report,selected))
        with self._transaction(True):
            rev=super().approve(documents,report,selected,confirmed=confirmed,day=day)
            for i in selected:
                c=report['candidates'][i]
                claim=dict(relation=c['relation'],yes=c['support'],no=0,evidence=c['evidence'])
                self._attach(rev,c,'approve',[claim],documents)
            return rev

    def resolve(self,documents,report,decisions,*,confirmed=False,day=None):
        documents,report,decisions=deepcopy((documents,report,decisions))
        with self._transaction(True):
            rev=super().resolve(documents,report,decisions,confirmed=confirmed,day=day)
            for decision in decisions:
                row=report['reviews'][decision['index']]
                self._attach(rev,row,row['action'],row['claims'],documents)
            return rev

    def explain(self,a,b,*,revision=None,language='sq'):
        """Newest recorded decision for this pair, or a specific historical decision."""
        require(language in ('sq','en','fr'),'language')
        require(type(a) is str and type(b) is str and a!=b,'pair')
        require(revision is None or type(revision) is int and 0<revision<2**63,'revision')
        with self._transaction():
            if revision is None:
                current=self._stored().get((a,b))
                marker=self._db.execute('SELECT revision FROM xsus52_last WHERE owner=? AND project=? '
                                        'AND src=? AND dst=?',(*self._scope,a,b)).fetchone()
                revision=current['revision'] if current else (marker[0] if marker else None)
                if not current and marker:
                    last=self._receipt(a,b,revision)
                    if last and last['after']:
                        revision=None
            chain=[]
            cursor=revision
            while cursor and len(chain)<RETENTION:
                receipt=self._receipt(a,b,cursor)
                if not receipt:
                    break
                chain.append(receipt)
                cursor=receipt['restoredFrom']
                require(cursor is None or 0<cursor<receipt['revision'],'invalid origin')
            kind=chain[0]['action'] if chain else 'unknown'
            index=('sq','en','fr').index(language)
            message=MESSAGES[kind][index]
            if chain:
                row=chain[0]
                before=(row['before'] or {}).get('relation','∅')
                after=(row['after'] or {}).get('relation','∅')
                message=f'{a} → {b} ({before} → {after}). '+message
                if kind=='undo' and len(chain)>1:
                    message+=' '+MESSAGES[chain[-1]['action']][index]
            return dict(source=a,target=b,revision=revision,action=kind,chain=chain,
                        explanation=message,
                        missingRevision=cursor,productionReady=False)

    def trace(self,document):
        require(type(document) is str and ID.fullmatch(document),'document identifier')
        rows=self._db.execute('SELECT payload FROM xsus53_receipts WHERE owner=? AND project=? '
                              'ORDER BY revision DESC,src,dst',self._scope)
        hits=[]
        for payload, in rows:
            r=json.loads(payload)
            for c in r['claims']:
                for e in c['evidence']:
                    if e['document']==document:
                        hits.append(dict(revision=r['revision'],source=r['source'],target=r['target'],
                                         action=r['action'],relation=c['relation'],**e))
        return hits

    def verify_document(self,a,b,revision,document):
        """Compare an exact resubmitted source to this decision's stored references."""
        try:
            grouped,_=collect([document])
            report=self.explain(a,b,revision=revision)
            if not report['chain'] or revision is None:
                return False
            matches=[(c['relation'],e) for c in report['chain'][0]['claims']
                     for e in c['evidence'] if e['document']==document['id']]
            return bool(matches) and all(e['documentDigest']==digest(document) and
                any(all(item[k]==v for k,v in e.items() if k!='documentDigest')
                    for item in grouped.get((a,b,label),[])) for label,e in matches)
        except (ValueError,TypeError,KeyError,AttributeError):
            return False
