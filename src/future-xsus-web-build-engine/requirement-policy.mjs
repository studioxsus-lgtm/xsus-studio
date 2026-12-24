import {pageRole} from './content-grounding.mjs';
const roleKey={reservations:'booking',appointments:'booking',products:'catalog',menu:'catalog',tickets:'catalog',gallery:'gallery',announcements:'announcements',ticketSales:'ticketSales'};
const requiredRole={contact:'contact',booking:'reservations',catalog:'products',orders:'products'};
const copy={
 en:{contact:['Contact','The owner will provide confirmed contact information.'],reservations:['Reservations','Requests require owner confirmation. Opening hours and capacity are configured by the owner.'],products:['Catalog','The owner manages available items, prices and stock.']},
 sq:{contact:['Kontakt','Pronari plotëson informacionin e konfirmuar të kontaktit.'],reservations:['Rezervime','Kërkesat kërkojnë konfirmim nga pronari. Oraret dhe kapaciteti konfigurohen nga pronari.'],products:['Katalogu','Pronari menaxhon artikujt, çmimet dhe stokun.']},
 fr:{contact:['Contact','Le propriétaire fournira les coordonnées confirmées.'],reservations:['Réservations','Les demandes nécessitent une confirmation. Les horaires et la capacité sont configurés par le propriétaire.'],products:['Catalogue','Le propriétaire gère les articles, prix et stocks.']}
};
export function applyRequirementPolicy(spec,intent,language,{flexible=false}={}){
 const disable=new Set(intent.disabled),exclude=new Set(intent.excluded);
 let pages=spec.pages;
 if(!flexible){
  // A no-form constraint does not delete the contact information page. A
  // general booking/gallery/announcement exclusion prevents unsolicited pages.
  pages=pages.filter(p=>p.path==='index.html'||!['booking','gallery','announcements','ticketSales'].includes(roleKey[pageRole(p)])||!exclude.has(roleKey[pageRole(p)]));
  if(disable.has('contact')||disable.has('booking'))pages=pages.map(p=>({...p,components:(p.components??[]).filter(c=>c.kind!=='form')}));
  const keys=new Set(pages.map(p=>{const role=pageRole(p);return role==='contact'?'contact':roleKey[role]}));
  for(const key of intent.required){
   const role=requiredRole[key];const feature=key==='orders'?'catalog':key;
   if(!role||disable.has(feature)||keys.has(feature))continue;
   if(pages.length>=100)throw TypeError('Too many required pages');
   const [title,body]=copy[language][role],path=role+'.html';
   if(pages.some(p=>p.path===path))continue;
   pages.push({path,title,sections:[{kind:'hero',title,body}]});keys.add(feature);
  }
 }
 const capabilities=(spec.capabilities??[]).filter(c=>!(c==='booking'&&disable.has('booking')||c==='commerce'&&(disable.has('catalog')||disable.has('orders')||exclude.has('ticketSales'))));
 return {...spec,pages,capabilities};
}
const allowed=new Set(['contact','booking','catalog','orders']);
export function markRequirementPolicy(files,disabled){
 const names=[...new Set(disabled)].filter(k=>allowed.has(k)).sort();if(!names.length)return files;
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html'))){
  let html=files[p];
  // For cleared operational features, untrusted planner markup cannot activate
  // a form by leaving a route or explicit section marker behind.
  html=html.replace(/<body\b([^>]*)>/i,(_,attrs)=>'<body'+attrs.replace(/\sdata-xs-disabled-features="[^"]*"/gi,'')+' data-xs-disabled-features="'+names.join(' ')+'">');
  html=html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi,section=>{
   const tag=/^<section\b[^>]*>/i.exec(section)?.[0]??'',key=/\bdata-xs-feature="([^"]+)"/i.exec(tag)?.[1];
   if(!key||!names.includes(key))return section;
   return section.replace(new RegExp(' data-xs-feature="'+key+'"','g'),'').replace(/<form\b[^>]*>[\s\S]*?<\/form>/gi,'');
  });
  files[p]=html;
 }
 return files;
}
export function disabledWebsiteFeature(source,feature){
 if(typeof source!=='string')return false;
 const attr=/<body\b[^>]*\bdata-xs-disabled-features="([^"]*)"[^>]*>/i.exec(source)?.[1];
 return attr?.split(/\s+/).includes(feature)===true;
}
export function ordersAllowed(files){return !Object.entries(files).some(([p,s])=>p.endsWith('.html')&&disabledWebsiteFeature(s,'orders'))}
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const home=/^(?:home|home page|homepage|index|kreu|kryefaqja|ballina|accueil)$/u;
export function reconcileDeclaredPages(pages,list){
 if(!list||!Array.isArray(list.names))return null;
 const used=new Set(),out=[];
 for(const name of list.names){
  const key=fold(name),role=home.test(key)?'home':pageRole({path:'unknown.html',title:name});
  const candidates=pages.filter(p=>!used.has(p.path)&&(fold(p.title)===key||fold(p.path.split('/').pop().replace(/\.html$/,''))===key||role&&pageRole(p)===role));
  if(candidates.length!==1)return null;
  const p=candidates[0];used.add(p.path);out.push({...p,title:name});
 }
 return out.some(p=>p.path==='index.html')?out:null;
}
