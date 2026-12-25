// V4: grounded business intent → typed, ordered visitor journey → actual
// generated routes and supported operations. The core plan remains reviewed;
// this compiler never invents prices, stock, dates, payments or credentials.
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {readSeo} from './seo.mjs';
import {pageRole} from './content-grounding.mjs';
import {pageWebsiteFeature} from './website-operations.mjs';
import {disabledWebsiteFeature,ordersAllowed} from './requirement-policy.mjs';
import {addStructuralPage} from './structural-edit.mjs';
import {siteArchitectureCss} from './site-architecture.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/gu,"'").trim().replace(/\s+/gu,' ');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unquote=v=>v.slice(1,-1).trim();
const q=String.raw`(?:"[^"\n]+"|“[^”\n]+”|«[^»\n]+»)`;
const actor=/^(?:(?:visitor journey|customer journey|rrjedha e vizitorit|rrjedha e klientit|parcours visiteur|parcours client)\s*:\s*)?(?:(?:the )?(?:visitors|customers|clients)\s+(?:should |must |can |will )?(?:first)?|(?:vizitor[eë]t|klient[eë]t)\s+(?:duhet t[eë] |mund t[eë] |do t[eë] )?(?:fillimisht(?:\s+(?:duhet t[eë]|mund t[eë]|do t[eë]))?)?|(?:les )?(?:visiteurs|clients)\s+(?:doivent |peuvent |vont )?(?:d['’]abord)?)\s+/iu;
const actorWithoutFirst=/^(?:(?:the )?(?:visitors|customers|clients)\s+(?:should |must |can |will )?|(?:vizitor[eë]t|klient[eë]t)\s+(?:duhet t[eë] |mund t[eë] |do t[eë] )?|(?:les )?(?:visiteurs|clients)\s+(?:doivent |peuvent |vont )?)/iu;
const quoteRE=new RegExp(q,'gu');
const routeSuffix=new RegExp(String.raw`\s+(?:on (?:the )?page|in (?:the )?page|n[eë] faqen|sur la page|dans la page)\s+(${q})\s*$`,'iu');
const transition=/\s*[,;]?\s+(?:(?:and )?then|after that|finally|(?:dhe )?pastaj|m[eë] pas|n[eë] fund|(?:et )?puis|ensuite|enfin)\s+/giu;
const copyLine=/^\s*[-*]?\s*(?:title|heading|description|text|body|copy|card|button|titulli|teksti|p[eë]rshkrimi|kart[eë]|buton|titre|texte|description|carte|bouton)\s*:/iu;
const actions={
 services:/^(?:browse (?:the )?services|view (?:the )?services|explore (?:the )?services|shohin sherbimet|shikojne sherbimet|njihen me sherbimet|consultent les services|consulter les services|decouvrent les services|decouvrir les services)$/u,
 catalogue:/^(?:browse (?:the )?(?:catalogue?|products|menu)|view (?:the )?(?:catalogue?|products|menu)|explore (?:the )?products|shohin (?:katalogun|produktet|menune)|shikojne (?:katalogun|produktet|menune)|(?:consultent|consulter) (?:le catalogue|les produits|le menu)|(?:decouvrent|decouvrir) (?:les produits|le catalogue))$/u,
 booking:/^(?:request (?:a |an )?(?:booking|reservation|appointment)|book (?:a |an )?(?:reservation|appointment)|make (?:a )?(?:booking |reservation )request|kerkojne (?:nje )?(?:rezervim|takim)|rezervojne (?:nje )?takim|dergojne (?:nje )?kerkese per rezervim|(?:demandent|demander|reservent|reserver) (?:une reservation|un rendez-vous)|(?:envoient|envoyer) une demande de reservation)$/u,
 contact:/^(?:send (?:a )?(?:contact )?message|contact (?:the )?owner|dergojne (?:nje )?mesazh(?: kontakti)?|kontaktojne pronarin|(?:envoient|envoyer) un message(?: de contact)?|(?:contactent|contacter) le proprietaire)$/u,
 order:/^(?:submit (?:an )?order request|send (?:an )?order request|request (?:an )?order|dergojne (?:nje )?kerkese per porosi|kerkojne (?:nje )?porosi|(?:envoient|envoyer) une demande de commande|(?:demandent|demander) une commande)$/u,
 gallery:/^(?:browse (?:the )?gallery|view (?:the )?gallery|explore (?:the )?gallery|shohin galerine|shikojne galerine|(?:consultent|consulter) la galerie|(?:decouvrent|decouvrir) la galerie)$/u
};
const spec={
 services:{roles:['services'],feature:null,effect:'information'},
 catalogue:{roles:['products','menu','tickets'],feature:'catalog',effect:'catalogue-review'},
 booking:{roles:['reservations','appointments'],feature:'booking',effect:'owner-confirmation'},
 contact:{roles:['contact'],feature:'contact',effect:'owner-inbox'},
 order:{roles:['products','menu','tickets'],feature:'catalog',effect:'stock-reservation'},
 gallery:{roles:['gallery'],feature:null,effect:'information'}
};
const words={
 en:{question:'Describe two to five ordered visitor actions (view services/products/gallery, request a reservation, send a message or submit an order request). Name an existing or intended page after an action if needed. No online payments are supported.',conflict:'The visitor journey conflicts with the declared pages, excluded functions, or navigation restrictions. Specify the intended scope.',ambiguous:'A page in the visitor journey is ambiguous. Use its exact unique title.',heading:'Visitor journey',step:'Step',next:'Next step',start:'Start the journey',services:['Services','Review service information. The owner supplies actual service details.'],catalogue:['Products','Review owner-managed catalogue items, prices and availability.'],booking:['Reservations','Request a reservation using the form on this page. The owner confirms an available time; capacity and opening hours must be configured.'],contact:['Contact','Use the contact form on this page. Messages are stored for the owner after approved publication.'],order:['Order requests','Review products and request an order. Stock is checked on the server. No online payment is taken; order requests must be enabled for publication.'],gallery:['Gallery','Review images approved by the owner. Photos must be supplied by the owner.']},
 sq:{question:'Përshkruaj dy deri në pesë veprime sipas radhës (shohin shërbimet/produktet/galerinë, kërkojnë rezervim, dërgojnë mesazh ose kërkesë për porosi). Përcakto emrin e faqes kur nevojitet. Nuk mbështeten pagesa online.',conflict:'Rrjedha e vizitorit bie në konflikt me faqet e përcaktuara, funksionet e përjashtuara ose kufizimet e navigimit. Sqaro kërkesën.',ambiguous:'Faqja e një hapi nuk është e qartë. Përdor titullin e saktë dhe unik.',heading:'Rrjedha e vizitorit',step:'Hapi',next:'Hapi i radhës',start:'Fillo rrugëtimin',services:['Shërbimet','Njihu me informacionin e shërbimeve. Hollësitë reale i plotëson pronari.'],catalogue:['Produktet','Shiko artikujt e katalogut, çmimet dhe disponueshmërinë e menaxhuar nga pronari.'],booking:['Rezervimet','Kërko rezervim me formularin në këtë faqe. Pronari konfirmon orën e disponueshme; kapaciteti dhe orari duhet të konfigurohen.'],contact:['Kontakt','Përdor formularin e kontaktit në këtë faqe. Mesazhet ruhen për pronarin pas publikimit të miratuar.'],order:['Kërkesa për porosi','Shiko produktet dhe kërko porosi. Stoku kontrollohet në server. Nuk merret pagesë online; kërkesat për porosi duhet të aktivizohen në publikim.'],gallery:['Galeria','Shiko imazhet e miratuara nga pronari. Fotot duhet të plotësohen nga pronari.']},
 fr:{question:'Décrivez deux à cinq actions ordonnées (consulter les services/produits/galerie, demander une réservation, envoyer un message ou une demande de commande). Indiquez la page si nécessaire. Aucun paiement en ligne.',conflict:'Le parcours contredit les pages déclarées, les exclusions ou les restrictions de navigation. Précisez le périmètre.',ambiguous:'La page d’une étape est ambiguë. Utilisez son titre exact et unique.',heading:'Parcours du visiteur',step:'Étape',next:'Étape suivante',start:'Commencer le parcours',services:['Services','Consultez les services. Le propriétaire fournit leurs détails réels.'],catalogue:['Produits','Consultez les articles, tarifs et disponibilités gérés par le propriétaire.'],booking:['Réservations','Demandez une réservation avec le formulaire de cette page. Le propriétaire confirme un créneau disponible ; capacité et horaires doivent être configurés.'],contact:['Contact','Utilisez le formulaire de cette page. Les messages sont conservés pour le propriétaire après publication approuvée.'],order:['Demandes de commande','Consultez les articles et demandez une commande. Le stock est vérifié sur le serveur. Aucun paiement en ligne ; les demandes doivent être activées à la publication.'],gallery:['Galerie','Consultez les images approuvées par le propriétaire. Les photos doivent être fournies par le propriétaire.']}
};
const fail=(lang,key='question')=>({questions:[words[lang][key]]});
export function parseBusinessIntent(prompt,language='en'){
 if(typeof prompt!=='string'||!words[language])throw TypeError('Invalid business request');
 const lines=prompt.split(/\r?\n/),matched=[];
 for(const [i,line] of lines.entries()){
  if(copyLine.test(line))continue;
  const masked=line.replace(quoteRE,m=>'X'.repeat(m.length)),stops=[...masked.matchAll(/[.!?]\s+/gu)];let start=0;
  for(const stop of [...stops,{index:line.length,0:''}]){
   const end=stop.index+(stop[0]?1:0),part=line.slice(start,end).trim();
   if((actor.test(part)||actorWithoutFirst.test(part))&&/\b(?:first|fillimisht|d['’]abord|then|pastaj|m[eë] pas|puis|ensuite|finally|n[eë] fund|enfin)\b/iu.test(part.replace(quoteRE,' ')))matched.push({line:part,i,start,end:stop.index+(stop[0]?.length??0)});
   start=stop.index+(stop[0]?.length??0);
  }
 }
 if(!matched.length)return {basePrompt:prompt,steps:[]};
 if(matched.length!==1)return fail(language);
 const {line,i,start:flowStart,end:flowEnd}=matched[0],raw=line.replace(actor.test(line)?actor:actorWithoutFirst,'').replace(/[.!?]$/u,'');
 // Preserve quotes and don't interpret reserved punctuation inside page titles.
 const masked=raw.replace(quoteRE,m=>'X'.repeat(m.length));const points=[...masked.matchAll(transition)];let start=0;const clauses=[];
 for(const point of points){clauses.push(raw.slice(start,point.index).trim().replace(/[,;]$/u,''));start=point.index+point[0].length;}
 clauses.push(raw.slice(start).trim());
 if(clauses.length<2||clauses.length>5)return fail(language);
 const steps=[];
 for(const clause of clauses){
  const suffix=routeSuffix.exec(clause),page=suffix?unquote(suffix[1]):null,text=fold(suffix?clause.slice(0,suffix.index):clause);
  if(page&&(!page.trim()||page.length>100||/[<>\u0000-\u001f]/u.test(page)))return fail(language);
  const action=Object.keys(actions).find(k=>actions[k].test(text.replace(/^(?:te|duhet te|mund te|should|must|can)\s+/u,'')));if(!action||steps.some(s=>s.action===action))return fail(language);
  steps.push({action,page,actor:'visitor',feature:spec[action].feature,effect:spec[action].effect});
 }
 const basePrompt=lines.map((l,n)=>n===i?(l.slice(0,flowStart)+l.slice(flowEnd)).trim():l).join('\n').trim();if(!basePrompt)return fail(language);
 return {version:1,basePrompt,steps};
}
const pathTitle=(files,path)=>{const seo=readSeo(files[path]);return seo.heading||seo.title||path};
const pathsOf=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort();
function matchingPages(files,raw){
 const key=fold(raw);
 return pathsOf(files).filter(p=>[p,posix.basename(p,'.html').replace(/[-_]/g,' '),pathTitle(files,p),...(p==='index.html'?['home','kreu','ballina','kryefaqja','accueil']:[])].some(n=>fold(n)===key));
}
function actionMatches(files,p,step){
 return step.feature?pageWebsiteFeature(p,files[p],step.feature)||spec[step.action].roles.includes(pageRole({path:p,title:pathTitle(files,p)})):spec[step.action].roles.includes(pageRole({path:p,title:pathTitle(files,p)}));
}
const id=(n,a)=>'xs-business-intent-'+(n+1)+'-'+a;
const canonicalLink=(from,to,anchor)=>from===to?'#'+anchor:posix.relative(posix.dirname(from),to)+'#'+anchor;
const blockedLinks=/\b(?:no (?:additional |extra )?(?:links|navigation|sections)|without (?:links|navigation|additional sections)|do not add (?:links|sections)|pa (?:lidhje|navigim|seksione shtese)|mos shto (?:lidhje|seksione)|vetem seksionet e kerkuara|sans (?:liens|navigation|sections supplementaires)|uniquement les sections demandees)\b/u;
export function validateBusinessIntentRequirements(intent,requirements,language){
 if(!intent.steps.length)return null;
 if(blockedLinks.test(fold(intent.basePrompt.split(/\r?\n/).filter(l=>!copyLine.test(l)).join('\n').replace(quoteRE,' '))))return fail(language,'conflict');
 for(const step of intent.steps){
  const needed=step.action==='order'?['catalog','orders']:step.feature?[step.feature]:step.action==='gallery'?['gallery']:[];
  if(needed.some(k=>requirements.disabled.includes(k)||requirements.excluded.includes(k)||requirements.informationalOnly.includes(k)))return fail(language,'conflict');
 }
 return null;
}
export function compileBusinessIntent(project,intent,requirements,language,{strictStructure=false}={}){
 if(!intent.steps.length||project.status!=='draft')return project;
 const w=words[language],files={...project.files},strict=!!requirements.pageList||strictStructure,steps=[];
 const conflict=validateBusinessIntentRequirements(intent,requirements,language);if(conflict)return conflict;
 for(const step of intent.steps){
  let matches=step.page?matchingPages(files,step.page):pathsOf(files).filter(p=>actionMatches(files,p,step));
  if(matches.length>1)return fail(language,'ambiguous');
  let path=matches[0];
  if(!path){
   if(strict)return fail(language,'conflict');
   // The title is explicitly supplied or is the direct localized name of the
   // requested action. It is not a fictional product, service, date or price.
   const title=step.page??w[step.action][0];
   try{path=addStructuralPage(files,{kind:'add-page',title,body:w[step.action][1]},language)}catch{return fail(language,'ambiguous')}
  }
  if(step.feature&&disabledWebsiteFeature(files[path],step.feature)||step.action==='order'&&!ordersAllowed(files))return fail(language,'conflict');
  steps.push({...step,path});
 }
 if(steps.some((s,i)=>i>0&&s.path===steps[i-1].path&&s.action===steps[i-1].action))return fail(language);
 const put=(path,markup)=>{const src=files[path];if(!src||src.split('</main>').length!==2||src.includes('id="xs-business-intent-start"')||src.includes('class="xs-business-intent"'))throw TypeError('Invalid business insertion');files[path]=src.replace('</main>',()=>markup+'</main>')};
 // Allow multiple nonduplicate steps on one page. No page is regenerated.
 try{
  const additions=new Map();
  for(const [i,s] of steps.entries()){
   const current=id(i,s.action),next=steps[i+1],currentHtml=files[s.path];
   const earlier=steps.slice(0,i).some(p=>p.path===s.path&&p.feature===s.feature);
   const feature=s.feature&&!pageWebsiteFeature(s.path,currentHtml,s.feature)&&!earlier?' data-xs-feature="'+s.feature+'"':'';
   const markup='<section id="'+current+'" class="xs-business-intent xs-journey xs-journey-action" aria-labelledby="'+current+'-heading" data-section-kind="features"'+feature+'><h2 id="'+current+'-heading">'+esc(w.step+' '+(i+1)+' · '+w[s.action][0])+'</h2><p>'+esc(w[s.action][1])+'</p>'+(next?'<a class="xs-journey-link" href="'+esc(canonicalLink(s.path,next.path,id(i+1,next.action)))+'">'+esc(w.next+': '+w[next.action][0])+'</a>':'')+'</section>';
   additions.set(s.path,(additions.get(s.path)??'')+markup);
  }
  if(steps[0].path!=='index.html'){
   const start='<section id="xs-business-intent-start" class="xs-journey xs-journey-action" aria-labelledby="xs-business-intent-start-heading" data-section-kind="features"><h2 id="xs-business-intent-start-heading">'+esc(w.heading)+'</h2><a class="xs-journey-link" href="'+esc(canonicalLink('index.html',steps[0].path,id(0,steps[0].action)))+'">'+esc(w.start)+'</a></section>';
   additions.set('index.html',start+(additions.get('index.html')??''));
  }
  for(const [path,html] of additions)put(path,html);
 }catch{return fail(language,'conflict')}
 // If the reviewed conventional page relied on its name instead of a marker,
 // the existing publication renderer already activates the same feature.
 for(const s of steps)if(s.feature&&!pageWebsiteFeature(s.path,files[s.path],s.feature))return fail(language,'conflict');
 if(!files['design.css'].includes('/* XSUS page graph composition.'))files['design.css']+=siteArchitectureCss;
 const base=validateProject(files),audit=auditGeneratedWebsite(files);if(!base.valid||!audit.valid)return fail(language,'conflict');
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {...project,files,manifest,validation:{valid:true,errors:[],technical:audit}};
}
// Reconstruct from source; never present a deleted/corrupted step as connected.
export function businessIntentAnalysis(files){
 const rows=[];
 for(const path of pathsOf(files)){
  const markup=files[path].replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
  for(const m of markup.matchAll(/<section id="xs-business-intent-([1-5])-([a-z]+)" class="xs-business-intent xs-journey xs-journey-action"[^>]*>[\s\S]*?<\/section>/g)){
   const action=m[2],number=Number(m[1]);if(!Object.hasOwn(spec,action))continue;
   const href=/<a class="xs-journey-link" href="([^"]+)"/.exec(m[0])?.[1]??null;
   const hash=href?.indexOf('#')??-1,next=hash>=0?{path:hash===0?path:posix.normalize(posix.join(posix.dirname(path),href.slice(0,hash))),anchor:href.slice(hash+1)}:null;
   rows.push({step:number,path,action,effect:spec[action].effect,next,...(spec[action].feature?{available:pageWebsiteFeature(path,files[path],spec[action].feature)&&(action!=='order'||ordersAllowed(files))}:{available:true})});
  }
 }
 if(!rows.length)return null;
 rows.sort((a,b)=>a.step-b.step);const entry=rows[0].path==='index.html'||files['index.html']?.includes('href="'+canonicalLink('index.html',rows[0].path,id(0,rows[0].action))+'"');const complete=!!entry&&rows.length>=2&&rows.length<=5&&rows.every((r,i)=>r.step===i+1&&r.available&&(i===rows.length-1?r.next===null:r.next?.path===rows[i+1].path&&r.next.anchor===id(i+1,rows[i+1].action)));
 return {version:1,complete,steps:rows.slice(0,5).map(({step,path,action,effect,available,next})=>({step,path,action,effect,available,next:next?.path??null}))};
}
