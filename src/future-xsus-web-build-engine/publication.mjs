import {generatedSearchScript} from './reviewed-search-runtime.mjs';
import {configuratorScript} from './configurator-component.mjs';
import {bookingAvailability,renderBookingCalendar,bookingCalendarCss,bookingCalendarScript} from './advanced-booking.mjs';
import {basketCss} from './advanced-basket.mjs';
import {selectDeliveryRuntimes,summarizeDeliveryOptimization} from './delivery-optimization.mjs';
import {collectionPageState,collectionSourceState,collectionForm} from './collection-source.mjs';
import {programState,programScript,programScriptV2,programScriptV3,hasNumericFunctions,hasTypedInputs} from './program-source.mjs';
import {transferScript} from './program-transfer.mjs';
import {transferScriptV2} from './typed-transfer-runtime.mjs';
import {wizardScript} from './wizard-component.mjs';
import {workflowLinks,businessWorkflowScript,businessWorkflowCss} from './business-workflow.mjs';
import {tableSortScript} from './table-sort-runtime.mjs';
import {componentState} from './component-synthesis.mjs';
import {filterScript,filterScriptV2,filterSourceState,expectedFilterScript} from './filter-synthesis.mjs';
import {createTransferBehaviorPlan,privateTransferScript,transferCaseCount} from './transfer-behavior.mjs';
import {createCalculationBehaviorPlan} from './calculation-behavior.mjs';
import {createInteractiveBehaviorPlan,privateInteractiveScript} from './filter-behavior.mjs';
import {calculationScript,calculationRuleScript,calculationMultiRuleScript,trustedCalculationRuntime,validCalculationProgram,programUsesFields,isConditionalProgram} from './source-synthesis.mjs';
import {publicationQualityCss,privateLayoutScript} from './publication-quality.mjs';
import {enhancePublishedAccessibility,publicationAccessibilityCss} from './publication-accessibility.mjs';
export {privateLayoutScript} from './publication-quality.mjs';
import {ordersAllowed} from './requirement-policy.mjs';
import {auditWebsitePage} from './quality-audit.mjs';
import {galleryScript,libraryArchiveGalleryScript,galleryViewerCss,premiumViewerCss} from './gallery-runtime.mjs';
import {snapshotCommunity,renderCommunity} from './community-content.mjs';
import {mkdir,readFile,open,rename,rm} from 'node:fs/promises';
import {join,resolve,posix} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {readSeo,suggestSeo,writeSeo,mobileCss} from './seo.mjs';
import {coverImageDimensions} from './embedded-image.mjs';
import {pageRole} from './content-grounding.mjs';
import {orderForm,orderScript,orderReceiptPage,orderErrorPage} from './order-form.mjs';
import {trustedTypefaceStylesheet} from './typeface-catalog.mjs';
import {websiteFeatures,hasWebsiteFeature,pageWebsiteFeature} from './website-operations.mjs';
import {structuredBriefScript} from './structured-brief.mjs';
import {defaultBookingSchedule,scheduleLabel} from './business-time.mjs';
import {catalogCss,catalogScript,readOnlyCatalog} from './catalog-presentation.mjs';
import {productDetailEntries,productDetailLinks,publicProductDetailPage} from './product-detail.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const hash=v=>createHash('sha256').update(v).digest('hex');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=v=>String(v??'').replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
export const defaultPublicOrigin='https://future-xsus-web-build-engine.onrender.com';
export function checkedPublicOrigin(value=defaultPublicOrigin){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw TypeError('Invalid publication origin');return u.origin}
const fail=(reason='unsupported_source')=>{const e=TypeError('Unsupported public source');e.reason=reason;throw e};
const tagSet=new Set('html head title body main header footer nav details summary strong section h1 h2 h3 h4 p div article figure figcaption ul ol li dl dt dd meter a label input select option output span em b i small hr br img table caption thead tbody tr th td button'.split(' '));
const voids=new Set(['input','hr','br','meta','link','img']);
const attributes=new Set('class id lang aria-label aria-labelledby aria-current aria-live aria-hidden data-section-kind data-xs-search data-xs-count data-xs-feature data-xs-disabled-features data-xs-brief data-xs-flex data-xs-close data-xs-image data-xs-pledge data-xs-amount data-xs-support data-xs-collection data-xs-program data-xs-program-empty data-xs-program-bad data-xs-program-input data-xs-program-output data-xs-calculator data-xs-number data-xs-calculation data-xs-filter data-xs-filter-query data-xs-filter-category data-xs-filter-count data-xs-filter-key data-xs-filter-page-size data-xs-filter-page-action data-xs-filter-page-status data-xs-component data-xs-sortable data-xs-sort-column data-xs-wizard-step data-xs-wizard-progress data-xs-wizard-summary data-xs-wizard-results data-xs-wizard-nav data-xs-config-base data-xs-config-currency data-xs-config-min data-xs-config-max data-xs-config-incomplete data-xs-config-option data-xs-config-count data-xs-config-total data-xs-config-reset aria-sort data-xs-empty data-xs-undefined open hidden type maxlength min max step value alt loading'.split(' '));
// Only reviewed generated markup is published. No arbitrary scripts, active forms,
// external resources, event attributes, user CSS URLs, SVG, iframes or raw HTML.
function safePage(source,path,files,id){
 if(typeof source!=='string'||source.length>250000)fail();
 const collectionState=collectionSourceState(files),onPage=collectionPageState(source);if(!collectionState.ok||!onPage.ok)fail('invalid_collection_source');
 const reviewedCollections=onPage.records.filter(r=>r.schema.access==='requests').map(({id,schema})=>({id,schema}));
 for(const r of onPage.records.filter(r=>r.schema.access==='private').sort((a,b)=>b.index-a.index))source=source.slice(0,r.index)+source.slice(r.index+r.block.length);
 const programs=programState(files,path);if(!programs.ok)fail('invalid_program');
 const programInputs=new Set(programs.records.flatMap(r=>r.block.match(/<input[^>]+>/g)??[])),typedPrograms=programs.records.some(r=>hasTypedInputs(r.graph)),extendedPrograms=programs.records.some(r=>hasNumericFunctions(r.graph));
 const typedSelectTags=new Set(programs.records.filter(r=>hasTypedInputs(r.graph)).flatMap(r=>r.block.match(/<(?:select|option)\b[^>]*>/g)??[]));
 const reviewedFilter=filterSourceState(files,path);if(!reviewedFilter.ok)fail('invalid_filter_list');
 const paginationButtons=new Set(reviewedFilter.blocks.filter(b=>b.pageSize!==undefined).flatMap(b=>b.html.match(/<button[^>]+>/g)??[]));
 const components=componentState(files,path);if(!components.ok)fail('invalid_component');const controlled=new Set();const choiceInputs=new Set(components.blocks.filter(b=>b.kind==='choice'||b.kind==='wizard').flatMap(b=>b.html.match(/<input[^>]+>/g)??[]));
 const configuratorInputs=new Set(components.blocks.filter(b=>b.kind==='configurator').flatMap(b=>b.html.match(/<input[^>]+>/g)??[]));
 const wizardButtons=new Set(components.blocks.filter(b=>b.kind==='wizard'||b.kind==='configurator').flatMap(b=>b.html.match(/<button[^>]+>/g)??[]));
 // Executable links must bind to an exact reviewed runtime and a real feature
 // on this page. Drafts may be saved, but unknown code must not silently be
 // discarded at release, leaving a non-functional published website.
 const scripts=new Map([
  ['xs-search.js',{allowed:source.includes('data-xs-search'),sources:[generatedSearchScript]}],
  ['xs-brief.js',{allowed:source.includes('data-xs-brief'),sources:[structuredBriefScript]}],
  ['xs-gallery.js',{allowed:/<section\b[^>]*class="xs-library-gallery(?: |")/.test(source),sources:[libraryArchiveGalleryScript,galleryScript]}],
  ['xs-calculation.js',{allowed:source.includes('data-xs-calculator="1"'),sources:[calculationScript,calculationRuleScript,calculationMultiRuleScript]}],
  ['xs-filter.js',{allowed:source.includes('data-xs-filter="1"'),sources:[expectedFilterScript(files)]}],
  ['xs-table-sort.js',{allowed:components.blocks.some(b=>b.sortable),sources:[tableSortScript]}],
  ['xs-wizard.js',{allowed:components.blocks.some(b=>b.kind==='wizard'),sources:[wizardScript]}],
  ['xs-configurator.js',{allowed:components.blocks.some(b=>b.kind==='configurator'),sources:[configuratorScript]}],
  ['xs-program.js',{allowed:programs.ok&&programs.total>0,sources:[files['xs-program.js']]}]
 ]);
 const seenScripts=new Set();
 const tokens=source.match(/<!doctype html>|<[^<>]*>|[^<>]+/gi);
 if(!tokens||tokens.join('')!==source)fail();
 let output='',skip=null,style='',lang='en',imageCount=0,calculation=null,calculationCount=0,calculationRules=false,multiRules=false,filterDepth=null,programDepth=null;const stack=[];
 for(const raw of tokens){
  if(!raw.startsWith('<')){if(skip==='script')fail('unsafe_script');if(!skip)output+=raw;continue}
  if(/^<!doctype html>$/i.test(raw)){if(output||skip)fail();output+='<!doctype html>';continue}
  const parsed=/^<(\/?)([a-z][a-z0-9-]*)([^<>]*)>$/i.exec(raw);if(!parsed)fail();
  const [,closing,tag0,rest]=parsed,tag=tag0.toLowerCase();
  if(skip){if(skip==='script'&&raw!=='</script>'||skip==='form'&&tag==='script')fail('unsafe_script');if(closing&&tag===skip){skip=null}continue}
  if(!closing&&tag==='script'){
   const src=/^<script src="([^"]+)" defer>$/.exec(raw)?.[1];
   const expected=src&&[...scripts].find(([name])=>src===posix.relative(posix.dirname(path),name));
   if(!expected||!expected[1].allowed||seenScripts.has(expected[0])||typeof files[expected[0]]!=='string'||!expected[1].sources.includes(files[expected[0]]))fail('unsafe_script');
   seenScripts.add(expected[0]);skip='script';continue
  }
  if(!closing&&tag==='form'){skip=tag;continue}
  if(closing){if(rest.trim()||stack.pop()!==tag)fail();if(calculation&&stack.length===calculation.depth){const fields=calculation.fields,program=calculation.program;if(!program||!fields.size||fields.size>12||!programUsesFields(program,[...fields]))fail('invalid_calculation');calculation=null}if(filterDepth!==null&&stack.length===filterDepth)filterDepth=null;if(programDepth!==null&&stack.length===programDepth)programDepth=null;output+='</'+tag+'>';continue}
  const attrs=Object.create(null);let rem=rest;
  while(rem.length){if(!rem.trim())break;const a=/^\s+([a-z][a-z0-9-]*)(?:="([^"]*)")?/i.exec(rem);if(!a||Object.hasOwn(attrs,a[1].toLowerCase()))fail();attrs[a[1].toLowerCase()]=a[2]??null;rem=rem.slice(a[0].length)}
  if(tag==='meta'){if(Object.keys(attrs).length===1&&attrs.charset==='utf-8')output+='<meta charset="utf-8">';else if(attrs.name==='viewport')output+='<meta name="viewport" content="width=device-width, initial-scale=1">';continue}
  if(tag==='link'){
   if(attrs.rel!=='stylesheet'||typeof attrs.href!=='string')fail();
   const target=posix.normalize(posix.join(posix.dirname(path),attrs.href));
   if(!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.css$/.test(target)||!Object.hasOwn(files,target))fail('missing_stylesheet');
   if(target==='xsus-typefaces.css'){const trusted=trustedTypefaceStylesheet(files[target]);if(!trusted)fail('unsafe_stylesheet');style+=trusted;continue}
   const css=files[target]?.replace(/\/\*[\s\S]*?\*\//g,'');if(typeof css!=='string'||css.length>250000||/[<\\]/.test(css)||/url\s*\(|@import|\/\*/i.test(css))fail('unsafe_stylesheet');style+=css;continue
  }
  if(!tagSet.has(tag))fail();
  if(tag==='button'&&!wizardButtons.has(raw)&&!paginationButtons.has(raw)&&(attrs.type!=='button'||! /^[0-4]$/.test(attrs['data-xs-sort-column']??'')||!stack.includes('th')||!stack.includes('table')))fail('invalid_component');
  if(tag==='html'){if(!['en','sq','fr'].includes(attrs.lang))fail();lang=attrs.lang}
  if(Object.hasOwn(attrs,'data-xs-filter')){if(tag!=='section'||attrs['data-xs-filter']!=='1'||filterDepth!==null)fail('invalid_filter_list');filterDepth=stack.length}
  if(Object.hasOwn(attrs,'data-xs-program')){if(tag!=='section'||programDepth!==null)fail('invalid_program');programDepth=stack.length}
  if(['select','option'].includes(tag)&&filterDepth===null&&!(programDepth!==null&&typedSelectTags.has(raw)))fail('invalid_filter_list');
  if(Object.hasOwn(attrs,'data-xs-calculator')){if(tag!=='section'||attrs['data-xs-calculator']!=='1'||calculation||++calculationCount>6)fail('invalid_calculation');calculation={depth:stack.length,fields:new Set(),program:null}}
  const choiceInput=tag==='input'&&attrs.type==='radio'&&choiceInputs.has(raw);
  if(tag==='input'&&attrs.type!=='search'&&!choiceInput&&!programInputs.has(raw)&&!configuratorInputs.has(raw)){const key=attrs['data-xs-number'];if(!calculation||attrs.type!=='number'||typeof key!=='string'||!/^[a-z][a-z0-9_]{0,23}$/.test(key)||attrs.step!=='any'||attrs.min!=='-1000000000000'||attrs.max!=='1000000000000'||calculation.fields.has(key))fail('invalid_calculation');calculation.fields.add(key)}
  else if(Object.hasOwn(attrs,'data-xs-number'))fail('invalid_calculation');
  if(Object.hasOwn(attrs,'data-xs-calculation')){let program;try{program=JSON.parse(decode(attrs['data-xs-calculation']))}catch{fail('invalid_calculation')}if(!calculation||calculation.program||tag!=='output'||!validCalculationProgram(program)||!['data-xs-empty','data-xs-undefined'].every(k=>typeof attrs[k]==='string'&&decode(attrs[k]).length>0&&decode(attrs[k]).length<=200))fail('invalid_calculation');calculation.program=program;if(isConditionalProgram(program)){if(!trustedCalculationRuntime(files['xs-calculation.js'],program))fail('invalid_calculation');if(program.show){if(controlled.has(program.show.id)||!components.blocks.some(b=>b.id===program.show.id&&b.kind===program.show.kind))fail('invalid_calculation');controlled.add(program.show.id)}calculationRules=true;if(program.version===2)multiRules=true}}
  else if(Object.hasOwn(attrs,'data-xs-empty')||Object.hasOwn(attrs,'data-xs-undefined'))fail('invalid_calculation');
  const dimensions=tag==='img'?coverImageDimensions(attrs.src):null;
  if(tag==='img'&&(!dimensions||typeof attrs.alt!=='string'||!decode(attrs.alt).trim()||attrs.alt.length>250))fail('invalid_image');
  let rendered='';
  for(const [key,val] of Object.entries(attrs)){
   if(key==='src'&&tag==='img'){rendered+=' src="'+val+'"';continue}
   if(tag==='img'&&['width','height','loading','decoding','fetchpriority'].includes(key))continue;
   if(key==='href'&&tag==='a'){
    if(typeof val==='string'&&/^#[a-zA-Z0-9_-]+$/.test(val)){
     if(!source.includes('id="'+val.slice(1)+'"'))fail('missing_link');rendered+=' href="'+val+'"';continue
    }
    const local=typeof val==='string'&&/^((?:\.\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html)(#[a-zA-Z0-9_-]+)?$/.exec(val);
    if(!local)fail('unsupported_link');
    const target=posix.normalize(posix.join(posix.dirname(path),local[1]));
    if(!Object.hasOwn(files,target)||local[2]&&!new RegExp('(?:^|\\s)id="'+local[2].slice(1)+'"').test(files[target]))fail('missing_link');
    rendered+=' href="/sites/'+id+'/'+target+(local[2]??'')+'"';continue
   }
   if(tag==='button'&&(wizardButtons.has(raw)||paginationButtons.has(raw))&&key==='disabled'&&val===null){rendered+=' disabled';continue}
   if(choiceInput&&(key==='name'||key==='checked')){rendered+=key==='checked'?' checked':' name="'+val+'"';continue}
   if(key==='name'&&tag==='details'&&/^xs-component-[1-9][0-9]?$/.test(val)){rendered+=' name="'+val+'"';continue}
   if(key==='scope'&&tag==='th'&&val==='col'){rendered+=' scope="col"';continue}
   if(!attributes.has(key))fail();
   if(val===null){if(!['open','hidden','data-xs-search','data-xs-count','data-xs-brief','data-xs-flex','data-xs-amount'].includes(key))fail();rendered+=' '+key;continue}
   rendered+=' '+key+'="'+esc(decode(val))+'"';
  }
  if(tag==='img'){const logo=(attrs.class??'').split(/\s+/).includes('xs-site-logo');const hero=!logo&&imageCount++===0&&path==='index.html';rendered+=' width="'+dimensions.width+'" height="'+dimensions.height+'" decoding="async" loading="'+(hero||logo?'eager':'lazy')+'"'+(hero?' fetchpriority="high"':'')}
  output+='<'+tag+rendered+'>';if(!voids.has(tag))stack.push(tag);
 }
 if(skip||stack.length||!output.includes('</head>')||!output.includes('</main>')||!output.includes('</body>'))fail();
 if(!style.includes('html{-webkit-text-size-adjust:100%'))style+=mobileCss;
 if(!style.includes('/* XSUS publication usability */'))style+=publicationQualityCss;
 style+=publicationAccessibilityCss;output=enhancePublishedAccessibility(output,lang);
 output=output.replace('</head>',()=>'<style>'+style+'\n.xsus-public-form{padding:1.5rem}.xsus-public-form label{display:block;margin:.75rem 0}.xsus-public-form input,.xsus-public-form textarea,.xsus-public-form select{display:block;max-width:100%;width:30rem;padding:.65rem;font:inherit}.xsus-public-form button{padding:.75rem 1.2rem;font:inherit;cursor:pointer}.xsus-public-form input[type=hidden]{display:none}.xsus-public-form select{min-height:44px}.xsus-public-form input[type=checkbox]{width:auto;display:inline-block;vertical-align:middle}.xsus-public-form label:has(>input[type=checkbox]){min-height:44px;display:flex;align-items:center;gap:.55rem;cursor:pointer}.xsus-public-form input[name^=qty-]{width:8rem;max-width:100%}.xsus-public-form output{font-weight:bold}</style>\n</head>');
 const existing=readSeo(source),suggested=suggestSeo(source);
 const metadata={title:existing.description&&existing.title?existing.title.slice(0,120):suggested.title,description:existing.description?existing.description.slice(0,250):suggested.description};
 if(metadata.title&&metadata.description)output=writeSeo(output,metadata);
 return {html:output,lang,...(reviewedCollections.length?{collections:reviewedCollections}:{}),...(calculationRules?{calculationRules:true}:{}),...(multiRules?{multiRules:true}:{}),...(typedPrograms?{typedPrograms:true}:{}),...(extendedPrograms?{extendedPrograms:true}:{})};
}
// Read-only compatibility check for the exact publication sanitizer. No
// release, records, public URL access or user script execution takes place.
export function inspectPublicationSource(files,path){
 try{safePage(files[path],path,files,'00000000-0000-4000-8000-000000000000');return {ok:true}}
 catch(e){return {ok:false,reason:typeof e?.reason==='string'?e.reason:'unsupported_source'}}
}
const words={
 en:['Contact us','Name','Email','Message','Send message','Request a reservation','Date and hour (UTC)','Guests','Send request','Request only; confirmation by the owner is required.','Catalogue','Stock','No items published yet.','Your request was received.','Back to website','Your name, email and request are shared with the website owner.'],
 sq:['Na kontakto','Emri','Email','Mesazhi','Dërgo mesazhin','Kërko rezervim','Data dhe ora (UTC)','Persona','Dërgo kërkesën','Vetëm kërkesë; duhet konfirmuar nga pronari.','Katalogu','Stoku','Nuk ka artikuj të publikuar.','Kërkesa u pranua.','Kthehu te website-i','Emri, emaili dhe kërkesa i dërgohen pronarit të website-it.'],
 fr:['Contactez-nous','Nom','E-mail','Message','Envoyer','Demander une réservation','Date et heure (UTC)','Personnes','Envoyer la demande','Demande uniquement ; confirmation du propriétaire requise.','Catalogue','Stock','Aucun article publié.','Votre demande a été reçue.','Retour au site','Votre nom, courriel et demande sont transmis au propriétaire du site.']
};
const searchScript="document.querySelectorAll('[data-xs-search]').forEach(i=>i.addEventListener('input',()=>{let n=0;for(const c of document.querySelectorAll('.item:not([data-catalog-card])')){c.hidden=!c.textContent.toLowerCase().includes(i.value.trim().toLowerCase());if(!c.hidden)n++}const o=document.querySelector('[data-xs-count]');if(o)o.textContent=String(n)}));";
export const publicCsp="default-src 'none'; script-src 'sha256-"+createHash('sha256').update(searchScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(bookingCalendarScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(orderScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(catalogScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(structuredBriefScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(galleryScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(calculationScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(calculationRuleScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(calculationMultiRuleScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(filterScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(filterScriptV2).digest('base64')+"' 'sha256-"+createHash('sha256').update(tableSortScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(wizardScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(configuratorScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(businessWorkflowScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(programScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(programScriptV2).digest('base64')+"' 'sha256-"+createHash('sha256').update(programScriptV3).digest('base64')+"' 'sha256-"+createHash('sha256').update(transferScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(transferScriptV2).digest('base64')+"'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-src 'none'; child-src 'none'; worker-src 'none'; media-src 'none'; manifest-src 'none'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; sandbox allow-forms allow-scripts";
function form(release,kind,w,lang,snapshot=null){
 const common='<input type="hidden" name="release" value="'+release.release+'"><input type="hidden" name="requestId" value="'+randomUUID()+'"><label>'+w[1]+'<input name="name" required maxlength="100"></label><label>'+w[2]+'<input name="email" type="email" required maxlength="254"></label>';
 const zone=release.bookingTimeZone??'UTC',hours=release.bookingSchedule??defaultBookingSchedule();
 const openWords={en:'Booking hours',sq:'Oraret e rezervimeve',fr:'Horaires de réservation'};
 const fields=kind==='contact'?'<label>'+w[3]+'<textarea name="message" maxlength="2000" required></textarea></label>':'<p>'+w[9]+'</p><p>'+openWords[lang]+' ('+esc(zone)+'): '+esc(scheduleLabel(hours,lang))+'</p>'+renderBookingCalendar(snapshot,lang)+'<label>'+w[6].replace('UTC',esc(zone))+'<input name="slot" type="datetime-local" step="3600" required></label><label>'+w[7]+'<input name="quantity" type="number" min="1" max="100" required></label>';
 return '<section class="xsus-public-form"><h2>'+w[kind==='contact'?0:5]+'</h2><form data-xs-workflow-form="'+kind+'" method="post" action="/sites/'+release.id+'/'+kind+'">'+common+fields+'<p>'+w[15]+'</p><button type="submit"'+(kind==='booking'&&snapshot?.stale?' disabled':'')+'>'+w[kind==='contact'?4:8]+'</button></form></section>';
}
export function publicPage(release,path,publicOrigin=defaultPublicOrigin,{cleanLinks=false,canonicalClean=false,liveCatalog=[],liveBooking=null,optimizeDelivery=true,onOptimization=null,detailLinks=true}={}){
 const page=release.pages[path];if(!Object.hasOwn(release.pages,path)||!page)throw Error('Not found');
 const w=words[page.lang],role=pageRole({path,title:''});let extra='',html=renderCommunity(page.html,release,path,page.lang);
 const catalogPage=pageWebsiteFeature(path,html,'catalog'),bookingPage=pageWebsiteFeature(path,html,'booking'),contactPage=pageWebsiteFeature(path,html,'contact');
 const hasCatalog=catalogPage&&release.features.catalog;
 function attach(feature,content,legacyRole){
  if(!content)return;
  if(hasWebsiteFeature(html,feature)){
   const re=new RegExp('(<section\\b[^>]*data-xs-feature="'+feature+'"[^>]*>[\\s\\S]*?)(<\\/section>)');
   html=html.replace(re,(_,start,end)=>start+content+end)
  }else if(legacyRole)extra+=content
 }
 if(release.features.contact)attach('contact',form(release,'contact',w,page.lang),contactPage);
 if(release.features.booking)attach('booking',form(release,'booking',w,page.lang,bookingPage?bookingAvailability(release,liveBooking):null),bookingPage);
 if(hasCatalog){const options=detailLinks?{detailHref:productDetailLinks(release)}:{};attach('catalog',release.features.orders===true?orderForm(release,page.lang,liveCatalog,options):readOnlyCatalog(release.catalog,page.lang,w[10],w[11],w[12],options),catalogPage);}
 for(const record of page.collections??[]){
  const anchor=new RegExp('(<section\\b[^>]*\\bid="xs-collection-'+record.id+'"[^>]*>[\\s\\S]*?)(<\\/section>)');
  html=html.replace(anchor,(_,start,end)=>start+collectionForm(record,release,page.lang,randomUUID())+end);
 }
 const workflow=html.includes('data-xs-component="wizard"')||(hasCatalog&&contactPage&&release.features.contact);
 if(workflow)extra+=workflowLinks(release,path,html,page.lang);
 const seo=readSeo(html),canonical=checkedPublicOrigin(publicOrigin)+(canonicalClean?(path==='index.html'?'/':'/'+path):'/sites/'+release.id+'/'+path);
 const immersiveGallery=/<body\b[^>]*class="[^"]*\bxs-v12-immersive\b[^"]*"/.test(html)&&/<figure\b[^>]*class="[^"]*\bxs-ai-stock\b[^"]*"/.test(html);
 const hasGallery=/<section\b[^>]*class="xs-library-gallery(?: |")/.test(html)||immersiveGallery;
 const meta='<link rel="canonical" href="'+esc(canonical)+'"><meta property="og:type" content="website"><meta property="og:url" content="'+esc(canonical)+'"><meta property="og:title" content="'+esc(seo.title)+'">'+(seo.description?'<meta property="og:description" content="'+esc(seo.description)+'">':'')+(typeof release.indexable==='boolean'?'<meta name="robots" content="'+(release.indexable?'index,follow':'noindex,follow')+'">':'');
 html=html.replace('</head>',()=>meta+(hasCatalog?'<style>'+catalogCss+(release.features.orders===true?basketCss:'')+'</style>':'')+(bookingPage&&release.features.booking?'<style>'+bookingCalendarCss+'</style>':'')+(hasGallery?'<style>'+galleryViewerCss+(immersiveGallery?premiumViewerCss:'')+'</style>':'')+(workflow?'<style>'+businessWorkflowCss+'</style>':'')+'</head>');
 if(bookingPage&&release.features.booking){for(const [before,after] of [['Online reservations are not active.','Reservations require confirmation.'],['Online appointment booking is not active.','Appointments require confirmation.'],['Rezervimet online nuk janë aktive.','Rezervimet kërkojnë konfirmim.'],['Rezervimet online të takimeve nuk janë aktive.','Takimet kërkojnë konfirmim.'],['La réservation en ligne n’est pas active.','Les réservations nécessitent une confirmation.'],['La réservation en ligne n’est pas active','Les réservations nécessitent une confirmation']])html=html.replaceAll(before,after)}
 if(release.features.orders===true){for(const [before,after] of [['Online orders and payments are not active.','Order requests are available in the catalogue. Online payments are not active.'],['Porositë dhe pagesat online nuk janë aktive.','Kërkesat për porosi janë të disponueshme në katalog. Pagesat online nuk janë aktive.'],['Les commandes et paiements en ligne ne sont pas actifs.','Les demandes de commande sont disponibles dans le catalogue. Les paiements en ligne ne sont pas actifs.']])html=html.replaceAll(before,after)}
 const fullMarkup=html.replace('</main>',()=>extra+'</main>');
 const delivery=selectDeliveryRuntimes(fullMarkup,{searchScript,orderScript,ordersEnabled:release.features.orders},optimizeDelivery);
 const rendered=fullMarkup.replace('</body>',()=>delivery.scripts+(hasCatalog?'<script>'+catalogScript+'</script>':'')+(html.includes('data-xs-brief')?'<script>'+structuredBriefScript+'</script>':'')+(bookingPage&&release.features.booking?'<script>'+bookingCalendarScript+'</script>':'')+(hasGallery?'<script>'+galleryScript+'</script>':'')+(html.includes('data-xs-calculator="1"')?'<script>'+(page.multiRules===true?calculationMultiRuleScript:page.calculationRules===true?calculationRuleScript:calculationScript)+'</script>':'')+(html.includes('data-xs-filter="1"')?'<script>'+(html.includes('data-xs-filter-page-size=')?filterScriptV2:filterScript)+'</script>':'')+(html.includes('data-xs-sortable="1"')?'<script>'+tableSortScript+'</script>':'')+(html.includes('data-xs-component="wizard"')?'<script>'+wizardScript+'</script>':'')+(html.includes('data-xs-component="configurator"')?'<script>'+configuratorScript+'</script>':'')+(workflow?'<script>'+businessWorkflowScript+'</script>':'')+(html.includes('data-xs-program=')?'<script>'+(page.extendedPrograms===true?programScriptV3:page.typedPrograms===true?programScriptV2:programScript)+'</script>':'')+(html.includes('class="xs-program-transfer"')?'<script>'+(page.typedPrograms===true?transferScriptV2:transferScript)+'</script>':'')+'</body>');
 const result=cleanLinks?cleanPublicLinks(rendered,release.id):rendered;
 if(onOptimization)onOptimization({path,afterBytes:Buffer.byteLength(result),savedBytes:delivery.savedBytes,removed:delivery.removed});
 return result;
}
// A srcdoc document inherits its parent's base URL; a bare fragment can otherwise
// load the authenticated portal into the iframe. Keep every click inside the reviewed
// snapshot. Cross-page navigation remains the private preview's page selector.
export const privateNavigationScript="document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a)return;e.preventDefault();const href=a.getAttribute('href');if(href?.startsWith('#')&&href.length>1&&!a.hasAttribute('data-xs-pledge')){const target=document.getElementById(href.slice(1));if(a.classList?.contains('xsus-skip-link')&&target?.tagName==='MAIN')target.focus?.({preventScroll:true});target?.scrollIntoView({block:'start'})}},true);document.addEventListener('auxclick',e=>{if(e.target.closest?.('a[href]'))e.preventDefault()},true);";
// Same reviewed renderer, with no public navigation, submissions or indexing.
// This script runs only in the sandboxed private preview. It reports geometry,
// never visitor data or source. The host verifies the exact iframe sender.

export function privatePublicationPage(release,path,publicOrigin,liveCatalog,behaviorPlan=null,liveBooking=null,transferPlan=null){
 const behaviorScript=behaviorPlan?privateInteractiveScript(behaviorPlan):null,transferQA=transferPlan?privateTransferScript(transferPlan,release.pages[path].typedPrograms===true):null;
 const prefix='/sites/'+release.id+'/';
 const csp=publicCsp.split(';').map(s=>s.trim()).filter(s=>!s.startsWith('frame-ancestors')&&!s.startsWith('sandbox')&&!s.startsWith('form-action')).map(s=>s.startsWith('script-src')?s+" 'sha256-"+createHash('sha256').update(privateNavigationScript).digest('base64')+"' 'sha256-"+createHash('sha256').update(privateLayoutScript).digest('base64')+"'"+(behaviorScript?" 'sha256-"+createHash('sha256').update(behaviorScript).digest('base64')+"'":'')+(transferQA?" 'sha256-"+createHash('sha256').update(transferQA).digest('base64')+"'":''):s).join('; ')+"; form-action 'none'";
 return publicPage({...release,indexable:false},path,publicOrigin,{liveCatalog,liveBooking,detailLinks:false})
  .replace(/<head(?: [^>]*)?>/,m=>m+'<meta http-equiv="Content-Security-Policy" content="'+csp+'"><meta name="xsus-viewport-reachability" content="1">'+(transferPlan?'<meta name="xsus-transfer-qa" content="1">':'')+(behaviorPlan?.summary.businessCases?'<meta name="xsus-business-cases" content="'+behaviorPlan.summary.businessCases+'">':'')+(behaviorPlan?.summary.collectionForms?'<meta name="xsus-collection-cases" content="'+behaviorPlan.summary.collectionCases+'">':'')+(behaviorPlan?.summary.programs?'<meta name="xsus-program-cases" content="'+behaviorPlan.summary.programCases+'">':'')+'<script>'+privateLayoutScript+'</script>')
  .replace(/\b(href|action)="([^"]+)"/g,(m,key,value)=>value.startsWith(prefix)?key+'="#"':m)
  .replace(/<img\b[^>]*>/gi,tag=>tag.replace('loading="lazy"','loading="eager"'))
  .replace(/<input type="hidden" name="release" value="[^"]+">/g,'')
  .replace(/<input type="hidden" name="requestId" value="[^"]+">/g,'')
  .replace(/<button type="submit">/g,'<button type="submit" disabled>')
  .replace('</body>',()=>'<script>'+privateNavigationScript+'</script>'+(behaviorScript?'<script>'+behaviorScript+'</script>':'')+(transferQA?'<script>'+transferQA+'</script>':'')+'</body>');
}
export function cleanPublicLinks(html,id){const prefix='/sites/'+id+'/';return html.replace(/\b(href|action)="([^"]+)"/g,(m,key,value)=>value.startsWith(prefix)?key+'="'+(value===prefix+'index.html'?'/':'/'+value.slice(prefix.length))+'"':m)}
export function publicSitemap(release,publicOrigin=defaultPublicOrigin,clean=false){
 if(release.indexable!==true||!release.published)throw Error('Not found');
 const origin=checkedPublicOrigin(publicOrigin);const lastmod=typeof release.publishedAt==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(release.publishedAt)?'<lastmod>'+esc(release.publishedAt)+'</lastmod>':'';
 return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Object.keys(release.pages).sort().map(path=>'<url><loc>'+esc(origin+(clean?(path==='index.html'?'/':'/'+path):'/sites/'+release.id+'/'+path))+'</loc>'+lastmod+'</url>').join('')+'</urlset>'
}
export function orderFailurePage(release,reason){const path=Object.keys(release.pages).find(p=>pageWebsiteFeature(p,release.pages[p].html,'catalog'))??'index.html';return orderErrorPage(release,path,reason)}
export function bookingFailurePage(release,reason){
 const path=Object.keys(release.pages).find(p=>pageWebsiteFeature(p,release.pages[p].html,'booking'))??'index.html',lang=release.pages[path].lang;
 const copies={en:['Reservation request not sent','Choose a future, unambiguous full hour within the indicated business hours.','Booking settings have changed. Please contact the owner or try again after the website is updated.'],sq:['Kërkesa për rezervim nuk u dërgua','Zgjidh një orë të plotë të ardhshme, pa paqartësi dhe brenda orarit të treguar të biznesit.','Cilësimet e rezervimit kanë ndryshuar. Kontakto pronarin ose riprovo pasi website-i të përditësohet.'],fr:['La demande de réservation n’a pas été envoyée','Choisissez une heure entière future, non ambiguë et comprise dans les horaires indiqués.','Les paramètres de réservation ont changé. Contactez le propriétaire ou réessayez après la mise à jour du site.']};
 const w=copies[lang];return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+w[0]+'</title><h1>'+w[0]+'</h1><p>'+(reason==='capacity'?({en:'Not enough places remain for this hour. Choose another available time.',sq:'Nuk kanë mbetur vende të mjaftueshme për këtë orë. Zgjidh një orë tjetër.',fr:'Il ne reste pas assez de places pour cette heure. Choisissez un autre créneau.'}[lang]):w[reason==='settings'?2:1])+'</p><a href="/sites/'+release.id+'/'+path+'">'+words[lang][14]+'</a></html>';
}
export function receiptPage(release,kind,order){
 if(kind==='order'){const path=Object.keys(release.pages).find(p=>pageWebsiteFeature(p,release.pages[p].html,'catalog'))??'index.html';return orderReceiptPage(release,order,path)}
 const path=Object.keys(release.pages).find(p=>kind==='contact'?pageWebsiteFeature(p,release.pages[p].html,'contact'):(pageWebsiteFeature(p,release.pages[p].html,'booking')))??'index.html';
 const w=words[release.pages[path].lang];return '<!doctype html><html lang="'+release.pages[path].lang+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+w[13]+'</title><h1>'+w[13]+'</h1>'+(kind==='booking'?'<p>'+w[9]+'</p>':'')+'<a href="/sites/'+release.id+'/'+path+'">'+w[14]+'</a></html>';
}
// One preparation path for both read-only preflight and the final atomic publication.
// It does not expose source, catalog contents, private records, tokens or a real release.
function preparePublication(owner,id,{files,sourceRevision,operations,expectedRelease,includeCatalog,includeOrders=false,indexable=false,mediaItems=[]},diagnostic=false){
 const pages=Object.create(null),paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),f=websiteFeatures(files);
 const features={contact:f.contact,booking:f.booking&&operations.capacity!==null,catalog:f.catalog&&includeCatalog,orders:f.catalog&&includeCatalog&&includeOrders&&ordersAllowed(files)};
 const report={projectId:id,publicAccess:false,sourceRevision,operationsRevision:operations.revision,expectedRelease,options:{includeCatalog,includeOrders,indexable},ready:false,pages:[],issues:[],warnings:[],features,catalogItems:0,catalogPhotos:0,publicHtmlBytes:null};
 const issue=(code,error)=>{if(!diagnostic)throw error;report.issues.push(code)};
 if(!paths.includes('index.html'))issue('missing_home',TypeError('Unsupported public source'));
 if(paths.length>100)issue('too_many_pages',TypeError('Unsupported public source'));
 for(const path of paths.slice(0,100)){
  try{
   const page=safePage(files[path],path,files,id);pages[path]=page;const meta=readSeo(page.html),saved=readSeo(files[path]);
   report.pages.push({path,ok:true,reason:null,metadata:!!meta.title&&!!meta.description,viewport:meta.viewport===true,metadataAdjusted:meta.title!==saved.title||meta.description!==saved.description||meta.viewport!==saved.viewport});
  }catch(e){if(!diagnostic)throw e;report.pages.push({path,ok:false,reason:e?.reason??'unsupported_source',metadata:false,viewport:false,metadataAdjusted:false})}
 }
 if(report.pages.some(p=>!p.ok))report.issues.push('page_validation_failed');
 if(report.pages.some(p=>p.ok&&(!p.metadata||!p.viewport)))report.warnings.push('metadata_or_viewport_missing');
 if(f.booking&&operations.capacity===null)report.warnings.push('booking_capacity_missing');
 if(includeCatalog&&!f.catalog)report.warnings.push('catalog_page_missing');
 if(includeOrders&&!ordersAllowed(files))issue('orders_excluded',TypeError('Order requests excluded'));
 if(includeOrders&&!f.catalog)issue('catalog_page_missing',TypeError('Invalid order publication'));
 if(includeOrders&&!includeCatalog)issue('orders_need_catalog',TypeError('Invalid indexing permission'));
 if(report.issues.length)return {data:null,report};
 let approvedCatalog=[];
 try{
  let imageBytes=0;approvedCatalog=features.catalog?operations.catalog.map(({id,name,description,priceMinor,currency,stock,category,photoId})=>{
   const item={...(includeOrders?{id}:{}),name,description,priceMinor,currency,stock};if(category)item.category=category;
   if(photoId){const photo=mediaItems.find(i=>i.id===photoId);if(!photo)throw Error('Catalog image not found');imageBytes+=photo.data.length;item.photoId=photoId;item.photo={data:photo.data,alt:photo.alt,width:photo.width,height:photo.height}}
   return item;
  }):[];if(imageBytes>780000)throw Error('Catalog image quota exceeded');
 }catch(e){issue(e?.message==='Catalog image not found'?'catalog_image_missing':'catalog_image_limit',e)}
 if(report.issues.length)return {data:null,report};
 report.catalogItems=approvedCatalog.length;report.catalogPhotos=approvedCatalog.filter(p=>p.photo).length;
 if(features.catalog&&!approvedCatalog.length)report.warnings.push('catalog_empty');
 const community=snapshotCommunity(files,operations);
 const data={owner,id,release:randomUUID(),published:true,indexable,publishedAt:new Date().toISOString(),sourceRevision,operationsRevision:operations.revision,bookingTimeZone:operations.bookingTimeZone??'UTC',bookingSchedule:operations.bookingSchedule??defaultBookingSchedule(),pages,features,catalog:approvedCatalog,...(community.events!==null||community.support!==null?{community}:{})};
 if(Buffer.byteLength(JSON.stringify({data,sha256:hash(JSON.stringify(data))}))>12000000)issue('publication_size_limit',Error('Publication quota exceeded'));
 if(report.issues.length)return {data:null,report};
 let total=0;const actualPages=Object.create(null),optimizationRows=[];
 for(const path of Object.keys(pages)){
  try{const rendered=publicPage(data,path,defaultPublicOrigin,{liveCatalog:operations.catalog,liveBooking:operations,onOptimization:row=>optimizationRows.push(row)});actualPages[path]=rendered;total+=Buffer.byteLength(rendered)}
  catch(e){if(!diagnostic)throw e;const row=report.pages.find(p=>p.path===path);row.ok=false;row.reason='public_render_failed'}
 }
 const details=productDetailEntries(data),auditFiles={...actualPages,...Object.fromEntries([...details.keys()].map(path=>[path,'']))};
 for(const [path,entry] of details){
  const row=report.pages.find(p=>p.path===entry.catalogPath);
  try{
   const rendered=publicProductDetailPage(data,path,defaultPublicOrigin,{entry,liveCatalog:operations.catalog});
   const audit=auditWebsitePage({...auditFiles,[path]:rendered},path,{rendered:true,sitePrefix:'/sites/'+id+'/'});
   if(audit.issues.length)throw Error('Invalid product detail page');
  }catch(e){if(!diagnostic)throw e;row.ok=false;row.reason='public_render_failed'}
 }
 for(const path of Object.keys(actualPages)){
  const row=report.pages.find(p=>p.path===path);
  try{
   const audit=auditWebsitePage(auditFiles,path,{rendered:true,sitePrefix:'/sites/'+id+'/'});
   row.technical=audit;
   if(audit.issues.length){row.ok=false;row.reason='technical_check_failed';if(!diagnostic)fail('technical_check_failed')}
  }catch(e){if(!diagnostic)throw e;row.ok=false;row.reason='public_render_failed'}
 }
 if(report.pages.some(p=>!p.ok))report.issues.push('page_validation_failed');
 if(report.issues.length)return {data:null,report};
 report.publicHtmlBytes=total;report.deliveryOptimization=summarizeDeliveryOptimization(optimizationRows,sourceRevision);report.ready=true;return {data,report};
}
// Candidate-only quality rendering. Use an empty operational snapshot, never
// the project's private contacts, reservations, catalog or donor records.
const proposalOperations=()=>({revision:0,capacity:null,catalog:[]});
function prepareProposalQuality(owner,id,files,revision){
 const operations=proposalOperations(),input={files,sourceRevision:revision,operations,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const {data,report}=preparePublication(owner,id,input,true);
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),issues=report.issues.map(code=>({code}));
 for(const row of report.pages)if(!row.ok)issues.push({path:row.path,code:row.reason??'unsupported_source'});
 if(report.ready)for(const path of paths){
  const summary=createInteractiveBehaviorPlan(files,path).summary;
  if(summary.sourceProblems)issues.push({path,code:'interactive_source_problem'});
  if(summary.inconclusive)issues.push({path,code:'calculator_behavior_inconclusive'});
 }
 const transferChecks=report.ready?paths.flatMap(path=>(createTransferBehaviorPlan(files,path)?.edges??[]).map(edge=>({path,target:edge.path,caseCount:transferCaseCount(edge)}))):[];
 return {data,operations,quality:{version:1,required:true,sourceRevision:revision,pages:paths,staticPassed:report.ready&&issues.length===0,issues:issues.slice(0,100),issueCount:issues.length,...(report.ready?{deliveryOptimization:report.deliveryOptimization}:{}),...(transferChecks.length?{transferChecks}:{})}};
}
export function proposalQualityPlan(owner,id,files,revision){return prepareProposalQuality(owner,id,files,revision).quality}
export function proposalQualityPreview(owner,id,files,revision,paths,publicOrigin){
 const {data,quality,operations}=prepareProposalQuality(owner,id,files,revision);
 if(!quality.staticPassed||!data)throw Error('Proposal quality blocked');
 if(!Array.isArray(paths)||!paths.length||paths.length>4||new Set(paths).size!==paths.length||paths.some(p=>!quality.pages.includes(p)))throw TypeError('Invalid proposal preview');
 const pages=paths.map(path=>{const behavior=createInteractiveBehaviorPlan(files,path),transfer=createTransferBehaviorPlan(files,path),html=privatePublicationPage(data,path,publicOrigin,operations.catalog,behavior,null,transfer);if(Buffer.byteLength(html)>2000000)throw Error('Publication quota exceeded');return {path,html,behavior:behavior.summary,...(transfer?{transfer}:{})}});
 if(pages.reduce((n,p)=>n+Buffer.byteLength(p.html),0)>8000000)throw Error('Publication quota exceeded');
 return {projectId:id,verificationMode:'proposal',publicAccess:false,submissionsEnabled:false,sourceRevision:revision,operationsRevision:0,expectedRelease:null,options:{includeCatalog:false,includeOrders:false,indexable:false},pages};
}
export function createPublications({directory,maxReadCacheBytes=4000000}){
 if(!Number.isSafeInteger(maxReadCacheBytes)||maxReadCacheBytes<0||maxReadCacheBytes>8000000)throw TypeError('Invalid publication cache limit');
 const root=resolve(directory),chains=new Map(),verifiedCache=new Map();let cacheBytes=0;
 const evict=id=>{const before=verifiedCache.get(id);if(before){cacheBytes-=before.bytes;verifiedCache.delete(id)}};
 function remember(id,digest,bytes,data){
  if(!data.published||!maxReadCacheBytes||bytes>maxReadCacheBytes)return data;
  while(verifiedCache.size>=4||cacheBytes+bytes>maxReadCacheBytes)evict(verifiedCache.keys().next().value);
  verifiedCache.set(id,{digest,bytes,data});cacheBytes+=bytes;return structuredClone(data)
 }
 function location(id){if(!uuid(id))throw TypeError('Invalid project ID');return join(root,id+'.json')}
 async function read(id){
  // Read and hash current disk bytes on every access. Never infer freshness
  // from timestamps or release IDs; caller identity is still checked below.
  let raw;try{raw=await readFile(location(id))}catch(e){evict(id);if(e.code==='ENOENT')return null;throw e}
  if(raw.length>12000000){evict(id);throw Error('Invalid publication')}
  const digest=maxReadCacheBytes&&raw.length<=maxReadCacheBytes?hash(raw):null,prior=verifiedCache.get(id);
  if(digest&&prior?.digest===digest){verifiedCache.delete(id);verifiedCache.set(id,prior);return structuredClone(prior.data)}
  evict(id);const {data,sha256}=JSON.parse(raw.toString('utf8'));
  if(!data||data.id!==id||hash(JSON.stringify(data))!==sha256)throw Error('Invalid publication');
  return digest?remember(id,digest,raw.length,data):data
 }
 function serial(id,fn){location(id);const work=(chains.get(id)??Promise.resolve()).then(fn),tail=work.catch(()=>{});chains.set(id,tail);void tail.finally(()=>{if(chains.get(id)===tail)chains.delete(id)});return work}
 async function write(id,data){await mkdir(root,{recursive:true,mode:0o700});const path=location(id),temp=path+'.'+randomUUID()+'.tmp',raw=JSON.stringify({data,sha256:hash(JSON.stringify(data))});if(Buffer.byteLength(raw)>12000000)throw Error('Publication quota exceeded');let h;try{h=await open(temp,'wx',0o600);await h.writeFile(raw);await h.sync();await h.close();h=null;await rename(temp,path);evict(id)}finally{await h?.close();await rm(temp,{force:true})}}
 const status=data=>data?{...(data.published&&data.verification?{verification:data.verification}:{}),published:data.published,sourceRevision:data.sourceRevision,operationsRevision:data.operationsRevision,path:'/sites/'+data.id+'/index.html',release:data.release,features:data.features,bookingTimeZone:data.bookingTimeZone??'UTC',bookingSchedule:data.bookingSchedule??defaultBookingSchedule(),indexable:data.indexable??null,sitemapPath:data.published&&data.indexable===true?'/sites/'+data.id+'/sitemap.xml':null}:{published:false,release:null,indexable:null,sitemapPath:null};
 return Object.freeze({
  async status(owner,id){const d=await read(id);if(d&&d.owner!==owner)throw Error('Not found');return status(d)},
  snapshotForOwner(owner,id){return serial(id,async()=>{const d=await read(id);if(d&&d.owner!==owner)throw Error('Not found');return d})},
  check(owner,id,{files,sourceRevision,operations,expectedRelease,includeCatalog,includeOrders=false,indexable=false,mediaItems=[]}){return serial(id,async()=>{
   if(typeof includeCatalog!=='boolean'||typeof indexable!=='boolean'||typeof includeOrders!=='boolean'||includeOrders&&!includeCatalog)throw TypeError('Invalid indexing permission');
   const prior=await read(id);if(prior&&prior.owner!==owner)throw Error('Not found');if((prior?.release??null)!==expectedRelease)throw Error('Revision conflict');
   return preparePublication(owner,id,{files,sourceRevision,operations,expectedRelease,includeCatalog,includeOrders,indexable,mediaItems},true).report
  })},
  preview(owner,id,{path,paths,publicOrigin,...input}){return serial(id,async()=>{
   if(typeof input.includeCatalog!=='boolean'||typeof input.indexable!=='boolean'||typeof input.includeOrders!=='boolean'||input.includeOrders&&!input.includeCatalog)throw TypeError('Invalid indexing permission');
   const prior=await read(id);if(prior&&prior.owner!==owner)throw Error('Not found');if((prior?.release??null)!==input.expectedRelease)throw Error('Revision conflict');
   const batch=Array.isArray(paths),requested=batch?paths:[path];
   if((batch&&path!==undefined)||!requested.length||requested.length>4||new Set(requested).size!==requested.length||requested.some(p=>typeof p!=='string'||!Object.hasOwn(input.files,p)||!p.endsWith('.html')))throw TypeError('Invalid publication preview');
   const {data}=preparePublication(owner,id,input);
   const pages=requested.map(path=>{const behavior=batch?createInteractiveBehaviorPlan(input.files,path,data,input.operations.catalog):null;const transfer=batch?createTransferBehaviorPlan(input.files,path):null;const html=privatePublicationPage(data,path,publicOrigin,input.operations.catalog,behavior,input.operations,transfer);if(Buffer.byteLength(html)>2000000)throw Error('Publication quota exceeded');return {path,html,...(behavior?{behavior:behavior.summary}:{}),...(transfer?{transfer}:{})}});
   if(pages.reduce((n,p)=>n+Buffer.byteLength(p.html),0)>8000000)throw Error('Publication quota exceeded');
   const common={projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:input.sourceRevision,operationsRevision:input.operations.revision,expectedRelease:input.expectedRelease,options:{includeCatalog:input.includeCatalog,includeOrders:input.includeOrders,indexable:input.indexable}};
   return batch?{...common,pages}:{...common,...pages[0]};
  })},
  publish(owner,id,{files,sourceRevision,operations,expectedRelease,includeCatalog,includeOrders=false,indexable=false,mediaItems=[],backendVerification,verificationRequired=false,smartPublishing}){return serial(id,async()=>{
   if(typeof indexable!=='boolean'||typeof includeOrders!=='boolean'||includeOrders&&!includeCatalog)throw TypeError('Invalid indexing permission');
   const prior=await read(id);if(prior&&prior.owner!==owner)throw Error('Not found');if((prior?.release??null)!==expectedRelease)throw Error('Revision conflict');
   // Source integrity is mandatory also for direct publication API clients.
   // The private preview remains available to diagnose missing runtime references.
   for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){if(createCalculationBehaviorPlan(files,path).summary.sourceProblems)fail('invalid_calculation_source')}
   const {data}=preparePublication(owner,id,{files,sourceRevision,operations,expectedRelease,includeCatalog,includeOrders,indexable,mediaItems});
   if(verificationRequired&&!backendVerification)throw Error('Backend publication verification failed');
   if(backendVerification){
    const q=backendVerification,collections=collectionSourceState(files),required=collections.total>0;
    if(q.projectId!==id||q.sourceRevision!==sourceRevision||q.mode!=='isolated-saved-source'||q.productionDataChanged!==false||q.externalRequests!==false||!collections.ok||q.collections!==collections.total||q.status!==(required?'passed':'not_applicable')||q.counts.failed!==0||q.counts.inconclusive!==0||required&&q.counts.passed<1)throw Error('Backend publication verification failed');
    data.verification={version:1,projectId:id,release:data.release,sourceRevision,operationsRevision:operations.revision,options:{includeCatalog,includeOrders,indexable},paths:Object.keys(data.pages).sort(),sourceDigest:hash(JSON.stringify(Object.keys(files).sort().map(p=>[p,files[p]]))),backend:{status:q.status,collections:q.collections,counts:q.counts},verifiedAt:new Date().toISOString()};
   }
   if(smartPublishing){
    if(!data.verification||smartPublishing.version!==1||!uuid(smartPublishing.intentId)||smartPublishing.sourceDigest!==data.verification.sourceDigest||smartPublishing.renderedPages!==data.verification.paths.length||smartPublishing.proof!=='server-preflight-and-preview')throw Error('Smart publication verification required');
    data.verification.smartPublishing={...smartPublishing};
   }
   await write(id,data);
   const persisted=await read(id);
   if(!persisted||persisted.release!==data.release||hash(JSON.stringify(persisted))!==hash(JSON.stringify(data)))throw Error('Publication verification failed');
   return status(persisted)
  })},
  unpublish(owner,id,expectedRelease){return serial(id,async()=>{const d=await read(id);if(!d||d.owner!==owner)throw Error('Not found');if(d.release!==expectedRelease)throw Error('Revision conflict');const {verification,...previous}=d;const next={...previous,release:randomUUID(),published:false,pages:{},catalog:[],...(d.community?{community:{events:null,support:null}}:{})};await write(id,next);return status(next)})},
  async get(id,expectedOwner){const d=await read(id);if(!d?.published||expectedOwner!==undefined&&d.owner!==expectedOwner)throw Error('Not found');return d},
  submit(id,input,work,expectedOwner){return serial(id,async()=>{const d=await read(id);if(!d?.published||expectedOwner!==undefined&&d.owner!==expectedOwner)throw Error('Not found');if(d.release!==input.release)throw Error('Revision conflict');if(!['contact','booking','order'].includes(input.kind)||!d.features[input.kind==='order'?'orders':input.kind]||!uuid(input.requestId))throw TypeError('Invalid visitor request');await work(d);return d})}
 });
}
