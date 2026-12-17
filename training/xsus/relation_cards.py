"""Authored multilingual realizations of exact CLDR source records.
Every positive has a source-backed entity, relation and literal value;
negatives are constructed evidence mismatches, never human QA labels.
"""
import collections,re
from contextual_data import stable
from grounding_data import require
from relation_data import LANGS,MODES
RELATIONS=('identifier','fraction','region','symbol','reference','factor')
LEX={
'en':{
'identifier':('identifier','record code','registered code','identification code','official identifier'),
'fraction':('fraction digits','decimal digits','fractional precision','decimal place count','number of fraction digits'),
'region':('region code','territory code','open-ended territory','territorial identifier','open-ended region code'),
'symbol':('narrow symbol','compact symbol','short currency sign','narrow currency sign','compact currency symbol'),
'reference':('base unit','reference unit','conversion base','reference measurement unit','base measurement unit'),
'factor':('conversion factor','factor expression','conversion multiplier','conversion factor expression','recorded multiplier')},
'fr':{
'identifier':('identifiant','code du registre','code enregistré','code d’identification','identifiant officiel'),
'fraction':('chiffres fractionnaires','décimales','précision fractionnaire','nombre de décimales','nombre de chiffres fractionnaires'),
'region':('code régional','code territorial','territoire sans fin indiquée','identifiant territorial','code régional sans date de fin'),
'symbol':('symbole étroit','symbole compact','signe monétaire court','signe monétaire étroit','symbole monétaire compact'),
'reference':('unité de base','unité de référence','base de conversion','unité de mesure de référence','unité de mesure de base'),
'factor':('facteur de conversion','expression du facteur','multiplicateur de conversion','expression du facteur de conversion','multiplicateur enregistré')},
'sq':{
'identifier':('identifikuesi','kodi i regjistrit','kodi i regjistruar','kodi identifikues','identifikuesi zyrtar'),
'fraction':('shifrat dhjetore','shifrat pas presjes','saktësia dhjetore','numri i vendeve dhjetore','numri i shifrave dhjetore'),
'region':('kodi i rajonit','kodi i territorit','territori pa datë përfundimi','identifikuesi territorial','kodi i rajonit pa datë fundi'),
'symbol':('simboli i ngushtë','simboli kompakt','shenja e shkurtër monetare','shenja e ngushtë monetare','simboli monetar kompakt'),
'reference':('njësia bazë','njësia referente','baza e konvertimit','njësia matëse referente','njësia matëse bazë'),
'factor':('faktori i konvertimit','shprehja e faktorit','shumëzuesi i konvertimit','shprehja e faktorit të konvertimit','shumëzuesi i regjistruar')}
}
QUEST={
'en':('{n}: what is the {r} in CLDR?','Which value is recorded as the {r} for {n}?','In the CLDR record for {n}, give the {r}.','For {n}, which value denotes the {r}?','What does CLDR list for the {r} of {n}?'),
'fr':('{n} : quel est le champ {r} dans CLDR ?','Quelle valeur est inscrite dans le champ {r} pour {n} ?','Dans la fiche CLDR de {n}, indiquez le champ {r}.','Pour {n}, quelle valeur désigne le champ {r} ?','Quelle valeur CLDR indique-t-il pour le champ {r} de {n} ?'),
'sq':('{n}: cila është vlera e fushës «{r}» në CLDR?','Çfarë vlere është shënuar në fushën «{r}» për {n}?','Në regjistrin CLDR për {n}, jep vlerën e fushës «{r}».','Për {n}, cila vlerë i përket fushës «{r}»?','Çfarë shënon CLDR për fushën «{r}» të {n}?')}
SENT={
'en':('{n}: the {r} is «{v}».','The {r} for {n} is recorded as «{v}».','CLDR lists «{v}» under {r} for {n}.','For {n}, «{v}» appears in the {r} field.','The CLDR entry for {n} states {r}: «{v}».'),
'fr':('{n} : champ {r} = «{v}».','Le champ {r} pour {n} indique «{v}».','CLDR inscrit «{v}» dans le champ {r} de {n}.','Pour {n}, «{v}» figure dans le champ {r}.','La fiche CLDR de {n} indique {r} : «{v}».'),
'sq':('{n}: fusha {r} ka vlerën «{v}».','Fusha {r} për {n} shënon «{v}».','CLDR regjistron «{v}» te fusha {r} për {n}.','Për {n}, «{v}» figuron në fushën {r}.','Regjistri CLDR për {n} shënon {r}: «{v}».')}
STYLE={'train':(0,1),'calibration':(2,),'challenge':(3,4)}
VALUE=re.compile(r'«([^«»\r\n]{1,95})»')
def query(r,rel,l,style):return QUEST[l][style].format(n=r['names'][l],r=LEX[l][rel][style])
def line(r,rel,l,style):
    # Different authored style for question and evidence inside train/test.
    other={0:1,1:0,2:2,3:4,4:3}[style]
    return SENT[l][other].format(n=r['names'][l],r=LEX[l][rel][other],v=r['facts'][rel][l])
