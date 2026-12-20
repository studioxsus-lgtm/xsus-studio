"""Reviewable relation discovery from short multilingual app statements."""
import re
from collections import defaultdict
from formalization_model import digest, require
from planning_model import fields
from probabilistic_model import exact
from semantic_memory_model import ID
from reference_model import NOUN
from dialogue_model import normalize
from association_model import AssociationMemory, day_number, MAX_EDGES

# Each group lists affirmative, negative and inverse formulations.
FORMS = {
    'sq': {
        'requires': ('kerkon|kerkojne|ka nevoje per|kane nevoje per',
                     'nuk kerkon|nuk kerkojne|nuk ka nevoje per|nuk kane nevoje per',
                     'kerkohet nga|kerkohen nga'),
        'supports': ('mbeshtet|mbeshtesin','nuk mbeshtet|nuk mbeshtesin',
                     'mbeshtetet nga|mbeshteten nga'),
        'related': ('lidhet me|lidhen me','nuk lidhet me|nuk lidhen me','')},
    'en': {
        'requires': ('requires|require|needs|need|depends on|depend on',
                     'does not require|do not require|does not need|do not need|does not depend on|do not depend on',
                     'is required by|are required by'),
        'supports': ('supports|support','does not support|do not support','is supported by|are supported by'),
        'related': ('is related to|are related to|is linked to|are linked to',
                    'is not related to|are not related to|is not linked to|are not linked to','')},
    'fr': {
        'requires': ('necessite|necessitent|exige|exigent|depend de|dependent de',
                     'ne necessite pas|ne necessitent pas|n exige pas|n exigent pas',
                     'est requis par|est requise par|sont requis par|sont requises par'),
        'supports': ('prend en charge|prennent en charge|soutient|soutiennent',
                     'ne prend pas en charge|ne prennent pas en charge|ne soutient pas|ne soutiennent pas',
                     'est pris en charge par|est prise en charge par|sont pris en charge par|sont prises en charge par'),
        'related': ('est lie a|est liee a|sont lies a|sont liees a',
                    'n est pas lie a|n est pas liee a|ne sont pas lies a|ne sont pas liees a','')}
}
NODES={term:'feature/'+key for term,key in NOUN.items()}
for name,terms in {
    'Storage':'storage|data storage|ruajtja|ruajtjen|ruajtja e te dhenave|ruajtjen e te dhenave|stockage|stockage des donnees',
    'Platform':'platform|platforma|platformen|plateforme',
    'Access':'access|qasja|qasjen|acces',
    'Language':'language|gjuha|gjuhen|langue'
}.items():
    NODES.update({x:name for x in terms.split('|') if x})
NODES.update({'klientet':'feature/clients',
              'identifikimi':'feature/login','hyrjen':'feature/login','hyrja':'feature/login',
              'kerkimet':'feature/search','kerkimi':'feature/search','kerkimin':'feature/search',
              'menuja':'feature/menu','eksporti':'feature/export'})
# French à + le/les contracts to au/aux.
positive,negative,inverse=FORMS['fr']['related']
def contractions(forms):
    return '|'.join(p+suffix for p in forms.split('|') for suffix in ('','u','ux'))


FORMS['fr']['related']=(contractions(positive),contractions(negative),inverse)
RULES={lang:sorted(((p,rel,i) for rel,forms in relations.items()
                    for i,form in enumerate(forms) for p in form.split('|') if p),
                   key=lambda r:-len(r[0])) for lang,relations in FORMS.items()}


def noun(raw,lang):
    articles={'fr':('les ','la ','le ','l ','un ','une ','des '),'en':('the ','a ','an '),'sq':()}
    if raw in NODES:
        return NODES[raw]
    for prefix in articles[lang]:
        if raw.startswith(prefix):
            return NODES.get(raw[len(prefix):])
    return None


def extract(sentence,lang):
    require(lang in RULES,'language')
    s=normalize(sentence)
    if s.endswith('.'):
        s=s[:-1].rstrip()
    for phrase,rel,kind in RULES[lang]:
        left,sep,right=s.partition(' '+phrase+' ')
        if not sep:
            continue
        a,b=noun(left,lang),noun(right,lang)
        if a and b and a!=b:
            if kind==2:
                a,b=b,a
            return dict(source=a,target=b,relation=rel,negative=kind==1,
                        inverse=kind==2,phrase=phrase,fingerprint=digest(s))
    return None


