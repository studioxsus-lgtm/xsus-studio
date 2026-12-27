// V8 phase 1: a conservative business-goal compiler. Review/permissions,
// operational state and publication remain with their existing owners.
import {pageWebsiteFeature} from './website-operations.mjs';
import {ordersAllowed} from './requirement-policy.mjs';
import {parseDeepBusinessRequirements} from './deep-requirements.mjs';
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/[’']/gu,"'").toLowerCase().trim().replace(/\s+/gu,' ');
const goalHeader=/^(?:business goals?|business objectives?|the business needs to|our business needs to|i want my business to|we want our business to|q[eë]llim(?:et e|i i) biznesit|objektivat e biznesit|biznesi duhet t[eë]|dua q[eë] biznesi im t[eë]|objectifs? (?:de l['’]entreprise|commerciaux?|du site)|l['’]entreprise doit|je veux que mon entreprise puisse)(?=\s|:|$)\s*:?\s*/iu;
const quote=/["“«][^"”»\n]*["”»]/u;
const goalDefinitions=Object.freeze({
 enquiries:{features:['contact'],actor:'visitor',operation:'contact.create',owner:['contact.read'],setup:[]},
 reservations:{features:['booking'],actor:'visitor',operation:'booking.request',owner:['booking.configure','booking.status'],setup:['opening-hours','time-zone','capacity']},
 catalogue:{features:['catalog'],actor:'visitor',operation:'catalogue-view',owner:['catalog.create','catalog.update'],setup:['items','prices','currency','stock']},
 orders:{features:['catalog','orders'],actor:'visitor',operation:'order-request',owner:['catalog.create','order.status'],setup:['items','prices','currency','stock']},
 inventory:{features:['catalog'],actor:'owner',operation:'catalog.update',owner:['catalog.create','catalog.update'],setup:['items','prices','currency','stock']}
});
const patterns={
 en:{
 enquiries:/^(?:collect|receive|accept|capture) (?:customer |client |visitor )?(?:enquiries|inquiries|contact messages|contact requests|leads|quote requests)$/,
 reservations:/^(?:accept|receive|collect|manage|handle) (?:customer |client |visitor )?(?:booking|reservation|appointment) requests$/,
 catalogue:/^(?:show|display|present|list) (?:our |the )?(?:products|catalogue|catalog|menu)(?: and prices)?$/,
 orders:/^(?:accept|receive|collect|manage|handle) (?:customer |client |visitor )?(?:order requests|orders)(?: without online payments?)?$/,
 inventory:/^(?:manage|track|update|control) (?:our |the |product )?(?:inventory|stock)$/
 },
 sq:{
 enquiries:/^(?:marre|marrim|mbledhe|mbledhim|pranoje|pranojme|pranoj) (?:mesazhe kontakti|kerkesa kontakti|kerkesa per kontakt|kerkesa per oferta|kerkesa per oferte)$/,
 reservations:/^(?:pranoje|pranojme|pranoj|marre|marrim|menaxhoje|menaxhojme|mbledhe|mbledhim) kerkesa per (?:rezervime?|takime?)$/,
 catalogue:/^(?:shfaqe|shfaqim|shfaq|tregoje|tregojme|prezantoje|prezantojme) (?:produktet|katalogun|menune)(?: dhe cmimet)?$/,
 orders:/^(?:pranoje|pranojme|pranoj|marre|marrim|menaxhoje|menaxhojme|mbledhe|mbledhim) (?:kerkesa per porosi|porosi)(?: pa pagesa online)?$/,
 inventory:/^(?:menaxhoje|menaxhojme|menaxhoj|kontrolloje|kontrollojme|gjurmoje|gjurmojme|perditesoje|perditesojme) (?:inventarin|stokun)$/
 },
 fr:{
 enquiries:/^(?:recevoir|accepter|collecter|recueillir) (?:les |des )?(?:demandes de contact|messages de contact|demandes de devis|demandes des clients)$/,
 reservations:/^(?:recevoir|accepter|collecter|gerer) (?:les |des )?demandes? de (?:reservations?|rendez-vous)$/,
 catalogue:/^(?:afficher|presenter|montrer|lister) (?:les |le |nos |notre )?(?:produits|catalogue|menu)(?: et les prix)?$/,
 orders:/^(?:recevoir|accepter|collecter|gerer) (?:les |des )?(?:demandes? de commandes?|commandes?)(?: sans paiement en ligne)?$/,
 inventory:/^(?:gerer|suivre|controler|mettre a jour) (?:les |le |notre )?(?:stocks?|inventaire)$/
 }
};
const wording={
 en:{unknown:'Describe the business goal using supported actions: receive contact or quote requests, accept reservation requests, show products, accept order requests, or manage stock. Automatic payments, invoicing, CRM and staff automation are not enabled by this step.',conflict:'A business goal conflicts with a disabled or information-only feature. Clarify which action is allowed.',missing:'The selected pages cannot support all requested business goals. Include a contact, reservation or product page as required, or revise the goal.'},
 sq:{unknown:'Përshkruaj qëllimin e biznesit: marrja e kërkesave të kontaktit/ofertës, kërkesa për rezervime, shfaqja e produkteve, kërkesa për porosi ose menaxhimi i stokut. Pagesat, faturimi, CRM dhe automatizimi i stafit nuk aktivizohen nga ky hap.',conflict:'Një qëllim biznesi bie në konflikt me një funksion të ndaluar ose vetëm informues. Sqaro cilin veprim lejon.',missing:'Faqet e zgjedhura nuk mbështesin të gjitha qëllimet e biznesit. Përfshi faqen e kontaktit, rezervimeve ose produkteve sipas nevojës, ose ndrysho qëllimin.'},
 fr:{unknown:'Décrivez le but : recevoir des demandes de contact/de devis, accepter des demandes de réservation, afficher les produits, accepter des commandes ou gérer le stock. Paiements, facturation, CRM et automatisation du personnel ne sont pas activés ici.',conflict:'Un objectif contredit une fonctionnalité exclue ou informative. Précisez l’action autorisée.',missing:'Les pages choisies ne couvrent pas les objectifs. Ajoutez une page de contact, de réservation ou de produits selon le besoin, ou révisez l’objectif.'}
};
const reject=(lang,key)=>({questions:[wording[lang][key]]});
export function parseBusinessGoals(prompt,language='en'){
 if(typeof prompt!=='string'||!Object.hasOwn(patterns,language))throw TypeError('Invalid business goals');
 const deep=parseDeepBusinessRequirements(prompt,language);if(deep.questions)return deep;
 const lines=deep.basePrompt.split(/\r?\n/),base=[],goals=[...deep.goals];
 for(const line of lines){
  // Only an explicit goal sentence/field; never infer authority from marketing copy, a quoted title, or ordinary sector names.
  const text=line.trim(),match=goalHeader.exec(text);
  if(!match){base.push(line);continue}
  const rest=text.slice(match[0].length).trim().replace(/[.!?]$/u,'');
  if(!rest||quote.test(rest))return reject(language,'unknown');
  // Split semicolon/comma or conjunction only when followed by another action.
  const parts=fold(rest).split(/\s*[,;]\s*|\s+(?:and|dhe|et)\s+(?=(?:to |te )?(?:collect|receive|accept|capture|manage|handle|show|display|present|list|track|update|control|pranoj\w*|marr\w*|mbledh\w*|menaxhoj\w*|kontrolloj\w*|gjurmoj\w*|perditesoj\w*|shfaq\w*|tregoj\w*|prezantoj\w*|recevoir|accepter|collecter|recueillir|gerer|afficher|presenter|montrer|lister|suivre|controler|mettre)\b)/u);
  for(const part of parts){
   const action=part.replace(/^(?:to |te )/u,'').trim(),id=Object.keys(patterns[language]).find(k=>patterns[language][k].test(action));
   if(!id)return reject(language,'unknown');
   if(!goals.includes(id))goals.push(id);
  }
 }
 if(!goals.length)return {goals:[],basePrompt:deep.basePrompt};
 const basePrompt=base.join('\n').trim();if(!basePrompt)return reject(language,'missing');
 return {goals,basePrompt};
}
export function normalizeBusinessGoals(goals){
 if(!Array.isArray(goals)||!goals.length||goals.length>5||new Set(goals).size!==goals.length||goals.some(k=>!Object.hasOwn(goalDefinitions,k)))throw Error('Invalid business goals');
 return [...goals];
}
export function applyBusinessGoals(requirements,goals,language,{orderedActions=[]}={}){
 if(!goals.length)return requirements;
 const required=new Set(requirements.required),disabled=new Set(requirements.disabled);
 for(const id of normalizeBusinessGoals(goals))for(const feature of goalDefinitions[id].features){
  if([...requirements.excluded,...requirements.informationalOnly,...requirements.disabled].includes(feature))return {...requirements,...reject(language,'conflict')};
  required.add(feature);
 }
 // A stock/catalogue goal is not permission to accept orders. If another
 // explicit instruction requests orders, preserve that existing intent.
 if((goals.includes('catalogue')||goals.includes('inventory'))&&!required.has('orders')&&!orderedActions.includes('order'))disabled.add('orders');
 return {...requirements,required:[...required],disabled:[...disabled],businessGoals:[...goals]};
}
export function businessGoalAnalysis(files,goals){
 if(!goals?.length)return null;
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
 const entries=normalizeBusinessGoals(goals).map(goal=>{
  const d=goalDefinitions[goal],feature=d.features.includes('catalog')?'catalog':d.features[0];
  const routes=paths.filter(p=>pageWebsiteFeature(p,files[p],feature));
  const sourceReady=routes.length>0&&(!d.features.includes('orders')||ordersAllowed(files));
  return {goal,actor:d.actor,operation:d.operation,ownerActions:[...d.owner],requiredConfiguration:[...d.setup],routes,sourceReady};
 });
 return {version:1,goals:entries,sourceReady:entries.every(e=>e.sourceReady),configurationVerified:false,publicationAuthorized:false,paymentsEnabled:false};
}
export function validateBusinessGoals(files,goals,language,requirements=null){
 const report=businessGoalAnalysis(files,goals);
 return report&&(!report.sourceReady||requirements?.disabled.includes('orders')&&ordersAllowed(files))?reject(language,'missing'):null;
}

// Cores see a localized canonical request for the capabilities the owner
// explicitly requested. Visual composition continues to use the original brief.
export function businessReviewPrompt(prompt,goals,language){
 if(!goals.length)return prompt;
 const labels={en:{contact:'contact forms',booking:'reservation requests',catalog:'product catalogue',orders:'order requests'},sq:{contact:'formularë kontakti',booking:'kërkesa për rezervime',catalog:'katalog produktesh',orders:'kërkesa për porosi'},fr:{contact:'formulaires de contact',booking:'demandes de réservation',catalog:'catalogue de produits',orders:'demandes de commande'}};
 const needed=[...new Set(normalizeBusinessGoals(goals).flatMap(id=>goalDefinitions[id].features))];
 const prefix={en:'Include ',sq:'Përfshi ',fr:'Inclure '}[language],suffix={en:'. No online payments.',sq:'. Pa pagesa online.',fr:'. Sans paiement en ligne.'}[language];
 return prompt+'\n'+prefix+needed.map(k=>labels[language][k]).join(', ')+suffix;
}
