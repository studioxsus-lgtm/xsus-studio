// Evidence-bounded, page-graph composition. Independent of visual identity:
// choose an actual visitor path from reviewed pages and explicit intent, not
// a sector template. No new routes, external links, business facts, or backend
// capabilities. Explicit section plans and exclusions remain authoritative.
import {posix} from 'node:path';
import {naturalCreativeIntent} from './natural-intent.mjs';
import {pageRole,isBoilerplate} from './content-grounding.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pathOK=p=>typeof p==='string'&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p);
const textOK=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f]/u.test(v);
const stageRoles={
 research:['about','exhibitions','projects','courses','faq','announcements'],
 explore:['exhibitions','gallery','projects','products','menu','rooms','courses','services','announcements'],
 prepare:['prices','tickets','faq','delivery','services','menu','rooms','about'],
 action:['reservations','appointments','contact','admissions','ticketSales']
};
const stages={
 research:/\b(?:research(?:ers?)?|study|read|archive\w*|scholars?|studiu?es\w*|studio\w*|lexo\w*|arkiv\w*|chercheurs?|etud(?:ier|e)|lire|archives?)\b/gu,
 explore:/\b(?:discover|explore|browse|learn|compare|visitors?|families|tourists?|zbulo\w*|eksploro\w*|krahaso\w*|vizitor\w*|familj\w*|decouvrir|explorer|parcourir|comparer|visiteurs?|familles?)\b/gu,
 prepare:/\b(?:plan (?:a|the|your) visit|prepare|opening hours|planifik\w*|pergatit\w*|orar\w*|preparer|planifier|horaires?)\b/gu,
 action:/\b(?:book|reserve|reservations?|contact|request|order|buy|enrol\w*|rezervo\w*|rezervim\w*|kontakto\w*|kerko\w*|porosit\w*|blej\w*|reserver|reservation\w*|contacter|demander|commander|acheter|inscrire)\b/gu
};
const labels={
 en:{research:'Explore the background',explore:'Discover more',prepare:'Prepare your next step',action:'Take the next step',related:'Continue your visit',more:'More to explore',missing:'The requested page or destination is not in the website. Use an existing page name.',conflict:'The section instruction is incomplete or conflicts with another section. Specify the page, heading and text.'},
 sq:{research:'Njihu me historinë dhe informacionin',explore:'Zbulo më shumë',prepare:'Përgatit hapin tënd',action:'Bëj hapin e radhës',related:'Vazhdo vizitën tënde',more:'Më shumë për të zbuluar',missing:'Faqja ose destinacioni i kërkuar nuk ndodhet në website. Përdor emrin e një faqeje ekzistuese.',conflict:'Udhëzimi për seksionin është i paplotë ose në konflikt. Përcakto faqen, titullin dhe tekstin.'},
 fr:{research:'Explorez le contexte',explore:'Découvrez davantage',prepare:'Préparez votre prochaine étape',action:'Passez à l’étape suivante',related:'Poursuivez votre visite',more:'À découvrir également',missing:'La page ou la destination demandée ne figure pas dans le site. Utilisez le nom d’une page existante.',conflict:'L’instruction de section est incomplète ou contradictoire. Précisez la page, le titre et le texte.'}
};
const hasExplicitStructure=prompt=>/^\s*(?:website structure|website sections|sections|struktura(?: e website-it)?|seksionet|structure du site|sections du site)\s*:/im.test(prompt)||/^\s*(?:website pages|pages|faqet(?: e website-it)?|pages du site)\s*:\s*$/im.test(prompt)||/^\s*[-*]?\s*(?:section|seksion(?:i)?|rubrique|heading|headline|text|title|item|card|button|titulli|teksti|artikull|karte|buton|titre|texte|element|carte|bouton)\s*:/im.test(prompt);
const prohibition=/\b(?:no (?:additional|extra) sections|without (?:additional|extra) sections|only (?:the )?specified sections|do not add (?:any )?sections|pa seksione shtese|mos shto seksione|vetem seksionet e kerkuara|sans sections supplementaires|uniquement les sections demandees|n ajoutez pas de sections)\b/u;
const excludedLinks=/\b(?:no navigation|no links|without links|without navigation|pa navigim|pa lidhje|mos shto lidhje|sans navigation|sans liens)\b/u;
const negativeBefore=(s,i)=>/\b(?:not|no|without|avoid|never|mos|jo|pa|nuk|sans|pas de|eviter)\s+(?:[\w'-]+\s+){0,4}$/u.test(s.slice(Math.max(0,i-55),i));
function goalSignals(prompt){
 const scope=fold(prompt).slice(0,1800).replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ');
 const field=scope.match(/^\s*(?:primary goal|main goal|objective|qellimi kryesor|objektivi kryesor|objectif principal)\s*:\s*([^\n]+)/m)?.[1];
 const natural=naturalCreativeIntent(prompt.replace(/^\s*(?:website pages|pages|faqet(?: e website-it)?|pages du site)\s*:[^\n]+$/gim,' '));
 // No inferred visitor journey from arbitrary text, supplied marketing copy or
 // merely the fact that a business has a contact/menu page.
 const value=(field||natural.goal||'').trim();
 if(!value||/\b(?:not|no|without|avoid|never|mos|jo|pa|nuk|sans|pas de|eviter)\b/u.test(value))return {value:'',order:[]};
 const hits=[];
 for(const [stage,re] of Object.entries(stages))for(const m of value.matchAll(re))if(!negativeBefore(value,m.index))hits.push({stage,index:m.index});
 return {value,order:[...new Set(hits.sort((a,b)=>a.index-b.index).map(x=>x.stage))].slice(0,3)};
}
function excerpt(p){
 for(const s of p.sections??[]){
  const value=typeof s.body==='string'?s.body:typeof s.text==='string'?s.text:Array.isArray(s.body)?s.body[0]:null;
  if(!textOK(value,180)||isBoilerplate(value)||/\b(?:placeholder|will be provided|will be added|as it is confirmed|after approval|to be supplied|not been configured|not yet configured|do te plotesohet|do te shtohen|shtohen pas miratimit|pasi informacioni te konfirmohet|nuk jane percaktuar|seront renseignes|seront ajoute\w*|seront complete\w*|apres approbation|lorsque les informations seront confirmees|pas encore configures)\b/u.test(fold(value)))continue;
  return value.trim();
 }
 return null;
}
function targetMatch(goal,title){
 const words=fold(title).replace(/[^\p{L}\p{N} -]/gu,' ').trim();
 if(words.length<4||['home','kreu','accueil','about','rreth nesh','contact'].includes(words))return false;
 return (' '+goal.replace(/[^\p{L}\p{N} -]/gu,' ')+' ').includes(' '+words+' ');
}
// Inflection-aware role evidence is only used to prioritize reviewed routes.
 const directRoles={
  exhibitions:/\b(?:exhibitions?|ekspozit\w*|expositions?)\b/u,gallery:/\b(?:galler\w*|galer\w*|galerie\w*)\b/u,projects:/\b(?:projects?|projekt\w*|projets?)\b/u,
  products:/\b(?:products?|catalog\w*|produkte?\w*|produits?)\b/u,menu:/\b(?:menus?|menuj\w*|carte)\b/u,rooms:/\b(?:rooms?|dhom\w*|chambres?)\b/u,
  services:/\b(?:services?|sherbim\w*|prestations?)\b/u,prices:/\b(?:prices?|pricing|cmim\w*|tarif\w*|prix)\b/u,tickets:/\b(?:tickets?|bilet\w*|billets?)\b/u,
  reservations:/\b(?:reserve|reservations?|rezerv\w*|reservation\w*)\b/u,appointments:/\b(?:appointments?|takim\w*|rendez-vous)\b/u,contact:/\b(?:contact\w*|kontakt\w*|coordonnees)\b/u
 };
 const direct=(goal,n,stage)=>stageRoles[stage].includes(n.role)&&(targetMatch(goal,n.label)||directRoles[n.role]?.test(goal));
 const caption=(c,id)=>c[id]??c.more;
const scopedStart=/^(?:on (?:the )?page|n[eë] faqen|sur la page)\s+["“«][^"”»\n]{1,120}["”»]\s*,?\s*(?:(?:present|introduce|explain|prezanto|shpjego|présentez|presentez|expliquez)\s+["“«]|(?:create|add|krijo|shto|créez|creez|ajoutez)\s+(?:a section|section|një seksion|nje seksion|seksionin|une section|la section))/iu;
const quote='["“«]([^"”»\\n]{1,1000})["”»]';
const scopedPattern=new RegExp('^(?:on (?:the )?page|n[eë] faqen|sur la page)\\s+'+quote+'\\s*,?\\s*(?:create|add|present|introduce|explain|krijo|shto|prezanto|shpjego|créez|creez|ajoutez|présentez|presentez|expliquez)\\s+(?:(?:a section(?: named)?|section|një seksion(?: me emrin)?|nje seksion(?: me emrin)?|seksionin|une section(?: nommée)?|la section)\\s+)?'+quote+'\\s+(?:with(?: the text)?|me(?: tekstin)?|avec(?: le texte)?)\\s+'+quote+'(?:\\s+(?:and link to|dhe lidhe me|et liez vers)\\s+'+quote+')?\\s*[.!]?$', 'iu');
const pageByName=(pages,name)=>{const matches=pages.filter(p=>fold(p.title)===fold(name)||fold(p.path)===fold(name));if(matches.length!==1)return null;return matches[0]};
function scopedInstructions(prompt,pages,c){
 const lines=prompt.split(/\r?\n/).map(x=>x.trim()).filter(x=>scopedStart.test(x));
 if(!lines.length)return null;
 if(lines.length>8||hasExplicitStructure(prompt)||prohibition.test(fold(prompt)))return {questions:[c.conflict]};
 const groups=Object.create(null),seen=new Set();
 for(const line of lines){
  const m=scopedPattern.exec(line);if(!m||!textOK(m[1],120)||!textOK(m[2],120)||!textOK(m[3],1000)||m[4]&&!textOK(m[4],120))return {questions:[c.conflict]};
  const page=pageByName(pages,m[1]),target=m[4]?pageByName(pages,m[4]):null;
  if(!page||m[4]&&(!target||target.path===page.path)||target&&excludedLinks.test(fold(prompt)))return {questions:[c.missing]};
  const key=page.path+'\0'+fold(m[2]);if(seen.has(key))return {questions:[c.conflict]};seen.add(key);
  // If the reviewed core already emitted this exact section, preserve it.
  const existing=(page.sections??[]).find(s=>fold(s.heading??s.title)===fold(m[2]));
  if(existing){if(fold(Array.isArray(existing.body)?existing.body.join(' '):existing.body??existing.text)===fold(m[3])&&!target)continue;return {questions:[c.conflict]}}
  (groups[page.path]??=[]).push({kind:'story',heading:m[2].trim(),body:m[3].trim(),links:target?[{path:target.path,label:target.title,summary:null}]:[]});
 }
 return {version:1,pages:groups};
}
export function planSiteArchitecture(prompt,pages,language='en'){
 if(typeof prompt!=='string'||!Array.isArray(pages)||!Object.hasOwn(labels,language)||pages.some(p=>!pathOK(p.path)||!textOK(p.title,200)))throw TypeError('Invalid site architecture request');
 const c=labels[language],explicit=scopedInstructions(prompt,pages,c);
 if(explicit)return explicit;
 const result={version:1,pages:Object.create(null)};
 if(pages.length<3||hasExplicitStructure(prompt)||prohibition.test(fold(prompt))||excludedLinks.test(fold(prompt)))return result;
 const {value,order}=goalSignals(prompt);if(!order.length)return result;
 const nodes=pages.filter(p=>p.path!=='index.html').map((p,index)=>({path:p.path,label:p.title,summary:excerpt(p),role:pageRole(p),index}));
 const match=nodes.filter(n=>targetMatch(value,n.label)||order.some(stage=>stageRoles[stage].includes(n.role)));if(!match.length)return result;
 const chosen=new Set(),groups=[];
 for(const stage of order){
  const relevant=nodes.filter(n=>!chosen.has(n.path)&&(stageRoles[stage].includes(n.role)||!n.role&&targetMatch(value,n.label)));
  const ranked=relevant.sort((a,b)=>Number(!!direct(value,b,stage))-Number(!!direct(value,a,stage))||stageRoles[stage].indexOf(a.role)-stageRoles[stage].indexOf(b.role)||a.index-b.index).slice(0,3);
  if(!ranked.length)continue;for(const n of ranked)chosen.add(n.path);
  groups.push({stage,links:ranked});
 }
 const rest=/\b(?:only|vetem|uniquement|seulement)\b/u.test(value)?[]:nodes.filter(n=>!chosen.has(n.path)).slice(0,3);
 if(rest.length&&groups.length<3)groups.push({stage:'more',links:rest});
 const strip=({path,label,summary})=>({path,label,summary});
 const makeGroup=(stage,links)=>({kind:stage==='research'||stage==='prepare'||links.some(x=>x.summary?.length>130)?'sequence':stage==='action'||links.length===1?'action':'cards',heading:caption(c,stage),body:null,links:links.map(strip)});
 if(groups.length)result.pages['index.html']=groups.map(g=>makeGroup(g.stage,g.links));
 // Build forward edges from the actual ranked pages. No new routes, and no
 // circular "next" links. A page may link to the next page(s) in the journey;
 // last page does not add a redundant action.
 const journey=groups.flatMap(g=>g.links);
 for(let i=0;i<journey.length-1;i++){
  const n=journey[i],next=journey.slice(i+1,i+3);
  result.pages[n.path]=[{kind:next.length===1?'action':'cards',heading:c.related,body:null,links:next.map(strip)}];
 }
 return result;
}
const kinds=new Set(['story','sequence','action','cards']);
export function applySiteArchitecture(html,path,plan,allowedPaths){
 if(!plan||plan.version!==1||!Object.hasOwn(plan.pages,path))return html;
 const groups=plan.pages[path];
 if(!Array.isArray(groups)||groups.length>8||!Array.isArray(allowedPaths)||!allowedPaths.includes(path))throw TypeError('Invalid site architecture plan');
 const used=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 let seq=0;
 const source=groups.map(g=>{
  if(g.journeyId!==undefined&&!/^journey-[1-6]$/u.test(g.journeyId))throw TypeError('Invalid named journey');
  if(!kinds.has(g.kind)||!textOK(g.heading,200)||!(g.body===null||textOK(g.body,1000))||!Array.isArray(g.links)||g.links.length>3||(!g.links.length&&g.kind!=='story')||new Set(g.links.map(l=>l.path)).size!==g.links.length)throw TypeError('Invalid architecture group');
  let id;do{id='xs-journey-'+(++seq)}while(used.has(id)||used.has(id+'-heading'));used.add(id);const heading=id+'-heading';used.add(heading);
  const items=g.links.map(l=>{
   if(!pathOK(l.path)||!allowedPaths.includes(l.path)||l.path===path||!textOK(l.label,200)||!(l.summary===null||textOK(l.summary,180)))throw TypeError('Invalid architecture link');
   const href=posix.relative(posix.dirname(path),l.path);return '<li><a class="xs-journey-link" href="'+esc(href)+'">'+esc(l.label)+'</a>'+(l.summary?'<p>'+esc(l.summary)+'</p>':'')+'</li>';
  }).join('');
  const listTag=g.kind==='sequence'?'ol':'ul';
  return '<section id="'+id+'" class="xs-journey xs-journey-'+g.kind+(g.journeyId?' xs-named-journey xs-named-'+g.journeyId:'')+'" aria-labelledby="'+heading+'" data-section-kind="features"><h2 id="'+heading+'">'+esc(g.heading)+'</h2>'+(g.body?'<p>'+esc(g.body)+'</p>':'')+(items?'<'+listTag+' class="xs-journey-links">'+items+'</'+listTag+'>':'')+'</section>';
 }).join('');
 if(!source)return html;
 if((html.match(/<\/main>/gi)??[]).length!==1)throw Error('Invalid architecture insertion point');
 return html.replace(/<\/main>/i,source+'</main>');
}
export const siteArchitectureCss=`
/* XSUS page graph composition. A local section, not a sector template. */
body main>section.xs-journey{min-width:0;max-width:1180px;width:100%;margin:clamp(1rem,3vw,2.4rem) auto;padding:clamp(1.2rem,4vw,3rem);box-sizing:border-box;overflow-wrap:anywhere}
body main>section.xs-journey>h2{max-width:32ch;margin:0 0 1rem;line-height:1.15;font-size:clamp(1.6rem,3vw,2.65rem)}
body main>section.xs-journey>p{max-width:68ch}
body main>section.xs-journey .xs-journey-links{margin:0;padding:0;display:grid;gap:clamp(.65rem,2vw,1.3rem);min-width:0}
body main>section.xs-journey:not(.xs-journey-sequence) .xs-journey-links{list-style:none}
body main>section.xs-journey .xs-journey-links>li{min-width:0;overflow-wrap:anywhere;border-block-end:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));padding:.75rem;list-style-position:inside}
body main>section.xs-journey .xs-journey-link{display:inline-flex;align-items:center;min-height:44px;min-width:44px;max-width:100%;box-sizing:border-box;color:var(--accent);font-weight:650;overflow-wrap:anywhere;text-decoration:underline;text-underline-offset:.2em}
body main>section.xs-journey .xs-journey-links p{margin:.4rem 0 0;font-size:.95rem;line-height:1.55}
body main>section.xs-journey-cards .xs-journey-links{grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))}
body main>section.xs-journey-cards .xs-journey-links>li{border:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));padding:clamp(.75rem,2vw,1.5rem);background:var(--surface)}
body main>section.xs-journey-action{border-inline-start:5px solid var(--accent)}
body main>section.xs-journey-story{background:transparent;box-shadow:none;border-block-end:1px solid var(--accent)}
@media(max-width:768px){body main>section.xs-journey .xs-journey-links{grid-template-columns:minmax(0,1fr)}}
`;
