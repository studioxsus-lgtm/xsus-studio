"""Ordered-pair fixtures for bounded multilingual reference resolution."""
import argparse
import json
from itertools import permutations
from pathlib import Path
from formalization_model import digest
from intent_study import PHRASES,NAMES
from reference_model import reason,verify

CASES={
    'sq':('Shto {} dhe {}','Testo atë','Testo të dyja','Testo të parën','Testo të fundit',
          'E dyta','Ndrysho tjetrën','Edhe për {}','Mos fshi të dyja'),
    'en':('Add {} and {}','Test it','Test both','Test the first','Test the last',
          'The second','Edit the other','Same for {}','Do not delete both'),
    'fr':('Ajoute {} et {}','Teste-la','Teste les deux','Teste la première','Teste la dernière',
          'La deuxième','Modifie l’autre','Pareil pour {}','Ne pas supprimer les deux')}


def evaluate():
    inventory=[]
    samples=[]
    mutations=0
    for lang,phrases in PHRASES.items():
        frame,one,both,first,last,second,other,same,neg=CASES[lang]
        for i,j in permutations(range(len(NAMES)),2):
            a,b=NAMES[i],NAMES[j]
            start=frame.format(phrases[i],phrases[j])
            k=next(n for n in range(len(NAMES)) if n not in (i,j))
            cases=[([start,one],[],None),([start,both],[a,b],'test'),
                   ([start,first],[a],'test'),([start,last],[b],'test'),
                   ([start,one,second],[b],'test'),([start,first,other],[b],'edit'),
                   ([start,last,one],[b],'test'),([start,both,same.format(phrases[k])],[NAMES[k]],'test'),
                   ([start,neg],[a,b],'remove')]
            for turns,targets,operation in cases:
                r=reason(turns,lang)
                assert verify(turns,lang,r),(turns,r)
                assert r['decision']==('parsed' if targets else 'clarify')
                expected=[dict(operation=operation,target=x,polarity='prohibited' if operation=='remove'
                               else 'requested') for x in targets]
                assert r['intents']==expected,(turns,r)
                if not targets:
                    assert r['options']==[a,b] and r['question'].endswith('?')
                assert not verify(turns,lang,dict(r,intents=[{}]))
                assert not verify(turns,lang,dict(r,question='forged'))
                mutations+=2
                inventory.append([lang,turns])
                if i==0 and j==1:
                    samples.append(dict(turns=turns,result=r))
    return dict(cases=len(inventory),inventory=digest(inventory),perLanguage=len(inventory)//3,
                languages=list(PHRASES),mutationsRejected=mutations,productionReady=False),samples


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    path=parser.parse_args().output
    report,samples=evaluate()
    path.mkdir(parents=True,exist_ok=True)
    for name,value in [('comparison-report',report),('sample-certificates',samples)]:
        (path/(name+'.json')).write_text(json.dumps(value,sort_keys=True,indent=2,ensure_ascii=False)+'\n')
    print(report)