def card_lines(passage):
    if not isinstance(passage,str) or not passage.strip() or len(passage)>3000:return []
    out=[]
    for t in passage.splitlines():
        if not t.strip():continue
        hits=list(VALUE.finditer(t))
        if len(hits)!=1:return []
        m=hits[0];out.append((t,m.group(1),t[:m.start()]+' '+t[m.end():]))
    return out if 1<=len(out)<=12 else []
def build(groups,mode):
    require(mode in MODES and all(g['split']==mode for g in groups),'Card split')
    relations=[];claims=[]
    for g in groups:
        a,b=g['entities']
        for l in LANGS:
            for style in STYLE[mode]:
                lines=[dict(entity=r['id'],relation=rel,value=fs[l],text=line(r,rel,l,style)) for r in (a,b) for rel,fs in r['facts'].items()]
                lines=sorted(lines,key=lambda x:stable(g['group']+l+str(style)+x['entity']+x['relation']))
                passage='\n'.join(x['text'] for x in lines);require(len(card_lines(passage))==len(lines),'Card format')
                for target in lines:
                    r=a if target['entity']==a['id'] else b;rel=target['relation'];q=query(r,rel,l,style)
                    key=g['group']+':'+l+':'+str(style)+':'+r['id']+':'+rel
                    relations.extend([dict(group=g['group'],split=mode,language=l,text=q,relation=rel,kind='query'),dict(group=g['group'],split=mode,language=l,text=target['text'],relation=rel,kind='evidence')])
                    def add(v,doc,y,kind):
                        claims.append(dict(id=key+':'+kind,queryId=key,group=g['group'],source='cldr-'+g['domain'],language=l,split=mode,question=q,passage=doc,answer=v,label=y,kind=kind,relation=rel))
                    v=target['value'];add(v,passage,1,'source-supported')
                    choices=[]
                    for kind,rule in [('wrong-entity',lambda x:x['entity']!=target['entity'] and x['relation']==rel),
                                      ('wrong-relation',lambda x:x['entity']==target['entity'] and x['relation']!=rel),
                                      ('wrong-both',lambda x:x['entity']!=target['entity'] and x['relation']!=rel)]:
                        xs=[x for x in lines if rule(x) and x['value']!=v]
                        if xs:
                            chosen=min(xs,key=lambda x:stable(key+kind+x['text']))
                            add(chosen['value'],passage,0,kind);choices.append(chosen)
                    # Hard unsupported exact value with target evidence line
                    # removed. Use another existing quote, not an invented value.
                    remaining=[x for x in lines if x is not target]
                    repeated=[x for x in remaining if x['value']==v]
                    alt=repeated[0] if repeated else choices[0] if choices else remaining[0]
                    add(alt['value'],'\n'.join(x['text'] for x in remaining),0,'missing-target-evidence')
    require(len({x['id'] for x in claims})==len(claims),'Claim identity')
    return relations,claims
def candidate_pairs(rows):
    by=collections.defaultdict(list)
    for i,r in enumerate(rows):by[(r['queryId'],r['passage'])].append(i)
    out=[]
    for rs in by.values():
        ps=[i for i in rs if rows[i]['label']==1];ns=[i for i in rs if not rows[i]['label']]
        out.extend((a,b,.5) for a in ps for b in ns)
    return out
