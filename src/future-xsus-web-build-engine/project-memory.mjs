import {normalizeGeneratedDashboards,generatedDashboardAnalysis} from './generated-dashboards.mjs';
import {normalizeGeneratedApis,generatedApiAnalysis} from './generated-apis.mjs';
import {normalizeScenarioStories,scenarioAnalysis} from './scenario-intelligence.mjs';
import {normalizeNamedArchitecture,verifyNamedArchitecture} from './named-architecture.mjs';
import {committedDevelopment,normalizeDevelopmentCommit} from './development-orchestrator.mjs';
import {integrationAnalysis} from './integration-memory.mjs';
import {normalizeEngineeringPlan} from './engineering-plan.mjs';
import {normalizeBusinessGoals,businessGoalAnalysis} from './business-intelligence.mjs';
import {analyzeDesignMemory} from './design-memory.mjs';
import {programEditKinds} from './program-edits.mjs';
import {programAnalysis} from './program-source.mjs';
import {businessIntentAnalysis} from './business-intent.mjs';
import {functionalComponentKinds} from './functional-component-edits.mjs';
import {componentKinds,componentState} from './component-synthesis.mjs';
import {filterEditKinds} from './filter-edits.mjs';
import {calculationAnalysis,calculationEditKinds} from './calculation-edits.mjs';
import {analyzeSourceDependencies} from './source-dependencies.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {createSourceEditor} from './source-editor.mjs';
import {validateAssistantFocus} from './assistant-edits.mjs';
import {readSeo} from './seo.mjs';
import {websiteFeatures} from './website-operations.mjs';
import {communityCapabilities} from './community-content.mjs';
import {disabledWebsiteFeature,ordersAllowed} from './requirement-policy.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {validateProject} from './quality.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const pathOk=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(html|css|js|mjs)$/.test(p);
const kinds=new Set([...programEditKinds,...functionalComponentKinds,...componentKinds,...calculationEditKinds,...filterEditKinds,'palette','accent','gallery','add-page','headline','text','title','legacy-title','card-text','card-title','card-style','add-card','section-text','section-style','add-section','rename-page','rename-section','move-section','section-layout','style','move-page','link-button','button-label','add-button','style-button','move-button','remove-button','menu-group','menu-rename','menu-ungroup','menu-compact','page-style','creative-redesign','visual-repair','replace-copy','move-card','remove-card','duplicate-card','add-paragraph','remove-section','repair-metadata','repair-link','repair-resource','repair-accessibility','repair-calculation-runtime','repair-calculation-program','repair-generated-code','add-calculator','add-filter-list','repair-filter-runtime','repair-table-sort-runtime']);
const keys=new Set(['contact','booking','catalog','orders','payments','gallery','announcements','ticketSales','pasta','pizza','desserts']);
const clean=s=>String(s??'').replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m])).replace(/[\u0000-\u001f]/g,' ').replace(/\s+/gu,' ').trim().slice(0,200);
const uniq=(v,max)=>[...new Set(v)].slice(0,max);
export function sourceDigest(files){
 const checked=createSourceEditor(files).snapshot().files;
 return hash(JSON.stringify(Object.keys(checked).sort().map(p=>[p,checked[p]])));
}
const checkedFocus=(files,focus)=>focus?validateAssistantFocus(files,focus):null;
export function requirementSummary(requirements,language){
 const list=v=>uniq((v??[]).filter(k=>keys.has(k)),keys.size);
 const names=(requirements.pageList?.names??[]).filter(n=>typeof n==='string').map(clean).filter(Boolean).slice(0,30);
 return {language,required:list(requirements.required),excluded:list(requirements.excluded),informationalOnly:list(requirements.informationalOnly),conditions:list(requirements.conditions),declaredPages:names,declaredCount:Number.isSafeInteger(requirements.pageList?.count)?requirements.pageList.count:null,...(requirements.businessGoals?.length?{businessGoals:normalizeBusinessGoals(requirements.businessGoals)}:{})};
}
const checkedEngineeringDigest=value=>{if(typeof value!=='string'||! /^[a-f0-9]{64}$/.test(value))throw Error('Invalid engineering digest');return value};
export function normalizeOrigin(origin){
 if(!origin||typeof origin!=='object'||!['en','sq','fr'].includes(origin.language)||!['required','excluded','informationalOnly','conditions'].every(k=>Array.isArray(origin[k])&&origin[k].length<=keys.size&&origin[k].every(x=>keys.has(x)))||!Array.isArray(origin.declaredPages)||origin.declaredPages.length>30||origin.declaredPages.some(x=>typeof x!=='string'||!x.trim()||x.length>200)||!(origin.declaredCount===null||Number.isSafeInteger(origin.declaredCount)&&origin.declaredCount>=1&&origin.declaredCount<=30))throw Error('Invalid project memory');
 return {language:origin.language,required:[...origin.required],excluded:[...origin.excluded],informationalOnly:[...origin.informationalOnly],conditions:[...origin.conditions],declaredPages:[...origin.declaredPages],declaredCount:origin.declaredCount,...(origin.businessGoals!==undefined?{businessGoals:normalizeBusinessGoals(origin.businessGoals)}:{}),...(origin.engineeringPlan!==undefined?{engineeringPlan:normalizeEngineeringPlan(origin.engineeringPlan),engineeringDigest:checkedEngineeringDigest(origin.engineeringDigest)}:{}),...(origin.namedArchitecture!==undefined?{namedArchitecture:normalizeNamedArchitecture(origin.namedArchitecture)}:{}),...(origin.scenarioStories!==undefined?{scenarioStories:normalizeScenarioStories(origin.scenarioStories)}:{}),...(origin.generatedApis!==undefined?{generatedApis:normalizeGeneratedApis(origin.generatedApis)}:{}),...(origin.generatedDashboards!==undefined?{generatedDashboards:normalizeGeneratedDashboards(origin.generatedDashboards)}:{})};
}
export function normalizeVersionContext(context,files){
 if(!context||typeof context!=='object'||!['generated','manual','targeted-edit','replacement-draft','restore'].includes(context.kind)||!Array.isArray(context.operations)||context.operations.length>8||context.operations.some(o=>!o||!kinds.has(o.kind)||o.path!==undefined&&(!pathOk(o.path)||!Object.hasOwn(files,o.path)))||!Array.isArray(context.changedPaths)||context.changedPaths.length>100||context.changedPaths.some(p=>!pathOk(p))||!(context.restoredFrom===null||Number.isSafeInteger(context.restoredFrom)&&context.restoredFrom>0))throw Error('Invalid project memory');
 return {kind:context.kind,focus:checkedFocus(files,context.focus),operations:context.operations.map(({kind,path})=>({kind,...(path?{path}:{})})),changedPaths:uniq(context.changedPaths,100),restoredFrom:context.restoredFrom,...(context.development?{development:normalizeDevelopmentCommit(context.development,files)}:{})};
}
export function versionContext(files,kind='manual',{focus=null,operations=[],changedPaths=[],restoredFrom=null}={}){
 return normalizeVersionContext({kind,focus,operations,changedPaths:changedPaths.slice(0,100),restoredFrom},files);
}
export function changedPaths(before,after){return [...new Set([...Object.keys(before),...Object.keys(after)])].filter(p=>before[p]!==after[p]).sort().slice(0,100)}
const visibleMarkup=html=>html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
const heads=(html,tag)=>[...html.matchAll(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/'+tag+'>','gi'))].map(m=>clean(m[1].replace(/<[^>]*>/g,' '))).filter(Boolean);
// Inventory is derived from canonical source, not visitor records or prompt history.
export function componentAnalysis(files){
 const components=[];let total=0,complete=true;
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const state=componentState(files,path,{definitionOnly:true});if(!state.ok){complete=false;continue}
  // Retain canonical components with a missing known runtime/link so a linked
  // calculator's saved memory remains readable and the user can repair it.
  if(state.blocks.some(b=>b.sortable)&&!state.runtimeLinked)complete=false;
  for(const b of state.blocks){total++;if(components.length>=30){complete=false;continue}
   components.push({path,kind:b.kind,title:b.title,...(b.kind==='table'?{sortable:!!b.sortable,rows:b.rows.length,columns:b.columns.length}:b.kind==='faq'?{exclusive:!!b.exclusive,questions:b.items.length}:b.kind==='choice'?{options:b.items.length}:b.kind==='wizard'?{steps:b.steps.length}:b.kind==='configurator'?{options:b.configuration.options.length,min:b.configuration.min,max:b.configuration.max,currency:b.configuration.currency}:{})});
  }
 }
 return {version:1,total,complete,components};
}
export function analyzeProject(files){
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort((a,b)=>a==='index.html'?-1:b==='index.html'?1:a.localeCompare(b));
 const base=validateProject(files),audit=base.valid?auditGeneratedWebsite(files):null;
 let sections=0,cards=0,links=0;
 const summaries=paths.slice(0,100).map(path=>{
  const html=visibleMarkup(files[path]),main=/<main\b[^>]*>[\s\S]*?<\/main>/i.exec(html)?.[0]??'',seo=readSeo(html);
  const sectionHeads=heads(main,'h2'),cardHeads=heads(main,'h3'),sectionCount=[...main.matchAll(/<section\b/gi)].length,cardCount=[...main.matchAll(/<article\b/gi)].length,linkCount=[...html.matchAll(/<a\b/gi)].length;
  sections+=sectionCount;cards+=cardCount;links+=linkCount;
  return {path,title:clean(seo.heading||seo.title||path),sectionCount,cardCount,linkCount,sections:sectionHeads.slice(0,20),cards:cardHeads.slice(0,20),valid:audit?.pages.find(p=>p.path===path)?.issues.length===0};
 });
 const excluded=['contact','booking','catalog','orders'].filter(k=>paths.some(p=>disabledWebsiteFeature(files[p],k)));
 const businessFlow=businessIntentAnalysis(files),programs=programAnalysis(files),integrations=integrationAnalysis(files);
 return {...(businessFlow?{businessFlow}:{}),...(programs?{programs}:{}),...(integrations?{integrations}:{}),designMemory:analyzeDesignMemory(files),components:componentAnalysis(files),calculations:calculationAnalysis(files),dependencies:analyzeSourceDependencies(files).summary,pageCount:paths.length,sectionCount:sections,cardCount:cards,linkCount:links,pages:summaries,features:websiteFeatures(files),community:communityCapabilities(files),ordersAllowed:ordersAllowed(files),excluded,valid:base.valid&&audit?.valid===true,issueCount:base.errors.length+(audit?.errors.length??0),truncated:paths.length>100};
}
export function memoryView({id,revision,files,context=null,origin=null}){
 return {version:1,projectId:id,revision,focusManaged:context!==null,focus:context?.focus??null,lastChange:context?{kind:context.kind,operations:context.operations,changedPaths:context.changedPaths,restoredFrom:context.restoredFrom,...(context.development?{development:context.development}:{})}:null,origin,analysis:{...analyzeProject(files),...(origin?.businessGoals?{businessIntelligence:businessGoalAnalysis(files,origin.businessGoals)}:{}),...(origin?.engineeringPlan?{engineeringPlan:{...origin.engineeringPlan,sourceMatches:sourceDigest(files)===origin.engineeringDigest}}:{}),...(origin?.namedArchitecture?{namedArchitecture:{...origin.namedArchitecture,sourceMatches:verifyNamedArchitecture(files,origin.namedArchitecture)}}:{}),...(origin?.scenarioStories?{scenarioCoverage:scenarioAnalysis(files,origin.scenarioStories)}:{}),...(origin?.generatedApis?{generatedApis:generatedApiAnalysis(files,origin.generatedApis)}:{}),...(origin?.generatedDashboards?{generatedDashboards:generatedDashboardAnalysis(files,origin.generatedDashboards,origin.generatedApis??[])}:{})},publicAccess:false};
}
// Pending proposals belong to a user, project, exact revision and exact candidate.
// They are intentionally transient; only accepted version metadata persists on disk.
export function createProposalReceipts({clock=Date.now,max=100,ttlMs=15*60*1000}={}){
 if(typeof clock!=='function'||!Number.isInteger(max)||max<1||max>1000||!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>86400000)throw TypeError('Invalid proposal receipt configuration');
 const pending=new Map();
 function prune(){const now=clock();for(const [id,p] of pending)if(p.expiresAt<=now)pending.delete(id)}
 return Object.freeze({
 issue({owner,projectId,revision,before,result,quality,developmentCycle}){
  prune();if(!result||result.reviewRequired!==true||result.executable!==false||result.publicationAuthorized!==false||result.baseRevision!==revision||!['targeted-edit','replacement-draft'].includes(result.mode))throw Error('Invalid proposal');
  const files=createSourceEditor(result.files).snapshot().files,context=versionContext(files,result.mode,{focus:result.focus??null,operations:result.operations??[],changedPaths:changedPaths(before,files),restoredFrom:result.restoredFrom??null});
  while(pending.size>=max)pending.delete(pending.keys().next().value);
  if(developmentCycle&&(developmentCycle.projectId!==projectId||developmentCycle.sourceRevision!==revision||developmentCycle.candidateDigest!==sourceDigest(files)||developmentCycle.readyForBrowser!==quality?.staticPassed))throw Error('Invalid development cycle');
  const id=randomUUID();pending.set(id,{owner,projectId,revision,digest:sourceDigest(files),context,...(developmentCycle?{developmentCycle}:{}),expiresAt:clock()+ttlMs,...(quality?{quality:{ready:quality.staticPassed,paths:[...quality.pages],rendered:new Set(),receipt:null,comparison:quality.comparison==='saved-source'}}:{})});return id;
 },
 get(id,{owner,projectId,revision,files}){
  prune();const p=pending.get(id);if(!p||p.owner!==owner||p.projectId!==projectId||p.revision!==revision)throw Error('Proposal expired');
  if(sourceDigest(files)!==p.digest)throw Error('Proposal mismatch');
  return structuredClone(p.context);
 },
 qualityPreview(id,scope){
  this.get(id,scope);const p=pending.get(id);if(!p.quality?.ready)throw Error('Proposal quality blocked');
  return [...p.quality.paths];
 },
 requiresDesignComparison(id,scope){this.get(id,scope);return pending.get(id).quality?.comparison===true},
 markQualityRendered(id,scope,paths){
  this.get(id,scope);const q=pending.get(id).quality;if(!q?.ready||paths.some(path=>!q.paths.includes(path)))throw Error('Proposal quality blocked');
  for(const path of paths)q.rendered.add(path);
  if(q.rendered.size===q.paths.length&&!q.receipt)q.receipt=randomUUID();
  return q.receipt;
 },
 forSave(id,scope,qualityReceipt){
  const context=this.get(id,scope),q=pending.get(id).quality;
  if(q&&(!q.ready||!q.receipt||q.receipt!==qualityReceipt))throw Error('Proposal verification required');
  if(!q&&qualityReceipt!==undefined)throw Error('Proposal verification required');
  const development=pending.get(id).developmentCycle;
  return development?{...context,development:committedDevelopment(development,q.rendered.size)}:context;
 },
 match({owner,projectId,revision,files}){
  prune();const digest=sourceDigest(files),matches=[...pending.values()].filter(p=>p.owner===owner&&p.projectId===projectId&&p.revision===revision&&p.digest===digest);
  // Compatibility with old clients that accept by saving the exact proposal
  // bytes. Multiple distinct candidate contexts are never guessed.
  if(matches.some(p=>p.quality))throw Error('Proposal verification required');
  if(!matches.length||matches.some(p=>JSON.stringify(p.context)!==JSON.stringify(matches[0].context)))return null;return structuredClone(matches[0].context)
 },
 discard(id){pending.delete(id)},
 clearProject(owner,projectId){for(const [id,p] of pending)if(p.owner===owner&&p.projectId===projectId)pending.delete(id)}
 });
}
