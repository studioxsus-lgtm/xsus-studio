import {restoreComponentControls,controlRepairCodes} from './component-control-recovery.mjs';
import {assertComponentsPreserved} from './component-synthesis.mjs';
import {diagnoseGeneratedContracts,repairGeneratedContracts,generatedRepairCodes} from './generated-repair.mjs';
import {componentState,repairTableSortRuntime} from './component-synthesis.mjs';
import {tableSortScript} from './table-sort-runtime.mjs';
import {expectedFilterScript,filterSourceState,repairFilterRuntime,filterPaginationStyleState} from './filter-synthesis.mjs';
import {calculationEvidence,repairCalculationRuntime,recoverCalculationPrograms,assertCalculatorsPreserved} from './calculation-edits.mjs';
import {calculationRuntimeUpgrade,trustedCalculationRuntime} from './source-synthesis.mjs';
// Deterministic automatic repair, based only on the saved source and existing
// files. No user code is executed; no missing assets or business behavior are
// invented. A candidate is returned only after all blocking checks pass.
import {posix} from 'node:path';
import {Script} from 'node:vm';
import {createSourceEditor} from './source-editor.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite,balancedCss} from './quality-audit.mjs';
import {readSeo} from './seo.mjs';
import {websiteFeatures} from './website-operations.mjs';
import {communityCapabilities} from './community-content.mjs';
import {ordersAllowed} from './requirement-policy.mjs';
import {inspectPublicationSource} from './publication.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {validateAssistantFocus} from './assistant-edits.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/\s+/gu,' ');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=v=>String(v??'').replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const uniq=v=>[...new Set(v)];
const paths=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort();
const localPath=/^(?:\.\.\/|\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:html|css|js)$/i;
const localId=/^[a-zA-Z0-9_-]+$/;
const attribute=(tag,name)=>new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i').exec(tag);
const attr=(tag,name)=>{const a=attribute(tag,name);return a?decode(a[1]??a[2]):null};
const rawAttr=(tag,name)=>attribute(tag,name);
const tagPattern=/<[a-z][a-z0-9-]*(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
// Replace only bytes in an opening tag. Content within raw-text elements is
// masked at identical offsets so code and comments cannot become edit targets.
function markup(source){return source.replace(/<!--[\s\S]*?-->|<(script|style|template|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,(m,k)=>{if(!k)return ' '.repeat(m.length);const start=m.match(/^<[^>]*>/)?.[0]??'';const end=m.match(/<\/[^>]*>$/)?.[0]??'';return start+' '.repeat(m.length-start.length-end.length)+end})}
const tags=source=>[...markup(source).matchAll(tagPattern)].map(m=>({raw:m[0],index:m.index,name:/^<([\w-]+)/.exec(m[0])[1].toLowerCase()}));
const namedMeta=(tokens,name)=>tokens.filter(t=>t.name==='meta'&&attr(t.raw,'name')?.toLowerCase()===name);
const idsOf=source=>tags(source).map(t=>attr(t.raw,'id')).filter(v=>v!==null);
const titleOf=source=>readSeo(source).heading;
const signature=files=>JSON.stringify([websiteFeatures(files),communityCapabilities(files),ordersAllowed(files)]);
const hasActive=source=>tags(source).some(t=>['iframe','object','embed','base','svg'].includes(t.name)||/\son[a-z]+\s*=/i.test(t.raw)||['href','src','action','formaction'].some(a=>/^\s*javascript:/i.test(attr(t.raw,a)??'')));
const voidNames=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
function balancedHtml(source){const stack=[];for(const m of markup(source).matchAll(/<(\/?)([a-z][a-z0-9-]*)(?:[^<>"']|"[^"]*"|'[^']*')*>/gi)){const name=m[2].toLowerCase();if(m[1]){if(stack.pop()!==name)return false}else if(!voidNames.has(name)&&!m[0].endsWith('/>'))stack.push(name)}return stack.length===0}
function safeJs(source){try{new Script(source,{filename:'website-source.js'});return true}catch{return false}}
export function diagnoseWebsite(files){
 const validation=validateProject(files),technical=auditGeneratedWebsite(files),findings=new Map();
 const add=(path,code)=>findings.set(path+'\0'+code,{path,code});
 for(const e of validation.errors)add(e.path??'index.html',e.code);
 for(const e of technical.errors)add(e.path,e.code);
 for(const e of diagnoseGeneratedContracts(files))add(e.path,e.code);
 const filterStyle=filterPaginationStyleState(files);if(!filterStyle.ok)add('design.css',filterStyle.missing?'filter_pagination_style_missing':'filter_pagination_style_modified');
 for(const [path,source] of Object.entries(files)){
  if(path.endsWith('.css')&&!balancedCss(source))add(path,'invalid_css_structure');
  if(path.endsWith('.js')&&!safeJs(source))add(path,'invalid_script_syntax');
  if(!path.endsWith('.html'))continue;
  const tokens=tags(source),heads=tokens.filter(t=>t.name==='head'),meta=readSeo(source);
  if(heads.length!==1||!/<\/head>/i.test(markup(source)))add(path,'invalid_document_head');
  const enc=tokens.filter(t=>t.name==='meta'&&attr(t.raw,'charset')!==null);
  if(enc.length===0)add(path,'MISSING_CHARSET');
  else if(enc.length!==1||attr(enc[0].raw,'charset')?.toLowerCase()!=='utf-8')add(path,'invalid_charset');
  if(!meta.viewport)add(path,'invalid_viewport');
  if(meta.h1Count!==1)add(path,'invalid_heading');
  if(!meta.language)add(path,'invalid_language');
  if(hasActive(source))add(path,'ACTIVE_CONTENT_REVIEW');
  if(!balancedHtml(source))add(path,'invalid_html_structure');
  const calculation=calculationEvidence(files,path);if(calculation.total){if(!calculation.complete)add(path,'calculator_definition_invalid');if(!Object.hasOwn(files,'xs-calculation.js'))add(path,'calculator_runtime_missing');else if(calculation.records.some(r=>!trustedCalculationRuntime(files['xs-calculation.js'],r.formula)))add(path,'calculator_runtime_modified');else if(calculation.records.some(r=>!r.runtimeLinked))add(path,'calculator_reference_missing')}
  const filter=filterSourceState(files,path,{definitionOnly:true});if(filter.present){if(!filter.ok)add(path,'filter_definition_invalid');else if(!Object.hasOwn(files,'xs-filter.js'))add(path,'filter_runtime_missing');else if(files['xs-filter.js']!==expectedFilterScript(files))add(path,'filter_runtime_modified');else if(!filter.runtimeLinked)add(path,'filter_reference_missing')}
  const component=componentState(files,path,{definitionOnly:true});if(component.present){
   if(!component.ok)add(path,'component_definition_invalid');
   else if(component.blocks.some(b=>b.sortable)){
    if(!Object.hasOwn(files,'xs-table-sort.js'))add(path,'table_sort_runtime_missing');
    else if(files['xs-table-sort.js']!==tableSortScript)add(path,'table_sort_runtime_modified');
    else if(!component.runtimeLinked)add(path,'table_sort_reference_missing');
   }
  }
  const compatibility=inspectPublicationSource(files,path);if(!compatibility.ok)add(path,'publication_'+compatibility.reason);
  const ids=new Set(idsOf(source));
  for(const t of tokens){for(const key of ['aria-labelledby','aria-describedby','for']){const refs=attr(t.raw,key);if(refs&&refs.trim().split(/\s+/).some(v=>!ids.has(v)))add(path,'missing_accessibility_target')}}
 }
 return {method:'static',findings:[...findings.values()],valid:findings.size===0,executed:false};
}
function normalized(path,ref){const value=posix.normalize(posix.join(posix.dirname(path),ref));return value.startsWith('../')||value==='..'?null:value}
function existingTarget(files,path,ref){
 if(!localPath.test(ref))return null;
 const n=normalized(path,ref);if(n===null)return null;
 if(Object.hasOwn(files,n))return n;
 // Exact case-insensitive path, then exact filename (not fuzzy prediction).
 const keys=Object.keys(files),same=keys.filter(k=>k.toLowerCase()===n.toLowerCase());
 if(same.length===1)return same[0];
 const base=posix.basename(n).toLowerCase(),matches=keys.filter(k=>posix.basename(k).toLowerCase()===base);
 return matches.length===1?matches[0]:null;
}
function headingTarget(files,path,label){
 if(!label||label.length>160)return null;
 const found=paths(files).filter(p=>fold(titleOf(files[p]))===fold(label));
 return found.length===1?found[0]:null;
}
function existingFragment(source,fragment,label){
 const ids=idsOf(source);if(ids.filter(id=>id===fragment).length===1)return fragment;
 const same=ids.filter(id=>id.toLowerCase()===String(fragment).toLowerCase());
 if(same.length===1)return same[0];
 if(!label)return null;
 // Section names are evidence only when the exact label identifies a unique
 // actual section ID. Never synthesize a slug or insert a fake anchor.
 const candidates=[];
 for(const m of markup(source).matchAll(/<section\b[^>]*>(?:\s*<div\b[^>]*>)?\s*<h2\b[^>]*>([^<>]+)<\/h2>/gi)){
  const id=attr(m[0].match(/^<section\b[^>]*>/i)[0],'id');
  if(id&&localId.test(id)&&ids.filter(v=>v===id).length===1&&fold(decode(m[1]))===fold(label))candidates.push(id);
 }
 return candidates.length===1?candidates[0]:null;
}
function repairedHref(files,path,old,label){
 if(typeof old!=='string'||!old||old==='#'||/[:?%]/.test(old))return null;
 const parts=old.split('#');if(parts.length>2)return null;const [route,fragment]=parts;
 if(fragment!==undefined&&!localId.test(fragment))return null;
 if(route&&!localPath.test(route))return null;
 let target=route?existingTarget(files,path,route):path;
 if(route&&!target&&!fragment&&/\.html$/i.test(route)&&normalized(path,route)!==null)target=headingTarget(files,path,label);
 if(!target||!target.endsWith('.html'))return null;
 if(fragment!==undefined){
  const found=existingFragment(files[target],fragment,label);if(!found)return null;
  return (route?posix.relative(posix.dirname(path),target):'')+'#'+found;
 }
 return posix.relative(posix.dirname(path),target);
}
function repairedResource(files,path,old,ext){
 if(typeof old!=='string'||!localPath.test(old)||!old.toLowerCase().endsWith(ext))return null;
 const target=existingTarget(files,path,old);
 return target&&target.endsWith(ext)?posix.relative(posix.dirname(path),target):null;
}
function linkLabel(source,t){const m=/^\s*([^<>]+?)\s*<\/a>/i.exec(source.slice(t.index+t.raw.length));return m?decode(m[1]):null}
function replaceAttr(tag,name,value){const a=rawAttr(tag,name);if(!a)return tag;return tag.slice(0,a.index)+a[0].replace(/(?:"[^"]*"|'[^']*')$/,()=>'"'+esc(value)+'"')+tag.slice(a.index+a[0].length)}
const viewport='<meta name="viewport" content="width=device-width, initial-scale=1">';
function repairPage(files,path,language,changes){
 const source=files[path],tokens=tags(source),edits=[],ids=tokens.map(t=>attr(t.raw,'id')).filter(v=>v!==null),head=tokens.filter(t=>t.name==='head');
 const fix=(start,end,value,code)=>{if(source.slice(start,end)!==value){edits.push({start,end,value});changes.push({path,code})}};
 if(head.length===1&&/<\/head>/i.test(markup(source))){
  const h=head[0],inside=h.index+h.raw.length,add=[];
  const charsets=tokens.filter(t=>t.name==='meta'&&attr(t.raw,'charset')!==null);
  if(charsets.length===0)add.push(['<meta charset="utf-8">','MISSING_CHARSET']);
  const views=namedMeta(tokens,'viewport');
  if(!views.length)add.push([viewport,'MISSING_VIEWPORT']);
  else if(views.length===1&&!readSeo(source).viewport)fix(views[0].index,views[0].index+views[0].raw.length,viewport,'invalid_viewport');
  // Never replace an existing title. Only fill a genuinely absent title from
  // a single existing heading. No generated marketing or new business copy.
  if(!tokens.some(t=>t.name==='title')&&readSeo(source).h1Count===1){
   const heading=titleOf(source);if(heading&&heading.length<=120)add.push(['<title>'+esc(heading)+'</title>','MISSING_TITLE']);
  }
  if(add.length){edits.push({start:inside,end:inside,value:add.map(a=>a[0]).join('')});for(const [,code] of add)changes.push({path,code})}
 }
 const html=tokens.filter(t=>t.name==='html');
 if(html.length===1&&attr(html[0].raw,'lang')===null&&['en','sq','fr'].includes(language))fix(html[0].index,html[0].index+html[0].raw.length,html[0].raw.replace(/^<html\b/i,'<html lang="'+language+'"').replace(/\s+>$/,'>'),'MISSING_LANGUAGE');
 for(const t of tokens){
  let key=null,next=null,old,code;
  if(t.name==='a'){
   key='href';old=attr(t.raw,key);if(old&&old!=='#'&&!t.raw.includes('data-xs-')){
    const parts=old.split('#'),[route,fragment]=parts,target=route&&localPath.test(route)?normalized(path,route):!route?path:null;
    const valid=parts.length<=2&&target&&Object.hasOwn(files,target)&&target.endsWith('.html')&&(fragment===undefined||idsOf(files[target]).filter(x=>x===fragment).length===1);
    if(!valid||old.startsWith('./'))next=repairedHref(files,path,old,linkLabel(source,t));
   }code='repair-link';
  }else if(t.name==='link'&&attr(t.raw,'rel')==='stylesheet'||t.name==='script'){
   key=t.name==='link'?'href':'src';old=attr(t.raw,key);const target=old&&localPath.test(old)?normalized(path,old):null;
   if(old&&(!target||!Object.hasOwn(files,target)||old.startsWith('./')))next=repairedResource(files,path,old,t.name==='link'?'.css':'.js');
   code='repair-resource';
  }
  let updated=t.raw,applied=[];
  if(key&&next&&old!==next){updated=replaceAttr(updated,key,next);applied.push(code)}
  for(const name of ['aria-labelledby','aria-describedby','for']){const refs=attr(t.raw,name);if(!refs||!refs.trim())continue;const values=refs.trim().split(/\s+/),targets=values.map(id=>{if(ids.filter(x=>x===id).length===1)return id;const same=ids.filter(x=>x.toLowerCase()===id.toLowerCase());return same.length===1?same[0]:null});if(targets.every(Boolean)&&targets.some((v,i)=>v!==values[i])){updated=replaceAttr(updated,name,targets.join(' '));applied.push('repair-accessibility')}}
  if(updated!==t.raw){edits.push({start:t.index,end:t.index+t.raw.length,value:updated});for(const code of applied)changes.push({path,code})}
 }
 let result=source;
 for(const e of edits.sort((a,b)=>b.start-a.start||b.end-a.end))result=result.slice(0,e.start)+e.value+result.slice(e.end);
 return result;
}
function historyRecovery(original,history,before=diagnoseWebsite(original)){
 if(!history||!Number.isSafeInteger(history.revision)||history.revision<1||!history.files||!before.findings.some(f=>f.code==='calculator_definition_invalid')||!diagnoseWebsite(history.files).valid)return {files:{...original},changes:[]};
 return recoverCalculationPrograms(original,history.files);
}
export function assertRepairCalculationsPreserved(original,candidate,language,history,repairReport){
 const recovered=historyRecovery(original,history),advanced=repairGeneratedContracts(recovered.files,{history});
 if((recovered.changes.length||advanced.historyUsed)&&repairReport?.historyRevision!==history?.revision)throw TypeError('Invalid repair history');
 if((advanced.changes.length>0)!==(repairReport?.generatedRecovery===true))throw TypeError('Invalid generated repair evidence');
 assertCalculatorsPreserved(advanced.files,candidate,language,{repairRuntime:true});
}
// Independently reconstruct the verified derived controls before checking
// that the repaired candidate preserved every component definition.
export function assertRepairComponentsPreserved(original,candidate,language,report,operations){
 const restored=restoreComponentControls(original),expected=report?.fixes?.filter(f=>controlRepairCodes.includes(f.code))??[];
 if(expected.length&&JSON.stringify(expected)!==JSON.stringify(restored.changes))throw TypeError('Invalid generated control repair evidence');
 assertComponentsPreserved(expected.length?restored.files:original,candidate,language,{repairRuntime:report?.generatedRecovery===true||operations.some(o=>o.kind==='repair-table-sort-runtime')});
}
export function repairWebsite(input,{language='en',history}={}){
 const original=createSourceEditor(input).snapshot().files,before=diagnoseWebsite(original);
 if(before.valid)return {status:'clean',before,after:before,changes:[],files:original};
 const recovery=historyRecovery(original,history,before),advanced=repairGeneratedContracts(recovery.files,{history}),files={...advanced.files},changes=[...recovery.changes,...advanced.changes];
 const base={...files};
 // Compute candidates against the original immutable set; no guessing from
 // a newly altered page or ordering-dependent repair.
 for(const path of paths(base))files[path]=repairPage(base,path,language,changes);
 const priorStyle=history?.files?.['design.css'];
 const calculationChanges=repairCalculationRuntime(files),filterChanges=repairFilterRuntime(files,{history}),tableChanges=repairTableSortRuntime(files);
 changes.push(...calculationChanges,...filterChanges,...tableChanges);
 const filterHistory=Number.isSafeInteger(history?.revision)&&history.revision>=1&&filterChanges.some(c=>c.path==='design.css')&&files['design.css']===priorStyle;
 const candidate=createSourceEditor(files).snapshot().files,after=diagnoseWebsite(candidate);
 if(!changes.length||!after.valid||signature(original)!==signature(candidate))return {status:'unresolved',before,after,changes:[],files:original};
 return {status:'ready',before,after,changes,files:candidate,...(recovery.changes.length||advanced.historyUsed||filterHistory?{historyRevision:history.revision}:{}),...(advanced.changes.length?{generatedRecovery:true}:{}),...(calculationRuntimeUpgrade(original['xs-calculation.js'],candidate['xs-calculation.js'])?{runtimeUpgraded:true}:{})};
}
export function isRepairRequest(prompt){
 return /^(?:check and repair (?:website )?(?:errors|issues)|diagnose and repair (?:the )?website|repair (?:website )?(?:errors|issues)|kontrollo dhe riparo gabimet|kontrollo dhe rregullo gabimet|riparo gabimet(?: e website-it)?|v[eé]rifiez et r[eé]parez les erreurs|r[eé]parez les erreurs du site)[.!]?$/iu.test(prompt.trim());
}
const names={
 en:{table_controls_markup_invalid:'Sorting controls differ from the verified table definition',faq_controls_markup_invalid:'Accordion controls differ from the verified FAQ definition',configurator_controls_markup_invalid:'Generated configurator controls differ from the verified definition',wizard_controls_markup_invalid:'Generated guide controls differ from the verified definition',wizard_runtime_missing:"Reviewed guide script is missing",wizard_runtime_modified:"Modified guide script requires owner review",wizard_style_missing:"Reviewed guide styles are missing or modified",wizard_reference_missing:"Guide script link is missing",configurator_runtime_missing:"Reviewed configurator script is missing",configurator_runtime_modified:"Modified configurator script requires owner review",configurator_style_missing:"Reviewed configurator styles are missing or modified",configurator_reference_missing:"Configurator script link is missing",publication_unsafe_script:"Unreviewed script blocked; remove it explicitly",program_controls_markup_invalid:'Generated input or result markup differs from the verified definition',program_definition_invalid:"Generated program declaration is damaged; repair requires exact previous evidence",program_reference_invalid:"Generated program script link is missing or duplicated",program_runtime_missing:"Generated program JavaScript is missing",program_runtime_mismatch:"Generated program JavaScript differs from its verified declaration",program_style_reference_invalid:"Generated program stylesheet link is missing or duplicated",program_style_missing:"Known generated program stylesheet rules are missing",collection_definition_invalid:"Data collection contract is damaged; schema and records will not be guessed",blocked:'No changes were saved. These issues require review:',clean:'No repair needed',other:'Technical issue',component_definition_invalid:'Component structure is not canonical; review it manually',table_sort_runtime_missing:'Known table sorting script is missing',table_sort_runtime_modified:'Modified table sorting script requires owner review',table_sort_reference_missing:'Table sorting script reference is missing',filter_definition_invalid:'Filter list definition requires review',filter_runtime_missing:'Known filter script is missing',filter_runtime_modified:'Modified filter script requires owner review',filter_pagination_style_missing:'Reviewed pagination styles are missing',filter_pagination_style_modified:'Modified pagination styles require review',filter_reference_missing:'Filter runtime reference is missing',calculator_definition_invalid:'Calculator definition is incomplete; specify the exact formula manually',calculator_runtime_modified:'Modified calculator script requires owner review',calculator_runtime_missing:'Known calculator runtime is missing',calculator_reference_missing:'Calculator runtime reference is missing',invalid_script_syntax:'JavaScript syntax cannot be reconstructed safely',invalid_css_structure:'CSS structure needs manual review',invalid_html_structure:'HTML structure needs manual review',publication_unsupported_source:'Source is not supported by the publication engine',publication_unsafe_stylesheet:'Stylesheet requires security review',missing_link:'No unique existing page for the link',missing_fragment:'No unique existing section for the link',missing_stylesheet:'Stylesheet unavailable',missing_script:'Script unavailable',ACTIVE_CONTENT_REVIEW:'Unsupported active content requires review',duplicate_id:'Duplicate element ID requires review',missing_accessibility_target:'Accessibility reference requires review',MISSING_TARGET:'Missing or ambiguous target',UNSUPPORTED_REFERENCE:'Unsupported reference',unwired_control:'Control has no verified action'},
 sq:{table_controls_markup_invalid:'Kontrollet e renditjes nuk përputhen me tabelën e verifikuar',faq_controls_markup_invalid:'Kontrollet e FAQ nuk përputhen me grupin e verifikuar',configurator_controls_markup_invalid:'Kontrollet e konfiguruesit nuk përputhen me përkufizimin e verifikuar',wizard_controls_markup_invalid:'Kontrollet e udhëzuesit nuk përputhen me përkufizimin e verifikuar',wizard_runtime_missing:"Mungon skripti i verifikuar i udhëzuesit",wizard_runtime_modified:"Skripti i ndryshuar kërkon rishikim",wizard_style_missing:"Stilet e udhëzuesit mungojnë ose janë ndryshuar",wizard_reference_missing:"Mungon lidhja e skriptit të udhëzuesit",configurator_runtime_missing:"Mungon skripti i verifikuar i konfiguruesit",configurator_runtime_modified:"Skripti i ndryshuar kërkon rishikim",configurator_style_missing:"Stilet e konfiguruesit mungojnë ose janë ndryshuar",configurator_reference_missing:"Mungon lidhja e skriptit të konfiguruesit",publication_unsafe_script:"Skripti i pakontrolluar u bllokua; hiqe shprehimisht",program_controls_markup_invalid:'Fusha ose rezultati nuk përputhet me përkufizimin e verifikuar',program_definition_invalid:"Përkufizimi i programit është dëmtuar; kërkohet prova e versionit të mëparshëm",program_reference_invalid:"Lidhja me kodin e programit mungon ose është e dyfishtë",program_runtime_missing:"Mungon JavaScript-i i programit",program_runtime_mismatch:"JavaScript-i nuk përputhet me përkufizimin e verifikuar",program_style_reference_invalid:"Mungon ose është e dyfishtë lidhja me CSS e programit",program_style_missing:"Mungojnë rregullat e njohura CSS të programit",collection_definition_invalid:"Kontrata e koleksionit është dëmtuar; skema dhe regjistrat nuk do të hamendësohen",blocked:'Nuk u ruajt asnjë ndryshim. Këto gabime kërkojnë rishikim:',clean:'No repair needed',other:'Gabim teknik',component_definition_invalid:'Struktura e komponentit kërkon rishikim manual',table_sort_runtime_missing:'Mungon skripti i njohur i renditjes së tabelës',table_sort_runtime_modified:'Skripti i ndryshuar i tabelës kërkon rishikim nga pronari',table_sort_reference_missing:'Mungon lidhja me skriptin e renditjes',filter_definition_invalid:'Përkufizimi i listës me filtra kërkon rishikim',filter_runtime_missing:'Mungon skripti i njohur i filtrave',filter_runtime_modified:'Skripti i ndryshuar i filtrave kërkon rishikim',filter_pagination_style_missing:'Mungojnë stilet e verifikuara të faqosjes',filter_pagination_style_modified:'Stilet e ndryshuara të faqosjes kërkojnë rishikim',filter_reference_missing:'Mungon lidhja me skriptin e filtrave',calculator_definition_invalid:'Përkufizimi i kalkulatorit nuk është i plotë; duhet formula e saktë',calculator_runtime_modified:'Skripti i ndryshuar i kalkulatorit kërkon rishikim nga pronari',calculator_runtime_missing:'Mungon skripti i njohur i kalkulatorit',calculator_reference_missing:'Mungon lidhja me skriptin e kalkulatorit',invalid_script_syntax:'Sintaksa JavaScript kërkon riparim manual',invalid_css_structure:'Struktura CSS kërkon rishikim manual',invalid_html_structure:'Struktura HTML kërkon rishikim manual',publication_unsupported_source:'Kodi nuk mbështetet nga motori i publikimit',publication_unsafe_stylesheet:'CSS kërkon rishikim sigurie',missing_link:'Nuk ka faqe ekzistuese unike për lidhjen',missing_fragment:'Nuk ka seksion ekzistues unik për lidhjen',missing_stylesheet:'Skedari CSS mungon',missing_script:'Skripti mungon',ACTIVE_CONTENT_REVIEW:'Përmbajtja aktive kërkon rishikim',duplicate_id:'ID e përsëritur kërkon rishikim',missing_accessibility_target:'Referenca e aksesueshmërisë kërkon rishikim',MISSING_TARGET:'Destinacion i munguar ose i paqartë',UNSUPPORTED_REFERENCE:'Referencë e pambështetur',unwired_control:'Kontrolli nuk ka veprim të verifikuar'},
 fr:{table_controls_markup_invalid:'Les contrôles de tri diffèrent du tableau vérifié',faq_controls_markup_invalid:'Les contrôles du FAQ diffèrent du groupe vérifié',configurator_controls_markup_invalid:'Les contrôles du configurateur diffèrent de la définition vérifiée',wizard_controls_markup_invalid:'Les contrôles du guide diffèrent de la définition vérifiée',wizard_runtime_missing:"Script vérifié du guide manquant",wizard_runtime_modified:"Script du guide modifié à vérifier",wizard_style_missing:"Styles du guide manquants ou modifiés",wizard_reference_missing:"Lien du script du guide manquant",configurator_runtime_missing:"Script vérifié du configurateur manquant",configurator_runtime_modified:"Script du configurateur modifié à vérifier",configurator_style_missing:"Styles du configurateur manquants ou modifiés",configurator_reference_missing:"Lien du script du configurateur manquant",publication_unsafe_script:"Script non vérifié bloqué ; retirez-le explicitement",program_controls_markup_invalid:'Le champ ou le résultat diffère de la définition vérifiée',program_definition_invalid:"Déclaration du programme endommagée ; preuve de version précédente nécessaire",program_reference_invalid:"Référence du programme manquante ou dupliquée",program_runtime_missing:"JavaScript généré manquant",program_runtime_mismatch:"JavaScript différent de la déclaration vérifiée",program_style_reference_invalid:"Référence CSS du programme manquante ou dupliquée",program_style_missing:"Règles CSS générées manquantes",collection_definition_invalid:"Contrat de collection endommagé ; le schéma et les dossiers ne seront pas devinés",blocked:'Aucune modification enregistrée. Ces problèmes nécessitent une vérification :',clean:'No repair needed',other:'Problème technique',component_definition_invalid:'La structure du composant nécessite une vérification manuelle',table_sort_runtime_missing:'Script de tri connu manquant',table_sort_runtime_modified:'Le script de tri modifié nécessite une validation',table_sort_reference_missing:'Référence au script de tri manquante',filter_definition_invalid:'La définition de la liste filtrable doit être vérifiée',filter_runtime_missing:'Script de filtrage connu manquant',filter_runtime_modified:'Le script de filtrage modifié nécessite une validation',filter_pagination_style_missing:'Styles de pagination vérifiés manquants',filter_pagination_style_modified:'Styles de pagination modifiés à vérifier',filter_reference_missing:'Référence au script de filtrage manquante',calculator_definition_invalid:'Définition incomplète du calculateur ; précisez la formule',calculator_runtime_modified:'Le script modifié nécessite une validation du propriétaire',calculator_runtime_missing:'Script de calculateur connu manquant',calculator_reference_missing:'Référence au script du calculateur manquante',invalid_script_syntax:'Syntaxe JavaScript à vérifier manuellement',invalid_css_structure:'Structure CSS à vérifier manuellement',invalid_html_structure:'Structure HTML à vérifier manuellement',publication_unsupported_source:'Source non prise en charge par le moteur de publication',publication_unsafe_stylesheet:'Feuille CSS à vérifier pour la sécurité',missing_link:'Aucune page existante unique pour ce lien',missing_fragment:'Aucune section existante unique pour ce lien',missing_stylesheet:'Feuille CSS indisponible',missing_script:'Script indisponible',ACTIVE_CONTENT_REVIEW:'Contenu actif à vérifier',duplicate_id:'Identifiant dupliqué à vérifier',missing_accessibility_target:'Référence accessible à vérifier',MISSING_TARGET:'Destination manquante ou ambiguë',UNSUPPORTED_REFERENCE:'Référence non prise en charge',unwired_control:'Contrôle sans action vérifiée'}
};
export function prepareRepairProposal(files,language,focus,history){
 const result=repairWebsite(files,{language,history}),copy=names[language]??names.en;
 if(result.status==='clean')throw TypeError(copy.clean);
 if(result.status!=='ready'){
  const errors=result.after.findings.length?result.after.findings:result.before.findings;
  throw clarificationError([copy.blocked,...errors.slice(0,9).map(e=>e.path+': '+(copy[e.code]??copy.other+' ('+e.code+')'))]);
 }
 const operations=[];
 for(const kind of ['repair-generated-code','repair-metadata','repair-link','repair-resource','repair-accessibility','repair-calculation-program','repair-calculation-runtime','repair-filter-runtime','repair-table-sort-runtime']){
  const selected=result.changes.filter(x=>(generatedRepairCodes.includes(x.code)?'repair-generated-code':['repair-link','repair-resource','repair-accessibility','repair-calculation-program','repair-calculation-runtime','repair-filter-runtime','repair-table-sort-runtime'].includes(x.code)?x.code:'repair-metadata')===kind);
  if(selected.length){const changed=uniq(selected.map(x=>x.path));operations.push({kind,...(changed.length===1?{path:changed[0]}:{})})}
 }
 if(operations.length>8)throw clarificationError([copy.blocked]);
 let nextFocus=null;if(focus)try{nextFocus=validateAssistantFocus(result.files,focus)}catch{}
 return {files:result.files,operations,...(nextFocus?{focus:nextFocus}:{}),repairReport:{beforeCount:result.before.findings.length,afterCount:0,fixes:result.changes.slice(0,100),truncated:result.changes.length>100,method:'static',...(result.historyRevision?{historyRevision:result.historyRevision}:{}),...(result.generatedRecovery?{generatedRecovery:true}:{}),...(result.runtimeUpgraded?{runtimeUpgraded:true}:{})}};
}
