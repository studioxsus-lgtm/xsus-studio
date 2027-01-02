import {analyzeWebsiteIntent} from './requirements-intent.mjs';
import {creativeFlexibleAction} from './creative-direction.mjs';
import {presentationClasses,resolveFlexiblePresentation} from './flexible-presentation.mjs';
import {structuredBriefCopy} from './structured-brief.mjs';
// Explicit structural compilation, independent of sector and fixed templates.
// The semantic cores still review the request; this compiler preserves exact declared
// page/section order, names, routes and owner-provided copy without inventing facts.
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const slug=v=>fold(v).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,72);
const bounded=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f]/u.test(v);
const unquote=v=>v.trim().replace(/^["“«](.*)["”»]$/u,'$1').trim();
const roles={
 hero:/^(?:hero(?: section)?|welcome|ballina|kreu|kryefaqja|accueil|home(?: page)?)$/,
 about:/^(?:about(?: us)?|rreth nesh|a propos|historia(?: jone)?|our story|notre histoire)$/,
 mission:/^(?:our mission|mission|misioni(?: yne)?|notre mission)$/,
 event:/^(?:events?|eventet|aktivitetet|evenements)$/,
 support:/^(?:donations?|support(?: us)?|donacionet|mbeshtetje|dons|soutien)$/,
 gallery:/^(?:gallery|galeri(?:a)?|galerie|portfolio|portofoli|realisations|our work|punimet)$/,
 contact:/^(?:contact(?: us| form)?|kontakt(?:i)?|na kontakto|contactez-nous|nous contacter|coordonnees)$/,
 booking:/^(?:bookings?|book a table|book (?:an )?appointment|reservations?|reservation(?: de table)?|appointments?|rezervim(?:e|et)?|takim(?:e|et)?|rendez-vous|prendre rendez-vous)$/,
 catalog:/^(?:menu(?:ja)?|catalog(?:ue)?|katalog(?:u)?|products?|produkt(?:e|et)?|produits?|boutique|shop|dyqan(?:i)?|tickets?|biletat)$/,
 faq:/^(?:faq|frequently asked questions|pyetje(?:t)?(?: e shpeshta)?|questions frequentes)$/,
 pricing:/^(?:prices?|pricing|cmimet|tarifat|tarifs|prix)$/,
 services:/^(?:our services|services?|sherbim(?:et|e)?|prestations?|nos services)$/,
 footer:/^(?:footer|fundi i faqes|pied de page)$/
};
const roleOf=v=>Object.keys(roles).find(k=>roles[k].test(fold(v)))??'custom';
const splitEntry=line=>{const parts=line.split('|').map(p=>unquote(p));return parts};
function validTheme(theme){if(theme===null)return true;if(!theme||!['bg','fg','accent'].every(k=>typeof theme[k]==='string'&&/^#[a-fA-F0-9]{6}$/.test(theme[k])))return false;
 const l=h=>h.match(/[a-f0-9]{2}/gi).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0),contrast=(a,b)=>(Math.max(l(a),l(b))+.05)/(Math.min(l(a),l(b))+.05);
 return contrast(theme.bg,theme.fg)>=4.5&&contrast(theme.bg,theme.accent)>=4.5}
function explicitTheme(lines){const start=lines.findIndex(l=>/^\s*(?:COLORS|COLOURS|NGJYRAT|COULEURS)\s*:/iu.test(l));if(start<0)return null;const colors=[];for(const line of lines.slice(start,start+8)){if(line!==lines[start]&&/^[A-ZÀ-Þ .]+:\s*$/.test(line.trim()))break;for(const m of line.matchAll(/#[a-f0-9]{6}\b/gi))colors.push(m[0].toUpperCase());if(colors.length>=3)break}const theme=colors.length===3?{bg:colors[0],fg:colors[1],accent:colors[2]}:null;return validTheme(theme)?theme:null}
function cleanInline(value){return value.split(/\.\s+(?=(?:no|without|exclude|omit|do not|use|add|make|pa|mos|sans|ne pas|avec|ajoutez|utilisez)\b)/iu)[0].trim().replace(/[.!?]$/,'')}
// A comma-delimited page list ends at its first sentence boundary, not at
// the end of the paragraph. Quoted labels can still contain punctuation.
function cleanPageInline(value){const masked=value.replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,m=>' '.repeat(m.length));const stop=masked.search(/[.!?](?:\s|$)/u);return cleanInline(stop>=0?value.slice(0,stop):value)}
const labels={
 en:{home:'Home',menu:'Menu',close:'Close image',image:'View image',contact:'Contact the owner for further information.',booking:'Reservation requests require confirmation. Opening hours and capacity are managed by the owner.',catalog:'The owner manages available items, prices and stock. Ordering is available only if activated; no online payments.',gallery:'Approved photographs will appear here once uploaded.',faq:'No confirmed questions and answers have been supplied.',event:'No confirmed events have been supplied.',support:'No payment functionality is active. Contact the owner for support information.',missing:'Information will be provided by the owner.',staticContact:'Contact requests are available after approved publication through XSUS Web.',view:'Explore',rights:'All rights reserved.',name:'Name',email:'Email',message:'Message',send:'Send message',missingTarget:'Destination not configured'},
 sq:{home:'Kreu',menu:'Menuja',close:'Mbyll imazhin',image:'Shiko imazhin',contact:'Kontakto pronarin për më shumë informacion.',booking:'Kërkesat për rezervime kërkojnë konfirmim. Orari dhe kapaciteti menaxhohen nga pronari.',catalog:'Artikujt, çmimet dhe stoku menaxhohen nga pronari. Porositë aktivizohen veçmas, pa pagesa online.',gallery:'Fotot e miratuara shfaqen pasi t’i ngarkojë pronari.',faq:'Nuk janë dhënë ende pyetje dhe përgjigje të konfirmuara.',event:'Nuk janë dhënë ende aktivitete të konfirmuara.',support:'Pagesat nuk janë aktive. Kontakto pronarin për informacion rreth mbështetjes.',missing:'Informacioni do të plotësohet nga pronari.',staticContact:'Kërkesat e kontaktit aktivizohen pas publikimit të miratuar në XSUS Web.',view:'Eksploro',rights:'Të gjitha të drejtat e rezervuara.',name:'Emri',email:'Email',message:'Mesazhi',send:'Dërgo mesazhin',missingTarget:'Destinacioni nuk është konfiguruar'},
 fr:{home:'Accueil',menu:'Menu',close:'Fermer l’image',image:'Voir l’image',contact:'Contactez le propriétaire pour plus de renseignements.',booking:'Toute demande nécessite une confirmation. Les horaires et la capacité sont gérés par le propriétaire.',catalog:'Le propriétaire gère les articles, tarifs et stocks. Les commandes sont activées séparément, sans paiement en ligne.',gallery:'Les photos approuvées apparaîtront après importation par le propriétaire.',faq:'Aucune question avec réponse confirmée n’a été fournie.',event:'Aucun événement confirmé n’a été fourni.',support:'Aucun paiement n’est actif. Contactez le propriétaire pour plus de renseignements.',missing:'Les informations seront renseignées par le propriétaire.',staticContact:'Les demandes de contact sont activées après publication approuvée avec XSUS Web.',view:'Découvrir',rights:'Tous droits réservés.',name:'Nom',email:'E-mail',message:'Message',send:'Envoyer',missingTarget:'Destination non configurée'}
};
const marker={contact:'contact',booking:'booking',catalog:'catalog'};
const kinds={hero:'hero',faq:'faq',event:'faq',mission:'faq',support:'cta'};
function uniqueSlug(label,used,fallback){const base=slug(label)||fallback;let id=base,n=2;while(used.has(id))id=base+'-'+n++;used.add(id);return id}
function section(title){return {title,role:roleOf(title),heading:null,body:[],items:[],layout:null,actions:[],goal:null,received:null}}
function parseField(target,line){
 const clean=line.trim().replace(/^[-*]\s*/,'');
 const m=clean.match(/^(?:heading|headline|title|titulli|titull|kryetitulli|titre)\s*:\s*(.+)$/iu);
 if(m&&bounded(unquote(m[1]),200)){target.heading=unquote(m[1]);return true}
 const body=clean.match(/^(?:text|body|description|subtitle|pershkrim(?:i)?|përshkrim(?:i)?|tekst(?:i)?|nentitulli|nëntitulli|texte|sous-titre)\s*:\s*(.+)$/iu);
 if(body&&bounded(unquote(body[1]),1000)){if(target.body.length<6)target.body.push(unquote(body[1]));return true}
 const item=clean.match(/^(?:item|card|question|event|service|product|artikull|karte|kartë|pyetje|aktivitet|sherbim|shërbim|produkt|article|carte|élément|element|evenement|événement|prestation|produit)\s*:\s*(.+)$/iu);
 if(item){const parts=splitEntry(item[1]);if(parts.length===2&&bounded(parts[0],160)&&bounded(parts[1],600)&&target.items.length<24)target.items.push({title:parts[0],body:parts[1]});else if(parts.length===3&&/^\d{4}-\d{2}-\d{2}$/.test(parts[1])&&Number.isFinite(Date.parse(parts[1]+'T00:00Z'))&&new Date(Date.parse(parts[1]+'T00:00Z')).toISOString().slice(0,10)===parts[1]&&bounded(parts[0],160)&&bounded(parts[2],600)&&target.items.length<24)target.items.push({title:parts[0],body:parts[2],date:parts[1]});return true}
 const amount=clean.match(/^(Donation goal|Goal|Objektivi|Objectif|Donations received|Received|Shuma e mbledhur|Montant reçu)\s*:\s*(?:EUR\s*|€\s*)?(\d{1,8})(?:\s*EUR|\s*€)?$/iu);
 if(amount){const key=/^(?:donation goal|goal|objektivi|objectif)$/i.test(amount[1])?'goal':'received';target[key]=key==='goal'&&Number(amount[2])===0?null:Number(amount[2]);return true}
 const layout=clean.match(/^(?:layout|kompozimi|struktura|mise en page)\s*:\s*(.+)$/iu);
 if(layout){const value=fold(layout[1]);target.layout=/^(?:split|two columns|dy kolona|deux colonnes)$/.test(value)?'split':/^(?:grid|rrjete|grille|three columns|tri kolona|trois colonnes)$/.test(value)?'grid':/^(?:stack|one column|nje kolone|une colonne)$/.test(value)?'stack':null;return true}
 const action=clean.match(/^(?:cta|button|buton|bouton)\s*:\s*(.+)$/iu);
 if(action){const p=splitEntry(action[1]);if(p.length===2&&bounded(p[0],70)&&bounded(p[1],120)&&target.actions.length<3)target.actions.push({label:p[0],target:p[1]});return true}
 return false
}
const structureHeader=/^(?:WEBSITE STRUCTURE|WEBSITE SECTIONS|SECTIONS|STRUKTURA E WEBSITE-IT|SEKSIONET|STRUKTURA|STRUCTURE DU SITE|SECTIONS DU SITE)\s*:\s*(.*)$/iu;
const pageHeader=/^(?:WEBSITE PAGES|PAGES|FAQET|FAQET E WEBSITE-IT|PAGES DU SITE)\s*:\s*(.*)$/iu;
const terminator=/^(?:TECHNICAL REQUIREMENTS|IMPORTANT|DESIGN STYLE|COLORS|COLOURS|KËRKESA TEKNIKE|KERKESA TEKNIKE|EXIGENCES TECHNIQUES|STYLE|NGJYRAT|COULEURS|PROJECT NAME|EMRI I PROJEKTIT|NOM DU PROJET)\s*:/iu;
function pageEntry(line){const m=line.match(/^\s*(?:\d{1,2}[.)]|[-*])\s+(.+)$/u);return m?unquote(m[1]):null}
function titleEntry(raw){const p=splitEntry(raw);return bounded(p[0],120)?{title:p[0],body:p.length===2&&bounded(p[1],1000)?p[1]:null}:null}
export function parseFlexibleBrief(prompt,language='en'){
 if(typeof prompt!=='string'||prompt.length>12000||!Object.hasOwn(labels,language))return null;
 const intent=analyzeWebsiteIntent(prompt,language),exact=intent.pageList;
 if(exact&&!exact.duplicate&&(exact.count===null||exact.count===exact.names.length)){
  return {mode:'pages',entries:exact.names.map(title=>({...section(title),sections:[]})),explicit:false,scoped:false,natural:true,standardNatural:false,strict:true,language,theme:null,excluded:[...new Set([...intent.excluded,...intent.disabled])],required:intent.required};
 }
 const lines=prompt.split(/\r?\n/);let header=-1,mode=null,inline='',natural=false;
 for(let i=0;i<lines.length;i++){const a=pageHeader.exec(lines[i].trim()),b=structureHeader.exec(lines[i].trim());if(a||b){header=i;mode=a?'pages':'sections';inline=a?cleanPageInline(a[1]):cleanInline(b[1]);break}}
 // Typical short requests: an explicit comma-delimited list after “pages:”.
 if(header<0){const m=prompt.match(/\b(?:pages|faqe|faqet|pages du site)\s*:\s*([^\n]{3,320})/iu);if(!m||!m[1].includes(','))return null;mode='pages';inline=cleanPageInline(m[1]);header=lines.length-1;natural=true}
 const entries=[];let current=null,sub=null;const hasNumbered=lines.slice(header+1).some(l=>/^\s{0,2}\d{1,2}[.)]\s+/.test(l));
 function push(raw){const p=titleEntry(raw);if(!p||entries.length>=30)return false;current=section(p.title);if(p.body)current.body.push(p.body);current.sections=[];entries.push(current);sub=null;return true}
 if(inline){const names=inline.split(/\s*[,;]\s*/u).flatMap(v=>{
  const raw=v.trim().replace(/[.!?]$/,'');if(mode!=='pages'||/^["“«]/u.test(raw))return [unquote(raw)];
  // Only separate an unquoted conjunction when both labels are known page
  // roles. A custom name or explicitly quoted title stays one page.
  const pieces=raw.split(/\s+(?:and|dhe|et)\s+/iu);
  return pieces.length===2&&pieces.every(x=>roleOf(x)!=='custom')?pieces.map(unquote):[unquote(raw)]
 }).filter(Boolean);if(names.length<2||names.length>30||names.some(n=>!bounded(n,120)))return null;for(const n of names)push(n)}
 for(const raw of lines.slice(header+1)){const line=raw.trim();if(!line)continue;if(terminator.test(line))break;
  // A numbered heading declares a top-level entry; bullets following a heading
  // are instructions or explicit labelled content, not accidental new pages.
  const numbered=raw.match(/^\s{0,2}\d{1,2}[.)]\s+(.+)$/u);
  if(numbered){if(!push(numbered[1]))return null;continue}
  const nested=line.match(/^[-*]?\s*(?:section|seksion(?:i)?|rubrique)\s*:\s*(.+)$/iu);
  if(mode==='pages'&&nested&&current){const p=titleEntry(nested[1]);if(!p||current.sections.length>=25)return null;sub=section(p.title);if(p.body)sub.body.push(p.body);current.sections.push(sub);continue}
  if(current&&parseField(sub??current,line))continue;
  if(mode==='pages'&&!numbered&&/^\s{0,2}[-*]\s+[^:]+$/u.test(raw)&&!inline&&!hasNumbered){const entry=pageEntry(raw);if(entry&&!push(entry))return null}
 }
 if(entries.length<2||entries.length>30)return null;
 const allExplicit=entries.some(e=>e.heading||e.body.length||e.items.length||e.sections.length||e.layout||e.actions.length);
 const scoped=mode==='sections'&&entries.some(e=>['hero','footer'].includes(e.role));
 const standardNatural=natural&&entries.every(e=>roleOf(e.title)!=='custom'||e.title.split(/\s+(?:and|dhe|et)\s+/iu).length>1&&e.title.split(/\s+(?:and|dhe|et)\s+/iu).every(x=>roleOf(x)!=='custom'));
 return {mode,entries,explicit:allExplicit,scoped,natural,standardNatural,language,theme:explicitTheme(lines),excluded:[...new Set([...intent.excluded,...intent.disabled])],required:intent.required};
}
function featureSet(sections,excluded){const seen=new Set();for(const s of sections){if(s.role==='gallery'){if(excluded.includes('gallery')||seen.has('gallery'))s.role='custom';else seen.add('gallery')}if(marker[s.role]&&!excluded.includes(marker[s.role])&&!seen.has(marker[s.role])){s.feature=marker[s.role];seen.add(s.feature)}else s.feature=null}return sections}
export function compileFlexibleBrief(brief,name,legacy=null){
 if(!brief||!['pages','sections'].includes(brief.mode)||!Object.hasOwn(labels,brief.language)||!Array.isArray(brief.entries)||brief.entries.length<(brief.strict?1:2)||brief.entries.length>30||!bounded(name,120))throw TypeError('Invalid flexible brief');
 brief=structuredClone(brief);let pages;const cultural=legacy?.culture===true&&brief.mode==='sections'?structuredBriefCopy(brief.language):null;
 if(cultural){
  const first=brief.entries.find(e=>e.role==='hero'),mission=brief.entries.find(e=>e.role==='mission'),about=brief.entries.find(e=>e.role==='about'),support=brief.entries.find(e=>e.role==='support');
  if(first){if(!first.heading&&legacy.headline)first.heading=legacy.headline;if(!first.body.length)first.body=[cultural.cultureIntro];if(!first.actions.length){const targets=brief.entries.filter(e=>e.role==='about'||e.role==='support');first.actions=targets.map((e,i)=>({label:legacy.labels[i]??(e.role==='support'?cultural.support:cultural.discover),target:e.title}))}}
  if(mission&&!mission.items.length)mission.items=legacy.mission.map((title,i)=>({title,body:cultural.missionBodies[i]}));
  if(about&&!about.body.length){about.body=[cultural.cultureAbout,cultural.aboutSecond];about.layout??='split'}
  if(support){support.goal??=legacy.goal;support.received??=legacy.received}
 }
 const usedPaths=new Set(['index']);
 const finalize=(entries)=>{const used=new Set();return featureSet(entries.filter(e=>e.role!=='footer').map((raw,i)=>({title:raw.title,heading:raw.heading??raw.title,role:raw.role,id:uniqueSlug(raw.title,used,'section-'+(i+1)),body:[...raw.body],items:structuredClone(raw.items),layout:raw.layout,actions:structuredClone(raw.actions),goal:raw.goal??null,received:raw.received??null})),brief.excluded??[])};
 if(brief.mode==='sections')pages=[{path:'index.html',title:name,sections:finalize(brief.entries.map(e=>e.role==='hero'&&!e.heading?{...e,heading:name}:e))}];
 else{
  const entries=brief.entries,homeIndex=entries.findIndex(e=>e.role==='hero'),index=homeIndex<0?0:homeIndex;
  pages=entries.map((e,i)=>{
   const path=i===index?'index.html':uniqueSlug(e.title,usedPaths,'page-'+(i+1))+'.html';
   // An explicitly named route remains present even when it contains no declared
   // sub-sections. Its semantic role is inferred solely from its exact label.
   const own={...e,heading:i===index&&e.role==='hero'&&!e.heading?name:e.heading,role:i===index&&e.role==='hero'?'hero':e.role==='footer'?'custom':e.role};
   const hasOwn=e.heading||e.body.length||e.items.length||e.actions.length||e.layout||!e.sections.length||['contact','booking','catalog','gallery'].includes(e.role)&&!e.sections.some(s=>s.role===e.role);
   return {path,title:e.title,sections:finalize([...(hasOwn?[own]:[]),...e.sections])}
  });
 }
 const requiredRoles={contact:'contact',booking:'booking',catalog:'catalog',orders:'catalog'};
 const requiredTitles={en:{contact:'Contact',booking:'Reservations',catalog:'Catalog'},sq:{contact:'Kontakt',booking:'Rezervime',catalog:'Katalogu'},fr:{contact:'Contact',booking:'Réservations',catalog:'Catalogue'}};
 const home=pages.find(p=>p.path==='index.html');
 // V16.2: bind the actual typed feature to an exact declared page before
 // adding required sections. A conflicting existing functional section is
 // not removed or relocated silently.
 const bindings=brief.featureBindings??{},destinations=Object.create(null);
 for(const [role,target] of Object.entries(bindings)){
  if(!['contact','booking','catalog'].includes(role)||(brief.excluded??[]).includes(role))throw TypeError('Invalid scenario architecture');
  const matches=pages.filter(p=>fold(p.title)===fold(target)||p.path===target);
  if(matches.length!==1||pages.some(p=>p!==matches[0]&&p.sections.some(s=>s.feature===role)))throw TypeError('Invalid scenario architecture');
  destinations[role]=matches[0];
 }
 for(const key of brief.required??[]){
  const role=requiredRoles[key];if(!role||(brief.excluded??[]).includes(role)||pages.some(p=>p.sections.some(s=>s.feature===role)))continue;
  const destination=destinations[role]??home,title=requiredTitles[brief.language][role],used=new Set(destination.sections.map(s=>s.id));
  if(destination.sections.length>=30)throw TypeError('Too many required sections');
  destination.sections.push({title,heading:title,role,id:uniqueSlug(title,used,'required-'+role),body:[],items:[],layout:null,actions:[],goal:null,received:null,feature:role});
 }
 for(const [role,destination] of Object.entries(destinations))if(!destination.sections.some(s=>s.feature===role))throw TypeError('Invalid scenario architecture');
 if(pages.some(p=>!p.sections.length))throw TypeError('Empty flexible page');
 for(const p of pages)for(const s of p.sections){
  if(!bounded(s.title,120)||!bounded(s.heading,200)||!Array.isArray(s.body)||s.body.some(x=>!bounded(x,1000))||!Array.isArray(s.items)||s.items.some(x=>!bounded(x.title,160)||!bounded(x.body,600))||!Array.isArray(s.actions)||s.actions.some(x=>!bounded(x.label,70)||!bounded(x.target,120)))throw TypeError('Invalid flexible section');
 }
 return {mode:brief.mode,theme:brief.theme??null,pages};
}
export function flexiblePlanPages(model){return model.pages.map(p=>({path:p.path,title:p.title,sections:p.sections.map(s=>({kind:kinds[s.role]??'features',title:s.heading,...(s.body[0]?{body:s.body[0]}:{}),...(s.items.length?{items:s.items.map(i=>({title:i.title,body:i.body}))}:{})}))}))}
const anchor=(href,label,classes='')=>'<a'+(classes?' class="'+classes+'"':'')+' href="'+esc(href)+'">'+esc(label)+'</a>';
function safeModel(model){
 if(!model||!validTheme(model.theme)||!['pages','sections'].includes(model.mode)||!Array.isArray(model.pages)||!model.pages.length||model.pages.length>30||new Set(model.pages.map(p=>p.path)).size!==model.pages.length||!model.pages.some(p=>p.path==='index.html'))throw TypeError('Invalid flexible layout');
 for(const p of model.pages){if(typeof p.path!=='string'||! /^(?:[a-z0-9-]+)\.html$/.test(p.path)||!bounded(p.title,120)||!Array.isArray(p.sections)||!p.sections.length||p.sections.length>30||new Set(p.sections.map(s=>s.id)).size!==p.sections.length)throw TypeError('Invalid flexible page');
 for(const s of p.sections){if(!/^[a-z0-9-]+$/.test(s.id)||!bounded(s.title,120)||!bounded(s.heading,200)||!['custom',...Object.keys(roles)].includes(s.role)||!(s.feature===null||s.feature===marker[s.role])||!(s.layout===null||['split','grid','stack'].includes(s.layout))||!Array.isArray(s.body)||s.body.length>6||s.body.some(x=>!bounded(x,1000))||!Array.isArray(s.items)||s.items.length>24||s.items.some(i=>!bounded(i.title,160)||!bounded(i.body,600)||i.date!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(i.date))||!((s.goal===null||Number.isSafeInteger(s.goal)&&s.goal>0&&s.goal<=99999999)&&(s.received===null||Number.isSafeInteger(s.received)&&s.received>=0&&s.received<=99999999))||!Array.isArray(s.actions)||s.actions.length>3||s.actions.some(a=>!bounded(a.label,70)||!bounded(a.target,120)))throw TypeError('Invalid flexible section');}}
 return model
}
function actionPath(model,page,target){
 const key=fold(target),local=page.sections.find(s=>fold(s.title)===key||fold(s.heading)===key||s.id===slug(target)||s.role===roleOf(target)&&s.role!=='custom');
 if(local)return '#'+local.id;
 const other=model.pages.find(p=>fold(p.title)===key||p.path===slug(target)+'.html');if(other)return other.path;const role=roleOf(target),candidates=model.pages.filter(p=>role!=='custom'&&p.sections.some(s=>s.role===role));return candidates.length===1?candidates[0].path:null
}
export function renderFlexiblePage({name,language,model,path,presentation=resolveFlexiblePresentation('',{},model),creativeDirection=null}){
 safeModel(model);const p=model.pages.find(p=>p.path===path);if(!p||!Object.hasOwn(labels,language))throw TypeError('Invalid flexible page');
 const classesForPresentation=presentationClasses(presentation);
 const c=labels[language],isLanding=p.sections.some(s=>s.role==='hero'),single=model.mode==='sections';
 const nav=single?p.sections.map(s=>anchor('#'+s.id,s.title)).join(''):model.pages.map(x=>x.path===path?'<a href="'+esc(x.path)+'" aria-current="page">'+esc(x.title)+'</a>':anchor(x.path,x.title)).join('');
 const sections=p.sections.map((s,i)=>{
  const heading='section-'+i,kind=kinds[s.role]??'features',roleClass=s.role==='event'?'events':s.role;
  const classes='xs-brief-section xs-brief-'+roleClass+(s.layout&&s.role!=='gallery'?' xs-flex-'+s.layout:'');
  let body=s.body.map(v=>'<p>'+esc(v)+'</p>').join('');
  if(!body&&!s.items.length&&!['hero','gallery'].includes(s.role))body='<p>'+esc(marker[s.role]&&!s.feature?c.missing:c[s.role]??c.missing)+'</p>';
  const items=s.items.length?'<div class="xs-flex-cards">'+s.items.map(item=>['faq','event','mission'].includes(s.role)?'<details><summary>'+(item.date?'<span class="xs-brief-number">'+esc(item.date)+'</span>':'')+esc(item.title)+'</summary><p>'+esc(item.body)+'</p></details>':'<article class="item"><h3>'+esc(item.title)+'</h3><p>'+esc(item.body)+'</p></article>').join('')+'</div>':'';
  let actions=s.actions.map(a=>{const href=actionPath(model,p,a.target);return href?anchor(href,a.label,'xs-brief-button'):'<p>'+esc(a.label)+' · '+esc(c.missingTarget)+'</p>'}).filter(Boolean).join('');
  if(!s.actions.length&&s.role==='hero'){const suggested=creativeFlexibleAction(creativeDirection,model,p);if(suggested)actions=anchor(suggested.href,suggested.label,'xs-brief-button')}
  const supportCopy=structuredBriefCopy(language),contactTarget=p.sections.find(x=>x.feature==='contact'),showSupport=s.role==='support'&&contactTarget;
  const support=showSupport?'<p>'+esc(supportCopy.supportNote)+'</p>'+(s.goal!==null&&s.received!==null?'<p>'+esc(supportCopy.goal)+': €'+s.goal+' · '+esc(supportCopy.received)+': €'+s.received+'</p><meter min="0" max="'+s.goal+'" value="'+Math.min(s.goal,s.received)+'" aria-label="'+esc(supportCopy.goal)+'"></meter>':'<p>'+esc(supportCopy.noGoal)+'</p>')+'<p>'+esc(supportCopy.choose)+'</p><div class="xs-brief-amounts">'+[10,25,50,100].map(v=>'<a href="#'+s.id+'" class="xs-brief-button xs-brief-outline" data-xs-pledge="'+v+'">€'+v+'</a>').join('')+'<output data-xs-amount aria-live="polite"></output></div><a href="#'+contactTarget.id+'" class="xs-brief-button" data-xs-support="'+esc(supportCopy.supportMessage)+'">'+esc(supportCopy.support)+'</a>':'';
  const gallery=s.role==='gallery'?'<p class="xs-brief-gallery-empty">'+esc(c.gallery)+'</p><div class="xs-library-grid"></div>':'';
  const contact=s.feature==='contact'?'<form><p>'+esc(c.staticContact)+'</p><label>'+esc(c.name)+'<input name="name" required maxlength="100"></label><label>'+esc(c.email)+'<input name="email" type="email" required maxlength="254"></label><label>'+esc(c.message)+'<textarea name="message" required maxlength="2000"></textarea></label><button type="submit" disabled>'+esc(c.send)+'</button></form>':'';
  const art=s.role==='hero'?'<div class="xs-brief-art" aria-hidden="true"><span></span><span></span><span></span></div>':'';
  const content='<h2 id="'+heading+'">'+esc(s.heading)+'</h2>'+body+items+gallery+support+contact+(actions?'<div class="xs-brief-actions">'+actions+'</div>':'');
  return '<section id="'+s.id+'" class="'+classes+'" aria-labelledby="'+heading+'" data-section-kind="'+kind+'"'+(s.feature?' data-xs-feature="'+s.feature+'"':'')+'>'+(s.role==='hero'?'<div class="xs-flex-hero-copy">'+content+'</div>':content)+art+'</section>'
 }).join('');
 const localNav=single||p.sections.length<2?'':'<nav class="xs-flex-section-nav" aria-label="'+esc(p.title)+'">'+p.sections.map(s=>anchor('#'+s.id,s.title)).join('')+'</nav>';
 return '<!doctype html><html lang="'+language+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(p.path==='index.html'?name:p.title+' · '+name)+'</title><link rel="stylesheet" href="design.css"></head><body class="xs-structured-brief xs-flex-page '+classesForPresentation+(isLanding?' xs-flex-with-hero':'')+'" data-xs-brief data-xs-flex data-xs-close="'+esc(c.close)+'" data-xs-image="'+esc(c.image)+'"><header><strong>'+esc(name)+'</strong><details class="xs-brief-nav" open><summary>'+esc(c.menu)+'</summary><nav aria-label="'+esc(c.menu)+'">'+nav+'</nav></details></header><main><h1>'+esc(p.path==='index.html'?name:p.title)+'</h1>'+localNav+sections+'</main><footer><nav aria-label="'+esc(c.menu)+'">'+nav+'</nav><p>© '+new Date().getUTCFullYear()+' '+esc(name)+'. '+esc(c.rights)+'</p></footer><script src="xs-brief.js" defer></script></body></html>'
}
export const flexibleCss=String.raw`
.xs-structured-brief.xs-flex-page:not(.xs-flex-with-hero) main>h1{position:static;width:auto;height:auto;overflow:visible;clip-path:none;white-space:normal;max-width:1180px;padding:2.5rem clamp(1rem,5vw,5rem) 0;margin:auto;font:500 clamp(2.1rem,5vw,4rem)/1.1 Georgia,serif}
.xs-structured-brief .xs-flex-section-nav{max-width:1180px;margin:auto;display:flex;flex-wrap:wrap;gap:.8rem;padding:1rem clamp(1rem,5vw,5rem)}
.xs-flex-section-nav a{color:var(--accent);min-height:44px;display:inline-flex;align-items:center}
.xs-flex-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:1rem}.xs-flex-cards>article,.xs-flex-cards>details{padding:1.2rem;border:1px solid color-mix(in srgb,var(--accent) 45%,transparent);background:var(--surface);min-width:0}.xs-flex-cards summary{cursor:pointer;min-height:44px;font-weight:650}.xs-flex-cards p{margin:.5rem 0 0}.xs-flex-stack .xs-flex-cards{grid-template-columns:1fr}.xs-flex-split .xs-flex-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.xs-flex-grid .xs-flex-cards{grid-template-columns:repeat(3,minmax(0,1fr))}
.xs-structured-brief.xs-flex-page main>.xs-brief-about{display:block}.xs-structured-brief.xs-flex-page .xs-brief-about.xs-flex-split{display:grid;grid-template-columns:1fr 1fr}.xs-flex-page .xs-brief-about.xs-flex-split>h2{grid-column:1/-1}
@media(max-width:760px){.xs-flex-split .xs-flex-cards,.xs-flex-grid .xs-flex-cards,.xs-structured-brief.xs-flex-page .xs-brief-about.xs-flex-split{grid-template-columns:1fr}}
`;
