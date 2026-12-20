"""Conservative batch review for previously confirmed directed associations."""
from datetime import date
from itertools import combinations
from association_model import MAX_EDGES, day_number
from discovery_model import DiscoveryMemory, collect, support
from formalization_model import digest, require
from probabilistic_model import exact


def witnesses(items,negative):
    groups={}
    for e in items:
        if e['negative']==negative:
            groups.setdefault(e['family'],set()).add(e['fingerprint'])
    return groups


def joint_pair(denials,affirmations):
    """The same two families must independently corroborate both changes."""
    for x,y in combinations(sorted(denials.keys() & affirmations.keys()),2):
        if all(len(side[x] | side[y])>=2 for side in (denials,affirmations)):
            return [x,y]
    return []


def assess(old,claims,unmatched):
    result=dict(before=old,claims=claims,action='hold',after=None,jointFamilies=[])
    def stop(reason):
        return dict(result,reason=reason)
    if unmatched:
        return stop('unmatched-text')
    if not old:
        return stop('no-active-link')
    if any(c['yes'] and c['no'] for c in claims):
        return stop('contradiction')
    current=next((c for c in claims if c['relation']==old['relation']),None)
    alternatives=[c for c in claims if c['relation']!=old['relation'] and c['yes']]
    if len(alternatives)>1:
        return stop('ambiguous-alternative')
    if not current or not current['no']:
        if current and current['yes']>=2 and not alternatives:
            return dict(result,action='keep',reason='corroborated',after=old.copy())
        return stop('no-explicit-refutation')
    if current['no']<2:
        return stop('weak-refutation')
    if not alternatives:
        return dict(result,action='retire',reason='corroborated-refutation')
    alternative=alternatives[0]
    pair=joint_pair(witnesses(current['evidence'],True),witnesses(alternative['evidence'],False))
    if not pair:
        return stop('insufficient-joint-evidence')
    after=dict(source=old['source'],target=old['target'],relation=alternative['relation'],weight=70)
    return dict(result,action='replace',reason='joint-correction',jointFamilies=pair,after=after)


class RevisionMemory(DiscoveryMemory):
    def review(self,documents,*,day=None):
        grouped,unmatched=collect(documents)
        today=day_number(day)
        pairs={}
        for (a,b,label),items in sorted(grouped.items()):
            no=support([dict(e,negative=False) for e in items if e['negative']])
            pairs.setdefault((a,b),[]).append(dict(relation=label,yes=support(items),no=no,evidence=items))
        with self._transaction():
            rev,_,edges=self._graph(today)
            reviews=[dict(source=a,target=b,**assess(edges.get((a,b)),claims,unmatched))
                     for (a,b),claims in pairs.items()]
            return dict(schema='xsus-revision-v1',revision=rev,reviews=reviews,unmatched=unmatched,
                        binding=digest([self._scope,today,rev,documents]),productionReady=False)

    def resolve(self,documents,report,decisions,*,confirmed=False,day=None):
        """Require explicit index and action for every requested mutation."""
        require(confirmed is True,'confirmation required')
        require(type(decisions) is list and 1<=len(decisions)<=MAX_EDGES,'decisions')
        stamp=date.fromordinal(day_number(day)).isoformat()
        with self._transaction(True):
            current=self.review(documents,day=stamp)
            require(exact(current,report),'review again before applying')
            seen=set()
            changes=[]
            for item in decisions:
                require(type(item) is dict and set(item)=={'index','action'},'decision fields')
                i=item['index']
                require(type(i) is int and 0<=i<len(current['reviews']) and i not in seen,'index')
                seen.add(i)
                row=current['reviews'][i]
                action=row['action']
                require(action in ('replace','retire') and item['action']==action,'action mismatch')
                changes.append(row['after'] if action=='replace' else
                               dict(source=row['source'],target=row['target'],relation=None,weight=None))
            return self.links(changes,current['revision'],confirmed=True,replace=True,day=stamp)
