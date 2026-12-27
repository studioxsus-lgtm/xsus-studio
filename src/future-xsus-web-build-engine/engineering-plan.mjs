// V9.2: a bounded, typed execution plan for the real source compilers.
// No prompt, record data, external URL, credentials or arbitrary code is stored.
import {schemaFingerprint,collectionSourceState} from './collection-source.mjs';
import {programOrder,readProgramPage} from './program-source.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
const stageNames=['site','calculators','filters','components','journey','programs','collections','operations'];
const routeOk=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p);
const titleOk=s=>typeof s==='string'&&s.trim().length>0&&s.length<=200&&!/[\u0000-\u001f]/u.test(s);
const int=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const distinct=a=>new Set(a).size===a.length;
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
export function topologicalOrder(nodes){
 if(!Array.isArray(nodes)||nodes.length>100||!distinct(nodes.map(n=>n.id))||nodes.some(n=>typeof n.id!=='string'||!Array.isArray(n.dependsOn)||!distinct(n.dependsOn)))throw Error('Invalid engineering graph');
 const pending=[...nodes],available=new Set(),out=[];
 while(pending.length){
  const i=pending.findIndex(n=>n.dependsOn.every(id=>available.has(id)));
  if(i<0)throw Error('Missing or cyclic engineering dependency');
  const [n]=pending.splice(i,1);out.push(n);available.add(n.id);
 }
 return out;
}
const question={en:'The requested project dependencies cannot be planned safely. Check missing or repeated tools, pages and linked collections.',sq:'Varësitë e projektit nuk mund të planifikohen në mënyrë të sigurt. Kontrollo mjetet, faqet dhe koleksionet e lidhura që mungojnë ose përsëriten.',fr:'Les dépendances du projet ne peuvent pas être planifiées en toute sécurité. Vérifiez les outils, pages et collections liés manquants ou répétés.'};
export const planningClarification=language=>({status:'clarification_required',questions:[question[language]],executable:false,publicationAuthorized:false});
export function createEngineeringPlan({language,pages,calculators=[],filters=[],components=[],journey=[],programs=[],collections=[],operations=[],resources=[],capabilities=[]}){
 if(!Object.hasOwn(question,language)||!Array.isArray(pages)||!pages.length||pages.length>100||pages.some(p=>!routeOk(p.path))||!distinct(pages.map(p=>p.path)))throw Error('Invalid engineering routes');
 const stages=[{id:'site',count:pages.length,dependsOn:[]}];
 // Each compiler transforms the previous immutable draft. The explicit chain
 // preserves section order and ensures the journey can create routes before
 // programs/collections attach to them.
 for(const [id,p] of Object.entries({calculators,filters,components,journey,programs,collections,operations}))if(p.length)stages.push({id,count:p.length,dependsOn:[stages.at(-1).id]});
 const tables=collections.map((p,i)=>({id:schemaFingerprint(p.schema),title:p.schema.title,target:p.page,index:i,dependsOn:[...new Set(p.schema.fields.filter(f=>f.type==='reference').map(f=>f.target))]}));
 const orderedTables=topologicalOrder(tables);
 const tools=programs.map((p,i)=>({id:'tool-'+(i+1),title:p.graph.title,target:p.page,dependsOn:[],outputOrder:programOrder(p.graph).map(n=>typeof n==='string'?n:n.key)}));
 for(const [i,p] of programs.entries())if(p.transfer){
  const matches=tools.filter(t=>fold(t.title)===fold(p.transfer.target));
  if(matches.length!==1||matches[0]===tools[i]||matches[0].dependsOn.length||programs[tools.indexOf(matches[0])].transfer)throw Error('Invalid cross-page transfer plan');
  matches[0].dependsOn.push(tools[i].id);
 }
 const orderedTools=topologicalOrder(tools);
 return {version:1,stages:topologicalOrder(stages),plannedPages:pages.map(p=>p.path),collections:orderedTables.map(({index,...row})=>row),programs:orderedTools,collectionOrder:orderedTables.map(r=>r.index),deferredResources:resources.length,deferredCapabilities:capabilities.length};
}
export function executeEngineeringPlan(plan,handlers){
 let project,completed=[];
 for(const node of topologicalOrder(plan.stages)){
  if(typeof handlers[node.id]!=='function')throw Error('Missing source compiler');
  project=handlers[node.id](project);
  if(project?.questions||project?.status!=='draft')return {project,completed};
  if(node.id==='site'&&plan.plannedPages.some(path=>!Object.hasOwn(project.files,path)))throw Error('A planned page is missing from source');
  completed.push(node.id);
 }
 return {project,completed};
}
export function completeEngineeringPlan(plan,completed,files){
 if(JSON.stringify(completed)!==JSON.stringify(plan.stages.map(n=>n.id)))throw Error('Incomplete engineering plan');
 const actualPages=Object.keys(files).filter(routeOk).sort();
 if(plan.plannedPages.some(p=>!actualPages.includes(p)))throw Error('A planned page disappeared');
 const {collectionOrder,...report}=plan;
 // Bind each planned item to its actual compiled route and verify the source
 // graph, never a count inferred from the request or the strategic response.
 const tables=report.collections.length?collectionSourceState(files):null;
 if(tables&&(!tables.ok||tables.records.length!==report.collections.length))throw Error('Collection plan not compiled');
 const collections=report.collections.map(row=>{
  const path=resolveAssistantPage(files,row.target),record=tables.records.find(r=>r.id===row.id&&r.path===path);
  if(!record||record.schema.title!==row.title)throw Error('Collection route mismatch');
  return {...row,path};
 });
 const records=report.programs.length?actualPages.flatMap(path=>readProgramPage(files,path).records.map(r=>({...r,path}))):[];
 if(records.length!==report.programs.length)throw Error('Program plan not compiled');
 const used=new Set(),bindings=new Map();
 const programs=report.programs.map(row=>{
  const path=resolveAssistantPage(files,row.target),record=records.find(r=>!used.has(r.id)&&r.path===path&&r.graph.title===row.title&&JSON.stringify(programOrder(r.graph).map(n=>n.key))===JSON.stringify(row.outputOrder));
  if(!record)throw Error('Program route mismatch');
  used.add(record.id);bindings.set(row.id,record);return {...row,path};
 });
 for(const row of programs){
  const graph=bindings.get(row.id).graph;
  if(row.dependsOn.length?graph.link?.direction!=='receive'||graph.link.peer!==bindings.get(row.dependsOn[0]).id:graph.link?.direction==='receive')throw Error('Program dependency mismatch');
 }
 return normalizeEngineeringPlan({...report,collections,programs,actualPages});
}
export function normalizeEngineeringPlan(raw){
 const fail=()=>{throw Error('Invalid engineering plan')};
 if(!raw||raw.version!==1||!Array.isArray(raw.stages)||raw.stages.length<1||raw.stages.length>8||!Array.isArray(raw.plannedPages)||!Array.isArray(raw.actualPages)||raw.plannedPages.length<1||raw.plannedPages.length>100||raw.actualPages.length>100||!raw.plannedPages.includes('index.html')||!distinct(raw.plannedPages)||!distinct(raw.actualPages)||raw.actualPages.some(p=>!routeOk(p))||raw.plannedPages.some(p=>!routeOk(p)||!raw.actualPages.includes(p))||!int(raw.deferredResources,30)||!int(raw.deferredCapabilities,9)||!Array.isArray(raw.collections)||raw.collections.length>4||!Array.isArray(raw.programs)||raw.programs.length>4)fail();
 const stages=raw.stages.map((s,i)=>{if(!s||!stageNames.includes(s.id)||!int(s.count,100)||s.count<1||!Array.isArray(s.dependsOn)||JSON.stringify(s.dependsOn)!==JSON.stringify(i?[raw.stages[i-1].id]:[])||i===0&&(s.id!=='site'||s.count!==raw.plannedPages.length)||i>0&&stageNames.indexOf(s.id)<=stageNames.indexOf(raw.stages[i-1].id))fail();return {id:s.id,count:s.count,dependsOn:[...s.dependsOn]}});
 const graph=(rows,pattern,outputs)=>rows.map(r=>{if(!r||!pattern.test(r.id)||!titleOk(r.title)||!titleOk(r.target)||!routeOk(r.path)||!raw.actualPages.includes(r.path)||!Array.isArray(r.dependsOn)||r.dependsOn.length>4||r.dependsOn.some(x=>typeof x!=='string'||!pattern.test(x))||outputs&&(!Array.isArray(r.outputOrder)||r.outputOrder.length<2||r.outputOrder.length>6||!distinct(r.outputOrder)||r.outputOrder.some(x=>typeof x!=='string'||!/^[a-z][a-z0-9_]{0,23}$/.test(x))))fail();return {id:r.id,title:r.title,target:r.target,dependsOn:[...r.dependsOn],...(outputs?{outputOrder:[...r.outputOrder]}:{}),path:r.path}});
 const collections=graph(raw.collections,/^[a-f0-9]{24}$/,false),programs=graph(raw.programs,/^tool-[1-4]$/,true);
 for(const rows of [collections,programs])if(JSON.stringify(topologicalOrder(rows))!==JSON.stringify(rows))fail();
 if((stages.find(s=>s.id==='collections')?.count??0)!==collections.length||(stages.find(s=>s.id==='programs')?.count??0)!==programs.length)fail();
 return {version:1,stages,plannedPages:[...raw.plannedPages],collections,programs,deferredResources:raw.deferredResources,deferredCapabilities:raw.deferredCapabilities,actualPages:[...raw.actualPages]};
}
