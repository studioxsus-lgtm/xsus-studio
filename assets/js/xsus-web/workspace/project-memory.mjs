import {checkedScenarioCoverage} from './scenario-coverage-view.mjs?v=155';
import {checkedNamedArchitecture} from './named-architecture-view.mjs?v=147';
import {checkedSavedDevelopment} from './development-cycle-view.mjs?v=161';
import {checkedIntegrationMemory} from './integration-memory-view.mjs?v=123';
import {checkedDecisionMemory,tierMatchesSummary} from './decision-memory-view.mjs?v=143';
import {validProgramInput} from './program-input-domain.mjs?v=120';
import {checkedEngineeringPlan} from './engineering-plan-view.mjs?v=119';
import {checkedBusinessIntelligence} from './business-intelligence-view.mjs?v=110';
import {checkedVisualSimilarity} from './visual-similarity-view.mjs?v=169';
import {checkedDesignMemory} from './design-memory-view.mjs?v=109';
import {programEditKinds} from './program-edit-contract.mjs?v=155';
import {checkedDependencies} from './source-dependencies.mjs?v=50';
const pathOk=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(html|css|js|mjs)$/.test(p);
const smallText=s=>typeof s==='string'&&s.length>0&&s.length<=200&&!/[\u0000-\u001f]/u.test(s);
const int=(n,max=1000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const keys=new Set(['contact','booking','catalog','orders','payments','gallery','announcements','ticketSales','pasta','pizza','desserts']);
const kinds=new Set([...programEditKinds,'add-calculator','calculation-formula','calculation-rule','calculation-input-label','calculation-add-input','calculation-remove-input','calculation-result-label','palette','accent','gallery','add-page','headline','text','title','legacy-title','card-text','card-title','card-style','add-card','section-text','section-style','add-section','rename-page','rename-section','move-section','section-layout','style','move-page','link-button','button-label','add-button','style-button','move-button','remove-button','menu-group','menu-rename','menu-ungroup','menu-compact','page-style','creative-redesign','visual-repair','replace-copy','move-card','remove-card','duplicate-card','add-paragraph','remove-section','repair-metadata','repair-link','repair-resource','repair-accessibility','repair-calculation-runtime','repair-calculation-program','repair-generated-code','repair-filter-runtime','repair-table-sort-runtime','add-filter-list','component-faq-mode','component-table-sort','component-table-add-row','component-table-remove-row','component-table-cell','component-faq-add','component-faq-answer','component-faq-remove','component-choice-add','component-choice-detail','component-choice-remove','component-wizard-option-add','component-wizard-option-remove','component-wizard-option-rename','component-wizard-step-add','component-wizard-step-remove','component-wizard-step-rename','component-wizard-step-move','component-configurator-base','component-configurator-price','component-configurator-add','component-configurator-remove','component-configurator-rename','component-configurator-limits','add-faq-component','add-table-component','add-contact-component','add-choice-component','add-wizard-component','add-configurator-component','filter-add-entry','filter-remove-entry','filter-edit-title','filter-edit-category','filter-edit-description','filter-rename-category','filter-pagination','filter-reorder-entry']);
const validList=a=>Array.isArray(a)&&a.length<=keys.size&&a.every(k=>keys.has(k));
const bools=(o,fields)=>o&&fields.every(k=>typeof o[k]==='boolean');
export function checkedProjectMemory(raw,{id,revision,files}){
 if(raw===undefined||raw===null)return null;
 const invalid=()=>{throw Error('Invalid project memory')};
 if(!raw||raw.version!==1||raw.projectId!==id||raw.revision!==revision||raw.publicAccess!==false||typeof raw.focusManaged!=='boolean')invalid();
 const f=raw.focus;if(f!==null&&(!f||!raw.focusManaged||Object.keys(f).length!==3||!['page','section','card','filter','faq','table','contact','choice','wizard','configurator'].includes(f.kind)||!pathOk(f.path)||!Object.hasOwn(files,f.path)||!f.path.endsWith('.html')||!smallText(f.name)))invalid();
 const c=raw.lastChange;
 if(c!==null&&(!c||!raw.focusManaged||!['generated','manual','targeted-edit','replacement-draft','restore'].includes(c.kind)||!Array.isArray(c.operations)||c.operations.length>8||c.operations.some(x=>!x||!kinds.has(x.kind)||x.path!==undefined&&(!pathOk(x.path)||!Object.hasOwn(files,x.path)))||!Array.isArray(c.changedPaths)||c.changedPaths.length>100||c.changedPaths.some(p=>!pathOk(p))||!(c.restoredFrom===null||int(c.restoredFrom)&&c.restoredFrom>0&&c.restoredFrom<revision)))invalid();
 if(c?.development)checkedSavedDevelopment(c.development,revision,files);
 const a=raw.analysis;
 if(!a||!int(a.pageCount,500)||!int(a.sectionCount)||!int(a.cardCount)||!int(a.linkCount)||!int(a.issueCount)||!Array.isArray(a.pages)||a.pages.length>100||a.pages.length!==Math.min(a.pageCount,100)||new Set(a.pages.map(p=>p.path)).size!==a.pages.length||a.pages.some(p=>!p||!pathOk(p.path)||!p.path.endsWith('.html')||!Object.hasOwn(files,p.path)||!smallText(p.title)||!int(p.sectionCount)||!int(p.cardCount)||!int(p.linkCount)||!Array.isArray(p.sections)||p.sections.length>20||p.sections.some(x=>!smallText(x))||!Array.isArray(p.cards)||p.cards.length>20||p.cards.some(x=>!smallText(x))||typeof p.valid!=='boolean')||!bools(a.features,['contact','booking','catalog'])||!bools(a.community,['events','support'])||typeof a.ordersAllowed!=='boolean'||typeof a.valid!=='boolean'||typeof a.truncated!=='boolean'||!validList(a.excluded))invalid();
 const o=raw.origin;if(o!==null&&(!o||!['en','sq','fr'].includes(o.language)||!['required','excluded','informationalOnly','conditions'].every(k=>validList(o[k]))||!Array.isArray(o.declaredPages)||o.declaredPages.length>30||o.declaredPages.some(x=>!smallText(x))||!(o.declaredCount===null||int(o.declaredCount,30)&&o.declaredCount>=1)))invalid();
 const dependencies=checkedDependencies(a.dependencies,files);
 const analysis={...a};const integrations=checkedIntegrationMemory(a.integrations,files);if(integrations)analysis.integrations=integrations;else delete analysis.integrations;const similarity=checkedVisualSimilarity(a.visualSimilarity);if(similarity)analysis.visualSimilarity=similarity;else delete analysis.visualSimilarity;const design=checkedDesignMemory(a.designMemory,files);if(design)analysis.designMemory=design;else delete analysis.designMemory;if(dependencies)analysis.dependencies=dependencies;else delete analysis.dependencies;
 const named=checkedNamedArchitecture(a.namedArchitecture,o,files);if(named)analysis.namedArchitecture=named;else delete analysis.namedArchitecture;
 const engineering=checkedEngineeringPlan(a.engineeringPlan,o,files);if(engineering)analysis.engineeringPlan=engineering;else delete analysis.engineeringPlan;
 const business=checkedBusinessIntelligence(a.businessIntelligence,o,a,files);if(business)analysis.businessIntelligence=business;else delete analysis.businessIntelligence;
 const flow=a.businessFlow;
 if(flow!==undefined){
  const effects={services:'information',catalogue:'catalogue-review',booking:'owner-confirmation',contact:'owner-inbox',order:'stock-reservation',gallery:'information'};
  if(!flow||flow.version!==1||typeof flow.complete!=='boolean'||!Array.isArray(flow.steps)||flow.steps.length<1||flow.steps.length>5||flow.steps.some(row=>!row||!int(row.step,5)||row.step<1||!pathOk(row.path)||!row.path.endsWith('.html')||!Object.hasOwn(files,row.path)||!Object.hasOwn(effects,row.action)||effects[row.action]!==row.effect||typeof row.available!=='boolean'||row.next!==null&&(!pathOk(row.next)||!row.next.endsWith('.html'))||!files[row.path].includes('id="xs-business-intent-'+row.step+'-'+row.action+'"')))invalid();
  if(flow.complete&&(flow.steps.length<2||flow.steps.some((r,i)=>r.step!==i+1||!r.available||r.next!==(flow.steps[i+1]?.path??null))))invalid();
  analysis.businessFlow={version:1,complete:flow.complete,steps:flow.steps.map(({step,path,action,effect,available,next})=>({step,path,action,effect,available,next}))};
 }
 const programs=a.programs;
 if(programs!==undefined){const key=k=>typeof k==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(k);
  if(!programs||programs.version!==1||!int(programs.total,400)||typeof programs.complete!=='boolean'||!Array.isArray(programs.programs)||programs.programs.length>Math.min(30,programs.total)||programs.complete&&programs.programs.length!==programs.total)invalid();
  for(const row of programs.programs){if(!row||!pathOk(row.path)||!Object.hasOwn(files,row.path)||!row.path.endsWith('.html')||typeof row.id!=='string'||!/^xs-program-[1-9][0-9]*$/.test(row.id)||!files[row.path].includes('id="'+row.id+'"')||!smallText(row.title)||row.layout!==undefined&&!['stack','columns','compact'].includes(row.layout)||!Array.isArray(row.inputs)||row.inputs.length<1||row.inputs.length>8||row.inputs.some(i=>!validProgramInput(i))||!Array.isArray(row.outputs)||row.outputs.length<2||row.outputs.length>6||[...row.inputs,...row.outputs].some(n=>!n||!key(n.key)||!smallText(n.label))||row.outputs.some(n=>!Array.isArray(n.dependsOn)||!n.dependsOn.length||n.dependsOn.length>12||n.dependsOn.some(k=>!key(k)||![...row.inputs,...row.outputs].some(x=>x.key===k))))invalid();}
  analysis.programs={version:1,total:programs.total,complete:programs.complete,programs:programs.programs.map(row=>({id:row.id,path:row.path,title:row.title,...(row.layout?{layout:row.layout}:{}),inputs:row.inputs.map(({key,label,domain})=>({key,label,...(domain?{domain:structuredClone(domain)}:{})})),outputs:row.outputs.map(({key,label,dependsOn})=>({key,label,dependsOn:[...dependsOn]}))}))};
 }
 const calc=a.calculations;if(calc!==undefined){const safeLabel=s=>smallText(s)&&s.length<=100&&!/[<>]/u.test(s);if(!calc||calc.version!==1||!int(calc.total)||typeof calc.complete!=='boolean'||!Array.isArray(calc.calculators)||calc.calculators.length>Math.min(calc.total,30)||calc.complete&&calc.calculators.length!==calc.total||calc.calculators.some(c=>!c||!pathOk(c.path)||!c.path.endsWith('.html')||!Object.hasOwn(files,c.path)||!safeLabel(c.title)||!safeLabel(c.result)||typeof c.runtimeLinked!=='boolean'||c.visibilityTarget!==undefined&&(!c.visibilityTarget||Object.keys(c.visibilityTarget).length!==2||!['faq','table'].includes(c.visibilityTarget.kind)||!smallText(c.visibilityTarget.title)||!a.components?.components?.some(row=>row.path===c.path&&row.kind===c.visibilityTarget.kind&&row.title===c.visibilityTarget.title))||typeof c.formula!=='string'||!c.formula.length||c.formula.length>3000||! /^[a-z0-9_+*/(). ,<>=! -]+$/.test(c.formula)||!Array.isArray(c.fields)||!c.fields.length||c.fields.length>12||new Set(c.fields.map(f=>f.key)).size!==c.fields.length||c.fields.some(f=>!f||typeof f.key!=='string'||! /^[a-z][a-z0-9_]{0,23}$/.test(f.key)||!safeLabel(f.label))))invalid();analysis.calculations={version:1,total:calc.total,complete:calc.complete,calculators:calc.calculators.map(({path,title,result,formula,runtimeLinked,visibilityTarget,fields})=>({path,title,result,formula,runtimeLinked,...(visibilityTarget?{visibilityTarget:{kind:visibilityTarget.kind,title:visibilityTarget.title}}:{}),fields:fields.map(({key,label})=>({key,label}))}))}}
 const components=a.components;
 if(components!==undefined){
  if(!components||components.version!==1||!int(components.total)||typeof components.complete!=='boolean'||!Array.isArray(components.components)||components.components.length>Math.min(components.total,30)||components.complete&&components.components.length!==components.total)invalid();
  const rows=[];const seen=new Set();
  for(const row of components.components){
   if(!row||!['faq','table','contact','choice','wizard','configurator'].includes(row.kind)||!smallText(row.title)||!pathOk(row.path)||!row.path.endsWith('.html')||!Object.hasOwn(files,row.path))invalid();
   const key=JSON.stringify([row.path,row.kind,row.title]);if(seen.has(key))invalid();seen.add(key);
   const item={path:row.path,kind:row.kind,title:row.title};
   if(row.kind==='table'){if(typeof row.sortable!=='boolean'||!int(row.rows,100)||!int(row.columns,100)||!row.rows||!row.columns)invalid();Object.assign(item,{sortable:row.sortable,rows:row.rows,columns:row.columns})}
   if(row.kind==='faq'){if(typeof row.exclusive!=='boolean'||!int(row.questions,100)||!row.questions)invalid();Object.assign(item,{exclusive:row.exclusive,questions:row.questions})}
   if(row.kind==='choice'){if(!int(row.options,6)||row.options<2)invalid();item.options=row.options}
   if(row.kind==='wizard'){if(!int(row.steps,5)||row.steps<2)invalid();item.steps=row.steps}
   if(row.kind==='configurator'){if(!int(row.options,8)||row.options<2||!int(row.min,8)||!int(row.max,8)||row.min>row.max||row.max<1||row.max>row.options||!['EUR','USD','GBP'].includes(row.currency))invalid();Object.assign(item,{options:row.options,min:row.min,max:row.max,currency:row.currency})}
   rows.push(item);
  }
  if(f&&['faq','table','contact','choice','wizard','configurator'].includes(f.kind)&&components.complete&&!rows.some(row=>row.kind===f.kind&&row.path===f.path&&row.title===f.name))invalid();
  analysis.components={version:1,total:components.total,complete:components.complete,components:rows};
 }
 const scenario=checkedScenarioCoverage(a.scenarioCoverage,o,analysis,files);if(scenario)analysis.scenarioCoverage=scenario;else delete analysis.scenarioCoverage;
 // Only the known contract is kept. No arbitrary server HTML is rendered.
 const decisionMemory=checkedDecisionMemory(raw.decisionMemory,revision,kinds);
 if(decisionMemory&&analysis.programs?.complete===true){
  const current=analysis.programs.programs.filter(p=>p.inputs.some(f=>f.domain)).map(({id,path,title,inputs})=>({id,path,title,inputs:inputs.filter(f=>f.domain)}));
  const checkpoints=decisionMemory.entries.at(-1).programs;
  if(JSON.stringify(current)!==JSON.stringify(checkpoints.map(({tierSchedule,tierRecallable,...p})=>p)))invalid();
  for(const p of checkpoints)if(p.tierSchedule&&!tierMatchesSummary(p.tierSchedule,analysis.programs.programs.find(x=>x.id===p.id&&x.path===p.path)))invalid();
 }
 return structuredClone({version:1,projectId:id,revision,focusManaged:raw.focusManaged,focus:f,lastChange:c,origin:o,analysis,...(decisionMemory?{decisionMemory}:{}),publicAccess:false});
}
