import {analyzeWebsiteIntent} from './requirements-intent.mjs';
import {inferVisualProfile} from './adaptive-design.mjs';
import {pageRole,isPlaceholderSection} from './content-grounding.mjs';
// Ground explicit museum requirements without inventing exhibition dates, prices or live payments.
// The upstream plan remains a proposal; this bounded enrichment produces review-only static source.
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const has=(s,re)=>re.test(s);
const copy={
 sq:{brand:'Muzeu',home:'Kreu',discover:'Zbulo muzeun',intro:'Njihu me ekspozitat dhe planifiko vizitën tënde. Informacionet e muzeut përditësohen nga administratori.',ann:'Reklama dhe njoftime',annText:'Këtu publikohen ekspozitat, aktivitetet dhe ofertat e muzeut. Nuk ka njoftime të konfirmuara ende.',tickets:'Biletat',ticketText:'Informacioni për hyrjen dhe llojet e biletave. Çmimet dhe disponueshmëria nuk janë përcaktuar ende.',sales:'Shitja e biletave',salesText:'Shitjet online nuk janë aktive. Muzeu duhet të konfigurojë çmimet, kapacitetin dhe mënyrën e pagesës para se vizitorët të blejnë bileta.',visit:'Planifiko vizitën',visitText:'Shiko njoftimet dhe informacionin për biletat para vizitës.'},
 en:{brand:'Museum',home:'Home',discover:'Discover the museum',intro:'Explore exhibitions and plan a visit. Museum information is maintained by its administrator.',ann:'Announcements and promotions',annText:'Exhibitions, events and offers are published here. No announcements have been confirmed yet.',tickets:'Tickets',ticketText:'Admission and ticket information. Prices and availability have not been configured yet.',sales:'Ticket sales',salesText:'Online sales are not active. The museum must configure prices, capacity and a payment method before visitors can purchase tickets.',visit:'Plan your visit',visitText:'Check announcements and ticket information before visiting.'},
 fr:{brand:'Musée',home:'Accueil',discover:'Découvrez le musée',intro:'Découvrez les expositions et préparez votre visite. Les informations sont mises à jour par le musée.',ann:'Annonces et promotions',annText:'Les expositions, activités et offres sont publiées ici. Aucune annonce n’est encore confirmée.',tickets:'Billets',ticketText:'Informations sur les entrées et les billets. Les tarifs et disponibilités ne sont pas encore configurés.',sales:'Vente de billets',salesText:'La vente en ligne n’est pas active. Le musée doit configurer les tarifs, la capacité et un moyen de paiement avant tout achat.',visit:'Préparez votre visite',visitText:'Consultez les annonces et les informations sur les billets avant votre visite.'}
};
export function groundWebsiteSpecification(spec,{prompt,name,language,intent=analyzeWebsiteIntent(prompt,language)}){
 const s=fold(intent.positivePrompt);
 const museum=inferVisualProfile(prompt)==='museum';
 if(intent.unknownNegation||/\b(?:not|jo|sauf)\b/u.test(s))return {name,spec};
 const announcements=!intent.excluded.includes('announcements')&&has(s,/\b(?:reklam\w*|njoftim\w*|advert\w*|announcement\w*|promotion\w*|annonce\w*|publicite\w*)\b/u);
 const tickets=has(s,/\b(?:bilet\w*|ticket\w*|billet\w*)\b/u);
 const sales=tickets&&!intent.excluded.includes('ticketSales')&&has(s,/\b(?:shit\w*\s+(?:(?:e|te|se)\s+)?bilet\w*|ble\w*\s+bilet\w*|bilet\w*\s+(?:per\s+)?shit\w*|ticket\s+sales|sales?\s+of\s+tickets?|(?:buy|sell|purchase)\s+(?:the\s+)?tickets?|vente\s+(?:de\s+)?billets?|achat\s+(?:de\s+)?billets?)\b/u);
 if(!museum||(!announcements&&!tickets))return {name,spec};
 if(!Array.isArray(spec.pages))throw TypeError('Invalid strategic pages');
 // Only replace the generic home and the explicit museum sections; keep other reviewed pages.
 const c=copy[language];
 const generatedName=name===prompt.trim().slice(0,65).trim()||fold(name)===s?c.brand:name;
 const section=(title,body,kind='hero')=>({kind,title,body});
 const page=(path,title,body)=>({path,title,sections:[section(title,body)]});
 const required=[{path:'index.html',title:c.home,sections:[section(c.discover,c.intro),section(c.visit,c.visitText,'cta')]}];
 if(announcements)required.push(page('announcements.html',c.ann,c.annText));
 if(tickets)required.push(page('tickets.html',c.tickets,c.ticketText));
 if(sales)required.push(page('ticket-sales.html',c.sales,c.salesText));
 // Preserve reviewed routes, meaningful copy, components and existing aliases.
 // Only replace fully placeholder sections on an already reviewed page.
 const pages=[...spec.pages];
 for(const item of required){
  const role=pageRole(item);
  const index=pages.findIndex(p=>pageRole(p)===role);
  if(index<0){if(pages.length<100)pages.push(item);continue}
  const original=pages[index];
  if(original.sections.every(s=>isPlaceholderSection(s,original.title,name))){
   pages[index]={...original,sections:item.sections};
  }
 }
 const capabilities=Array.isArray(spec.capabilities)?[...spec.capabilities]:[];
 if(sales&&!capabilities.includes('commerce'))capabilities.push('commerce');
 return {name:generatedName,spec:{...spec,pages,capabilities,design:{...spec.design,palette:'sand'}}};
}