def support(evidence):
    """Match distinct source families to distinct normalized statements."""
    options=defaultdict(set)
    for e in evidence:
        if not e['negative']:
            options[e['family']].add(e['fingerprint'])
    owners={}
    def augment(family,seen):
        for phrase in sorted(options[family]):
            if phrase in seen:
                continue
            seen.add(phrase)
            if phrase not in owners or augment(owners[phrase],seen):
                owners[phrase]=family
                return True
        return False
    for family in sorted(options):
        augment(family,set())
    return len(owners)


def collect(documents):
    require(type(documents) is list and 1<=len(documents)<=32,'document count')
    seen=set()
    grouped=defaultdict(list)
    rejected=[]
    for d in documents:
        fields(d,('id','family','language','text'))
        for k in ('id','family'):
            require(type(d[k]) is str and ID.fullmatch(d[k]),'source identifier')
        require(d['id'] not in seen and d['language'] in RULES,'duplicate source or language')
        seen.add(d['id'])
        text=d['text']
        require(type(text) is str and 0<len(text)<=1500 and text.strip(),'text bounds')
        statements=[s.strip() for s in re.split(r'(?<=[.!?])\s+',text) if s.strip()]
        require(len(statements)<=16,'sentence limit')
        for index,s in enumerate(statements):
            claim=extract(s,d['language'])
            ref=dict(document=d['id'],family=d['family'],language=d['language'],sentence=index)
            if not claim:
                rejected.append(ref)
                continue
            key=tuple(claim.pop(k) for k in ('source','target','relation'))
            grouped[key].append(dict(ref,**claim))
    require(len(grouped)<=MAX_EDGES,'candidate limit')
    return grouped,rejected


class DiscoveryMemory(AssociationMemory):
    def discover(self,documents,*,day=None):
        grouped,rejected=collect(documents)
        today=day_number(day)
        with self._transaction():
            revision,nodes,_=self._graph(today)
            stored={(a,b):r for a,b,r in self._db.execute(
                'SELECT src,dst,relation FROM xsus49_edges WHERE owner=? AND project=?',self._scope)}
            positives=defaultdict(set)
            for (a,b,rel),items in grouped.items():
                if any(not e['negative'] for e in items):
                    positives[a,b].add(rel)
            candidates=[]
            for (a,b,rel),items in sorted(grouped.items()):
                n=support(items)
                negative=any(e['negative'] for e in items)
                old=stored.get((a,b))
                if not n:
                    status='disputed-existing' if old==rel else 'negative-only'
                elif negative:
                    status='contradiction'
                elif a not in nodes or b not in nodes:
                    status='inactive-endpoint'
                elif len(positives[a,b])>1:
                    status='multiple-labels'
                elif old:
                    status='existing' if old==rel else 'replacement-review'
                elif rejected:
                    status='unmatched-review'
                elif n<2:
                    status='insufficient-evidence'
                else:
                    status='eligible'
                candidates.append(dict(source=a,target=b,relation=rel,status=status,
                    support=n,weight=min(90,40+15*n) if status=='eligible' else None,
                    evidence=items,storedRelation=old))
            return dict(schema='xsus-discovery-v1',revision=revision,candidates=candidates,
                        unmatched=rejected,productionReady=False,
                        binding=digest([self._scope,today,revision,documents]))

    def verify_discovery(self,documents,report,*,day=None):
        try:
            return exact(report,self.discover(documents,day=day))
        except (ValueError,TypeError,KeyError,AttributeError,RecursionError):
            return False

    def approve(self,documents,report,selected,*,confirmed=False,day=None):
        """Persist only explicitly selected, newly corroborated pairs."""
        require(confirmed is True,'approval required')
        require(type(selected) is list and 1<=len(selected)<=MAX_EDGES,'selection')
        require(all(type(i) is int and i>=0 for i in selected) and
                len(set(selected))==len(selected),'invalid selection')
        from datetime import date
        stamp=date.fromordinal(day_number(day)).isoformat()
        with self._transaction(True):
            current=self.discover(documents,day=stamp)
            require(exact(report,current),'changed input, date, revision or report')
            changes=[]
            for i in selected:
                require(i<len(current['candidates']),'candidate index')
                c=current['candidates'][i]
                require(c['status']=='eligible','blocked candidate')
                changes.append({k:c[k] for k in ('source','target','relation','weight')})
            return self.links(changes,current['revision'],confirmed=True,day=stamp)
