import {fixtures,exhibition} from './v19-scoped-media-fixtures.mjs';
const finalImage={en:'plated dish',sq:'pjatë me perime',fr:'plat de légumes'};
export const optimizedCases=[
 ...fixtures.filter(c=>c.basePrompt).map(c=>({...c,
  name:'V194 Restaurant '+c.language,
  prompt:c.prompt.replace(/(Reservations|Rezervimet|Réservations)"\s*:\s*(none|asnjë|aucune)/u,'$1": '+finalImage[c.language]),
  expected:{...c.expected,'reservations.html':'fine-dining'}
 })),
 {...exhibition,name:'V194 Museum fr',prompt:exhibition.prompt.replace('STYLE: minimaliste','STYLE: cinématique, minimaliste et élégante').replace('"Accueil": aucune','"Accueil": sculpture'),expected:{...exhibition.expected,'index.html':'museum'}}
];
