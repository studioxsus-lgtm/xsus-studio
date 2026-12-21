"""Experimental, project-local source assessments from explicit external checks."""
from copy import deepcopy
from consolidation_model import day_number,REVIEW_DAYS
from discovery_model import support
from formalization_model import require,digest
from history_model import stamp
from probabilistic_model import exact
from provenance_model import ProvenanceMemory
from semantic_memory_model import ID


def profile(checks,exclude=None):
    # Repeated claims about a pair count once. An adverse verdict takes priority.
    pairs={}
    for a,b,verdict in checks:
        pair=tuple(sorted((a,b)))
        if pair!=exclude:
            pairs[pair]=min(pairs.get(pair,1),verdict)
    good=sum(pairs.values())
    bad=len(pairs)-good
    tier=('caution' if bad else 'established' if good>=3 else
          'limited' if good else 'unknown')
    return dict(tier=tier,consistent=good,adverse=bad,distinctPairs=len(pairs))


class SourceTrustMemory(ProvenanceMemory):
    def __init__(self,path,owner,project,session):
        super().__init__(path,owner,project,session)
        self._db.executescript("""
        CREATE TABLE IF NOT EXISTS xsus54_checks(
          owner TEXT,project TEXT,revision INTEGER,src TEXT,dst TEXT,family TEXT,
          document TEXT,sentence INTEGER,check_id TEXT,verdict INTEGER,day INTEGER,reviewer TEXT,
          PRIMARY KEY(owner,project,revision,src,dst,document,sentence),
          UNIQUE(owner,project,family,check_id));
        CREATE TRIGGER IF NOT EXISTS xsus54_purge AFTER DELETE ON xsus52_history BEGIN
          DELETE FROM xsus54_checks WHERE owner=OLD.owner AND project=OLD.project AND revision=OLD.revision;
        END;
        """)

    def record_check(self,a,b,revision,document,sentence,check_id,*,accurate,confirmed=False,day=None):
        """The host supplies an authorized verdict from an independent review."""
        require(confirmed is True and type(accurate) is bool,'explicit review required')
        require(type(check_id) is str and ID.fullmatch(check_id),'check identifier')
        require(type(sentence) is int and 0<=sentence<16,'sentence index')
        require(type(revision) is int and 0<revision<2**63,'revision')
        document=deepcopy(document)
        today=day_number(day)
        with self._transaction(True):
            require(self.verify_document(a,b,revision,document),'source mismatch')
            receipt=self._receipt(a,b,revision)
            require(day_number(receipt['day'])<=today,'review predates decision')
            require(any(e['document']==document['id'] and e['sentence']==sentence
                        for c in receipt['claims'] for e in c['evidence']),'unrelated sentence')
            cur=self._db.execute('INSERT OR IGNORE INTO xsus54_checks VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
                (*self._scope,revision,a,b,document['family'],document['id'],sentence,
                 check_id,int(accurate),today,self._session))
            require(cur.rowcount==1,'duplicate check or reviewed sentence')
            return self.source_profile(document['family'],day=stamp(today))

    def _checks(self,today):
        grouped={}
        for family,a,b,v in self._db.execute(
                'SELECT family,src,dst,verdict FROM xsus54_checks WHERE owner=? AND project=? '
                'AND day>? AND day<=?',(*self._scope,today-REVIEW_DAYS,today)):
            grouped.setdefault(family,[]).append((a,b,v))
        return grouped

    def source_profile(self,family,*,day=None):
        require(type(family) is str and ID.fullmatch(family),'family')
        return profile(self._checks(day_number(day)).get(family,[]))

    def assess_sources(self,documents,*,day=None):
        today=day_number(day)
        with self._transaction():
            report=self.discover(documents,day=stamp(today))
            checks=self._checks(today)
            assessments=[]
            for row in report['candidates']:
                pair=tuple(sorted((row['source'],row['target'])))
                families=sorted({e['family'] for e in row['evidence']})
                ratings={f:profile(checks.get(f,[]),pair) for f in families}
                strong=[e for e in row['evidence'] if ratings[e['family']]['tier']=='established']
                count=support(strong)
                if row['status']!='eligible':
                    reason=row['status']
                elif any(r['adverse'] for r in ratings.values()):
                    reason='adverse-history'
                elif count<2:
                    reason='insufficient-track-record'
                elif len(strong)!=len(row['evidence']):
                    reason='unreviewed-contributor'
                else:
                    reason='well-supported'
                assessments.append(dict(reason=reason,establishedSupport=count,families=ratings))
            return dict(schema='xsus-source-trust-v1',discovery=report,assessments=assessments,
                        policy=dict(minimumPairs=3,windowDays=REVIEW_DAYS),productionReady=False,
                        binding=digest([self._scope,today,report,assessments]))

    def approve_assessed(self,documents,assessment,selected,*,confirmed=False,day=None):
        require(confirmed is True,'approval required')
        require(type(selected) is list and 1<=len(selected)<=64,'selection')
        documents,selected=deepcopy((documents,selected))
        today=stamp(day_number(day))
        with self._transaction(True):
            current=self.assess_sources(documents,day=today)
            require(exact(current,assessment),'reassess before approval')
            rows=current['assessments']
            for i in selected:
                require(type(i) is int and 0<=i<len(rows) and rows[i]['reason']=='well-supported',
                        'source review required')
            return super().approve(documents,current['discovery'],selected,confirmed=True,day=today)
