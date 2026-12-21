"""One reviewed transaction for additions, replacements and retirements."""
import json
from copy import deepcopy
from association_model import MAX_EDGES
from consolidation_model import day_number
from formalization_model import digest,require
from history_model import stamp
from probabilistic_model import exact
from source_trust_model import SourceTrustMemory,profile

WRITES=('approve','replace','retire')


class IntegratedMemory(SourceTrustMemory):
    def plan_knowledge(self,documents,*,day=None):
        today=day_number(day)
        date=stamp(today)
        with self._transaction():
            assessed=self.assess_sources(documents,day=date)
            discovery=assessed['discovery']
            review=self.review(documents,day=date)
            checks=self._checks(today)
            by_pair={}
            for c,rating in zip(discovery['candidates'],assessed['assessments']):
                by_pair.setdefault((c['source'],c['target']),[]).append((c,rating))
            markers={(a,b):rev for a,b,rev in self._db.execute(
                'SELECT src,dst,revision FROM xsus52_last WHERE owner=? AND project=?',self._scope)}
            stored=self._stored()
            rows=[]
            for item in review['reviews']:
                a,b=item['source'],item['target']
                pair=(a,b)
                previous=markers.get(pair)
                receipt=self._receipt(a,b,previous) if previous else None
                families={e['family'] for c in item['claims'] for e in c['evidence']}
                excluded=tuple(sorted(pair))
                ratings={f:profile(checks.get(f,[]),excluded) for f in sorted(families)}
                action,reason=item['action'],item['reason']
                after=item['after']
                if pair not in stored:
                    candidates=by_pair[pair]
                    if previous:
                        reason='prior-removal'
                    elif len(candidates)!=1:
                        reason='multiple-claims'
                    else:
                        c,rating=candidates[0]
                        reason=rating['reason']
                        if reason=='well-supported':
                            action='approve'
                            after={k:c[k] for k in ('source','target','relation','weight')}
                elif not item['before']:
                    reason='inactive-link'
                elif action in WRITES or action=='keep':
                    if not receipt or not exact(receipt['after'],stored[pair]):
                        action,reason='hold','history-unavailable'
                    elif any(r['adverse'] for r in ratings.values()):
                        action,reason='hold','adverse-history'
                    elif any(r['tier']!='established' for r in ratings.values()):
                        action,reason='hold','insufficient-track-record'
                rows.append(dict(item,action=action,reason=reason,after=None if action=='hold' else after,
                                 families=ratings,previousRevision=previous,
                                 previousAction=receipt['action'] if receipt else None))
            return dict(schema='xsus-integrated-v1',day=date,revision=review['revision'],rows=rows,
                        unmatched=review['unmatched'],policy=assessed['policy'],productionReady=False,
                        binding=digest([self._scope,assessed['binding'],review['binding'],rows]))

    def apply_knowledge(self,documents,plan,decisions,*,confirmed=False,day=None):
        """Require one explicit action per selected row. Save all selected rows or none."""
        require(confirmed is True,'explicit confirmation required')
        require(type(decisions) is list and 1<=len(decisions)<=MAX_EDGES,'decisions')
        documents,decisions=deepcopy((documents,decisions))
        date=stamp(day_number(day))
        with self._transaction(True):
            current=self.plan_knowledge(documents,day=date)
            require(exact(current,plan),'knowledge plan changed')
            selected={}
            for decision in decisions:
                require(type(decision) is dict and set(decision)=={'index','action'},'decision fields')
                i=decision['index']
                require(type(i) is int and 0<=i<len(current['rows']) and i not in selected,'index')
                row=current['rows'][i]
                require(row['action'] in WRITES and decision['action']==row['action'],'blocked or wrong action')
                selected[i]=row
            changes=[r['after'] if r['action']!='retire' else
                     dict(source=r['source'],target=r['target'],relation=None,weight=None)
                     for r in selected.values()]
            rev=self.links(changes,current['revision'],confirmed=True,replace=True,day=date)
            for row in selected.values():
                self._attach(rev,row,row['action'],row['claims'],documents)
                a,b=row['source'],row['target']
                receipt=self._receipt(a,b,rev)
                receipt['integration']=dict(schema=current['schema'],policy=current['policy'],
                    reason=row['reason'],previousRevision=row['previousRevision'],
                    familyCount=len(row['families']))
                self._db.execute('UPDATE xsus53_receipts SET payload=? WHERE owner=? AND project=? '
                                 'AND revision=? AND src=? AND dst=?',
                                 (json.dumps(receipt,sort_keys=True),*self._scope,rev,a,b))
            return rev
