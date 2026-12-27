// Thirty localized complex briefs: ten sector/feature scenarios, each SQ/EN/FR.
// Expected structural counts and scoped edits are independent of generated output.
import {combinedPrompt} from './v9-typed-transfer-fixtures.mjs';
import {cases as workflow} from './v6-workflow-fixtures.mjs';
import {cases as capacity} from './v6-capacity-fixtures.mjs';
import {cases as typed} from './v9-typed-program-fixtures.mjs';
import {componentVisualCases} from './v7-component-intelligence-fixtures.mjs';
const locales=['en','sq','fr'];
const words={
 en:{home:'Home',quote:'Estimate',contact:'Contact',orders:'Orders',dispatch:'Dispatches',booking:'Bookings',visits:'Visits',services:'Services',transferEdit:'In tool "Quote", set range of "Hours" to 1..25.',typedEdit:'In tool "Rental estimate", set range of "Days" to 1..25.',tableEdit:'Enable sorting in table "Tickets comparison".',base:(sector,pages)=>'Create a professional website for '+sector+' with '+pages.length+' pages: '+pages.join(', ')+'. No online payments.',
  filter:(page,entries)=>'Filter list: Service finder\n'+entries.map(e=>'Entry: '+e.join(' | ')).join('\n')+'\nFilter list page: '+page,
  faq:page=>'FAQ component: Customer questions\nQuestion: Can I request details? | Contact the owner.\nQuestion: Is payment online? | No online payment.\nComponent page: '+page,
  request:page=>'Data collection: Inquiry requests\nFields: Name = text; Quantity = integer 1-10\nAccess: public requests\nRules: maximum 30\nBusiness rules: Accept only if Quantity <= 5\nCollection page: '+page},
 sq:{home:'Kreu',quote:'Oferta',contact:'Kontakt',orders:'Porositë',dispatch:'Dërgesat',booking:'Rezervimet',visits:'Vizitat',services:'Shërbimet',transferEdit:'Në mjetin "Llogaritja", ndrysho kufijtë e fushës "Orët" në 1 deri 25.',typedEdit:'Në mjetin "Oferta", ndrysho kufijtë e fushës "Ditët" në 1 deri 25.',tableEdit:'Aktivizo renditjen në tabelën "Krahasimi i biletave".',base:(sector,pages)=>'Krijo website profesional për '+sector+' me '+pages.length+' faqe: '+pages.join(', ')+'. Pa pagesa online.',
  filter:(page,entries)=>'Lista me filtra: Kërko shërbime\n'+entries.map(e=>'Artikull: '+e.join(' | ')).join('\n')+'\nFaqja e listës: '+page,
  faq:page=>'Komponent FAQ: Pyetjet e klientëve\nPyetje: A mund të kërkoj hollësi? | Kontakto pronarin.\nPyetje: A ka pagesa online? | Nuk ka pagesa online.\nFaqja e komponentit: '+page,
  request:page=>'Koleksion të dhënash: Kërkesat e kontaktit\nFushat: Emri = tekst; Sasia = numër i plotë 1-10\nAksesi: kërkesa publike\nRregullat: maksimum 30\nRregulla biznesi: Prano vetëm nëse Sasia <= 5\nFaqja e koleksionit: '+page},
 fr:{home:'Accueil',quote:'Devis',contact:'Contact',orders:'Commandes',dispatch:'Expéditions',booking:'Réservations',visits:'Visites',services:'Services',transferEdit:'Dans le programme « Calcul », modifiez les limites de « Heures » à 1..25.',typedEdit:'Dans le programme « Estimation », modifiez les limites de « Jours » à 1..25.',tableEdit:'Activez le tri dans le tableau « Comparaison des billets ».',base:(sector,pages)=>'Créez un site professionnel pour '+sector+' avec '+pages.length+' pages : '+pages.join(', ')+'. Sans paiement en ligne.',
  filter:(page,entries)=>'Liste filtrable: Recherche de services\n'+entries.map(e=>'Entrée: '+e.join(' | ')).join('\n')+'\nPage de la liste: '+page,
  faq:page=>'Composant FAQ : Questions des clients\nQuestion : Puis-je demander des détails ? | Contactez le propriétaire.\nQuestion : Paiement en ligne ? | Aucun paiement en ligne.\nPage du composant : '+page,
  request:page=>'Collection de données: Demandes de contact\nChamps: Nom = texte; Quantité = entier 1-10\nAccès: demandes publiques\nRègles: maximum 30\nRègles métier: Accepter seulement si Quantité <= 5\nPage de la collection: '+page}
};
const scenarios=[
 ['equipment-rental','transfer',false,['an equipment rental service','një shërbim qiraje pajisjesh','un service de location de matériel']],
 ['consulting','transfer',true,['a consulting studio','një studio konsulence','un cabinet de conseil']],
 ['bakery','workflow',false,['a bakery','një furrë buke','une boulangerie']],
 ['logistics','workflow',true,['a logistics business','një biznes logjistike','une entreprise de logistique']],
 ['hotel','capacity',false,['a boutique hotel','një hotel','un hôtel']],
 ['sports-centre','capacity',true,['a sports centre','një qendër sportive','un centre sportif']],
 ['museum','components',false,['a museum','një muze','un musée']],
 ['school','components',true,['a language school','një shkollë gjuhësh','une école de langues']],
 ['bike-repair','directory',false,['a bicycle repair workshop','një servis biçikletash','un atelier de réparation de vélos']],
 ['photography','directory',true,['a photography studio','një studio fotografike','un studio de photographie']]
];
const entries={
 en:{bike:[['Brake service','Repair','Inspect brake pads'],['Chain fitting','Repair','Replace worn chain'],['Safety review','Maintenance','Inspect bicycle']],photo:[['Portrait session','Studio','Individual portrait'],['Event coverage','Events','Event photography'],['Product images','Studio','Product photographs']],culture:[['Collections','Culture','Visit exhibitions'],['Workshop','Activity','Creative session'],['Guided tour','Culture','Visit with a guide']],school:[['Conversation','Language','Speaking practice'],['Grammar','Language','Grammar class'],['Workshop','Activity','Group session']]},
 sq:{bike:[['Frenat','Riparim','Kontrollo frenat'],['Zinxhiri','Riparim','Zëvendëso zinxhirin'],['Kontroll sigurie','Mirëmbajtje','Kontroll biçiklete']],photo:[['Portret','Studio','Portret individual'],['Event','Evente','Fotografi eventi'],['Produkte','Studio','Fotografi produktesh']],culture:[['Koleksionet','Kulturë','Vizitë ekspozitash'],['Punëtori','Aktivitet','Seancë krijuese'],['Guidë','Kulturë','Vizitë me guidë']],school:[['Bisedë','Gjuhë','Praktikë bisede'],['Gramatikë','Gjuhë','Mësim gramatike'],['Punëtori','Aktivitet','Seancë grupi']]},
 fr:{bike:[['Freins','Réparation','Contrôler les freins'],['Chaîne','Réparation','Remplacer la chaîne'],['Sécurité','Entretien','Contrôler le vélo']],photo:[['Portrait','Studio','Portrait individuel'],['Événement','Événements','Photographie événementielle'],['Produits','Studio','Photos des produits']],culture:[['Collections','Culture','Visite des expositions'],['Atelier','Activité','Séance créative'],['Visite guidée','Culture','Visite avec guide']],school:[['Conversation','Langue','Pratique orale'],['Grammaire','Langue','Cours de grammaire'],['Atelier','Activité','Séance collective']]}
};
const tail=s=>s.split('\n').slice(1).join('\n');
export const productionCases=scenarios.flatMap(([sector,family,variant,sectorNames])=>locales.map((language,index)=>{
 const w=words[language],sectorName=sectorNames[index];let pages,body,programs,collections,components,filters,linked,edit,operation,minBackend;
 if(family==='transfer'){
  pages=[w.home,w.quote,...(variant?[w.contact]:[])];body=tail(combinedPrompt(language));
  if(variant)body=body.replace(/1\.2\b/g,'1.4').replace(/Premium=20/g,'Premium=24');
  programs=2;collections=3;components=0;filters=0;linked=1;edit=w.transferEdit;operation='program-range';minBackend=20;
 }else if(family==='workflow'){
  pages=[w.home,w.orders,w.dispatch,...(variant?[w.contact]:[])];body=tail(workflow[language].prompt)+'\n'+tail(typed[language].prompt);
  if(variant)body=body.replace(/1-50/g,'1-60').replace(/Premium=20/g,'Premium=30');
  programs=1;collections=4;components=0;filters=0;linked=0;edit=w.typedEdit;operation='program-range';minBackend=25;
 }else if(family==='capacity'){
  pages=[w.home,w.booking,...(variant?[w.contact]:[])];body=tail(capacity[language].prompt)+'\n'+tail(typed[language].prompt);
  if(variant)body=body.replace(/0-100/g,'0-120').replace(/Premium=20/g,'Premium=25');
  programs=1;collections=4;components=0;filters=0;linked=0;edit=w.typedEdit;operation='program-range';minBackend=25;
 }else if(family==='components'){
  pages=[w.home,w.visits,...(variant?[w.contact]:[])];const model=componentVisualCases.find(c=>c.language===language);
  body=model.styleLine+'\n'+model.data+'\n'+w.filter(w.visits,entries[language][variant?'school':'culture']);
  if(variant)body=body.replace(/20 EUR/g,'25 EUR').replace(/35 EUR/g,'45 EUR').replace(/50 EUR/g,'60 EUR').replace(/<= 5/g,'<= 4');
  programs=0;collections=1;components=5;filters=1;linked=0;edit=w.tableEdit;operation='component-table-sort';minBackend=10;
 }else{
  pages=[w.home,w.services,w.contact];body=tail(typed[language].prompt).replace(/index\.html/g,w.services)+'\n'+w.filter(w.services,entries[language][variant?'photo':'bike'])+'\n'+w.faq(w.contact)+'\n'+w.request(w.contact);
  if(variant)body=body.replace(/Premium=20/g,'Premium=35').replace(/0\.\.50/g,'0..75').replace(/<= 5/g,'<= 6');
  programs=1;collections=1;components=1;filters=1;linked=0;edit=w.typedEdit;operation='program-range';minBackend=10;
 }
 return {id:sector+'-'+language,sector,family,language,name:'XSUS QA V9.12 '+sector+' '+language,prompt:w.base(sectorName,pages)+'\n'+body,edit,expected:{pageCount:pages.length,programs,collections,components,filters,linked,operation,minBackend}};
}));
