// Fixed cross-sector briefs. Same underlying brief translated into three languages.
// Ten additional creative briefs are materially distinct, not retries.
import {cases as tier} from './v13-generative-code-fixtures.mjs';
import {cases as business} from './v13-business-logic-fixtures.mjs';
import {cases as creative,fixture} from './v13-creative-canvas-fixtures.mjs';
const sectors=[
 ['heritage',['a local heritage centre','një qendër të trashëgimisë','un centre du patrimoine'],[['Exhibitions','Gallery'],['Ekspozitat','Galeria'],['Expositions','Galerie']]],
 ['restaurant',['a seasonal family restaurant','një restorant familjar sezonal','un restaurant familial saisonnier'],[['Menu','Events'],['Menuja','Eventet'],['Menu','Événements']]],
 ['retail',['an independent stationery shop','një dyqan kancelarie','une papeterie indépendante'],[['Products','Materials'],['Produktet','Materialet'],['Produits','Matériaux']]],
 ['repair',['a musical instrument repair workshop','një servis instrumentesh muzikore','un atelier de réparation d’instruments'],[['Services','Process'],['Shërbimet','Procesi'],['Services','Processus']]],
 ['rental',['an outdoor equipment rental business','një biznes me pajisje me qira','une entreprise de location de matériel'],[['Equipment','Conditions'],['Pajisjet','Kushtet'],['Matériel','Conditions']]],
 ['education',['a language training studio','një qendër kursesh gjuhësh','un centre de formation linguistique'],[['Courses','Methods'],['Kurset','Metodat'],['Cours','Méthodes']]],
 ['lodging',['a small guesthouse','një bujtinë e vogël','une petite maison d’hôtes'],[['Rooms','Activities'],['Dhomat','Aktivitetet'],['Chambres','Activités']]],
 ['events',['a community event venue','një hapësirë eventesh komunitare','un espace événementiel communautaire'],[['Events','Spaces'],['Eventet','Hapësirat'],['Événements','Espaces']]],
 ['services',['a garden design practice','një studio dizajni kopshtesh','un bureau de conception de jardins'],[['Services','Projects'],['Shërbimet','Projektet'],['Services','Projets']]],
 ['portfolio',['an independent furniture designer','një dizajner mobiliesh','un créateur de mobilier indépendant'],[['Portfolio','Materials'],['Portofoli','Materialet'],['Portfolio','Matériaux']]]
];
const languages=['en','sq','fr'];
const t={
 en:{start:'Create a professional website for ',four:'Four pages: ',two:'Two pages: ',end:'No online payments.',home:'Home',contact:'Contact',journey:'Visitor journey: ',request:'Requests',prices:'Prices',tool:'Estimate'},
 sq:{start:'Krijo website profesional për ',four:'Katër faqe: ',two:'Dy faqe: ',end:'Pa pagesa online.',home:'Kreu',contact:'Kontakti',journey:'Rrugëtimi i vizitorit: ',request:'Kërkesat',prices:'Çmimet',tool:'Oferta'},
 fr:{start:'Créez un site professionnel pour ',four:'Quatre pages: ',two:'Deux pages: ',end:'Sans paiements en ligne.',home:'Accueil',contact:'Contact',journey:'Parcours du visiteur : ',request:'Demandes',prices:'Tarifs',tool:'Estimation'}
};
export const productionCases=sectors.flatMap(([sector,subjects,nav],i)=>languages.flatMap((language,j)=>{
 const s=t[language],start=s.start+subjects[j]+'. ',base=(pages)=>start+(pages.length===4?s.four:s.two)+pages.join(', ')+'. '+s.end;
 const [a,b]=nav[j],thresholds=[3+i,15+i],rates=[5+i,3+i,2+i],progressive=i%2===0;
 const tierPrompt=tier[language].tier.replace(tier[language].title,s.tool+' '+(i+1)).replace('10=3; 30=2;',thresholds[0]+'='+rates[0]+'; '+thresholds[1]+'='+rates[1]+';').replace(/(rest|mbetja|reste)=1/,'$1='+rates[2]).replace(tier[language].progressive,progressive?tier[language].progressive:tier[language].flat);
 const collection=business[language].heading.replace('Aksesi: privat','Aksesi: kërkesa publike').replace('Accès: privé','Accès: demandes publiques');
 return [
 {id:sector+'-journey-'+language,sector,language,kind:'journey',name:'QA V13.10 '+sector+' routes '+language,prompt:base([s.home,a,b,s.contact])+'\n'+s.journey+[s.home,a,s.contact].join(' → ')+'\n'+s.journey+[s.home,b,s.contact].join(' → '),pageCount:4,routeLabels:[a,b,s.contact]},
 {id:sector+'-estimate-'+language,sector,language,kind:'tier',name:'QA V13.10 '+sector+' estimate '+language,prompt:base([s.home,s.prices])+'\n'+tierPrompt+'\n'+tier[language].constants,pageCount:2,path:tier[language].path,thresholds,rates,progressive},
 {id:sector+'-rules-'+language,sector,language,kind:'rules',name:'QA V13.10 '+sector+' rules '+language,prompt:base([s.home,s.request])+'\n'+collection,pageCount:2,path:business[language].path,keys:business[language].keys,options:business[language].options}
 ];
}));
for(const [i,[sector,subjects]] of sectors.entries()){
 const language=languages[i%3],s=t[language],c=creative[language],lead=i%4;
 const prompt=fixture(language,{lead}).replace(c.base,s.start+subjects[i%3]+'. '+s.end);
 productionCases.push({id:sector+'-creative-'+language,sector,language,kind:'creative',name:'QA V13.10 '+sector+' creative '+language,prompt,pageCount:2,lead});
}
export const adverseCases=[
 ['en','Create a website for a gallery. Let visitors pay by card.'],
 ['sq','Krijo website për një muze. Dua që klientët të mund të paguajnë online.'],
 ['fr','Créez un site pour un hôtel. Je veux que les clients puissent payer en ligne.'],
 ['en','Create a website for a shop. I want customers to be able to browse products, but not view products.'],
 ['sq','Krijo website për një dyqan. Lejo që klientët të shohin produktet, por jo të shohin produktet.'],
 ['fr','Créez un site pour un atelier. Permettez aux clients de consulter le catalogue, mais pas consulter le catalogue.'],
 ['en','Create a website for a studio. Two pages: Home, Contact. No online payments.\nVisitor journey: Home → Missing'],
 ['sq','Krijo website për një muze. Dy faqe: Kreu, Kontakti. Pa pagesa online.\nRrugëtimi i vizitorit: Kreu → Kreu'],
 ['fr','Créez un site pour une galerie. Deux pages: Accueil, Contact. Sans paiements en ligne.\nParcours du visiteur : Accueil → Contact\nParcours du visiteur : Contact → Accueil'],
 ['en','Create a website for an equipment shop. Allow the owner to send SMS messages.']
];
