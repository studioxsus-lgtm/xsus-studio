"""Cross-language intent fixtures and exact evidence replay."""
import argparse
import json
from itertools import permutations
from pathlib import Path
from formalization_model import digest
from intent_model import reason,verify
from dialogue_study import example

NAMES=('tasks','orders','clients','menu','bookings','payments','notifications','reports','login','search','inventory','export')
PHRASES={
    'sq':('detyrat','porositë','klientët','menunë','rezervimet','pagesat','njoftimet','raportet','hyrje','kërkim','inventarin','eksportin'),
    'en':('task list','orders','customers','menu','appointments','payments','alerts','reports','login','search','stock','export'),
    'fr':('tâches','commandes','clients','menu','réservations','paiements','alertes','rapports','connexion','recherche','inventaire','exportation')}
FRAMES={
    'sq':('Shto {} dhe {}','Përfshi {} pa {}','Hiq {} dhe testo {}','Mos fshi {}, por shto {}','Shto {} apo {}?'),
    'en':('Add {} and {}','Include {} without {}','Delete {} and verify {}','Do not remove {}, but add {}','Add {} or {}?'),
    'fr':('Ajoute {} et {}','Intègre {} sans {}','Retire {} et teste {}','Ne pas supprimer {}, mais ajoute {}','Ajoute {} ou {} ?')}
PAIRS=(('add','add'),('add','!add'),('remove','test'),('!remove','add'),('or','or'))


def evaluate():
    inventory=[]
    samples=[]
    mutations=resolved=0
    for lang,phrases in PHRASES.items():
        for i,j in permutations(range(len(NAMES)),2):
            for frame,ops in zip(FRAMES[lang],PAIRS):
                text=frame.format(phrases[i],phrases[j])
                inventory.append([lang,text])
                r=reason([text],lang)
                assert verify([text],lang,r),text
                if ops[0]=='or':
                    assert r['decision']=='clarify' and not r['requested'] and not r['prohibited'],text
                    reply=reason([text,phrases[j]],lang)
                    assert reply['decision']=='parsed' and reply['requested']==[dict(operation='add',target=NAMES[j])],text
                    resolved+=1
                else:
                    assert r['decision']=='parsed',text
                    for key,neg in [('requested',False),('prohibited',True)]:
                        expected=[dict(operation=op.lstrip('!'),target=NAMES[k])
                                  for op,k in zip(ops,(i,j)) if op.startswith('!')==neg]
                        assert r[key]==expected,(text,r[key],expected)
                for k,v in [('requested',[{}]),('question','forged')]:
                    assert not verify([text],lang,dict(r,**{k:v}))
                    mutations+=1
        text={'sq':'Krijo aplikacion Android me porosi dhe klientë, pa pagesa',
              'en':'Build an Android app with orders and clients, without payments',
              'fr':'Crée une application Android avec commandes et clients, sans paiements'}[lang]
        r=reason([text],lang,example())
        assert r['context']['selected']=='Storage' and verify([text],lang,r,example())
        samples.append(dict(text=text,result=r))
    return dict(cases=len(inventory),inventory=digest(inventory),perLanguage=len(inventory)//3,
                languages=list(PHRASES),resolvedAlternatives=resolved,mutationsRejected=mutations,
                integratedExamples=len(samples),productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-certificates',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2,ensure_ascii=False)+'\n')
    print(report)
