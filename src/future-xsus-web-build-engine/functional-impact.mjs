import {programState,readProgramPage} from './program-source.mjs';
import {programFields} from './source-synthesis.mjs';
import {collectionPageState} from './collection-source.mjs';
import {describeBusinessAdjustment} from './natural-rule-intent.mjs';
// Derived from the exact saved and candidate source, not a model's explanation
// or the proposed operation labels. Scope: known generated local components and
// server-declared capabilities; not arbitrary scripts or visitor records.
import {calculationImpactInventory} from './calculation-edits.mjs';
import {componentState} from './component-synthesis.mjs';
import {filterSourceState} from './filter-synthesis.mjs';
import {pageWebsiteFeature} from './website-operations.mjs';
const features=['contact','booking','catalog'];
const maxRows=80;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sorted=a=>[...a].sort((a,b)=>a.localeCompare(b));
const key=(path,kind,id)=>JSON.stringify([path,kind,id]);
const ref=r=>({path:r.path,kind:r.kind,id:r.id,title:r.title});
const condition=p=>Array.isArray(p)?null:p.version===2?{mode:p.mode,conditions:p.conditions}:{field:p.field,compare:p.compare,threshold:p.threshold};
const formula=p=>Array.isArray(p)?{arithmetic:p}:{yes:p.yes,no:p.no};
const own=(o,k)=>Object.hasOwn(o,k);
function inventory(files){
 const records=new Map(),edges=new Map(),issues=new Set(),capabilities=new Map();
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const issue=code=>issues.add(JSON.stringify([path,code]));
  const add=record=>{const r={path,...record};let k=key(path,r.kind,r.id);if(records.has(k))issue('duplicate-component');else records.set(k,r)};
  const components=componentState(files,path,{definitionOnly:true});
  if(!components.ok)issue('component-definition');
  else for(const b of components.blocks){
   const data=b.kind==='faq'?{questions:b.items,mode:b.exclusive}:b.kind==='table'?{columns:b.columns,rows:b.rows,sorting:b.sortable}:b.kind==='choice'?{items:b.items}:b.kind==='wizard'?{steps:b.steps}:b.kind==='configurator'?{configuration:b.configuration}:{form:b.html};
   const runtime=b.kind==='configurator'?'xs-configurator.js':b.kind==='wizard'?'xs-wizard.js':b.kind==='table'&&b.sortable?'xs-table-sort.js':null;
   const linked=runtime?(b.kind==='wizard'?components.wizardRuntimeLinked:b.kind==='configurator'?components.configuratorRuntimeLinked:components.runtimeLinked)===true:true;
   if(runtime&&!linked)issue(b.kind+'-runtime');
   add({kind:b.kind,id:b.id,title:b.title,data,runtime,linked});
  }
  const filters=filterSourceState(files,path,{definitionOnly:true});
  if(!filters.ok)issue('filter-definition');
  else for(const b of filters.blocks){
   if(!filters.runtimeLinked)issue('filter-runtime');
   add({kind:'filter',id:b.id,title:b.title,data:{entries:b.entries,...(b.pageSize!==undefined?{pageSize:b.pageSize}:{})},runtime:'xs-filter.js',linked:!!filters.runtimeLinked});
  }
  const calculations=calculationImpactInventory(files,path);
  if(!calculations.complete)issue('calculator-definition');
  for(const r of calculations.records){
   if(!r.runtimeLinked)issue('calculator-runtime');
   const show=r.formula?.show??null;
   add({kind:'calculator',id:r.id,title:r.title,data:{fields:r.fields,formula:formula(r.formula),condition:condition(r.formula),visibility:show,result:r.result,note:r.note,adjustment:describeBusinessAdjustment(r.formula)},runtime:'xs-calculation.js',linked:!!r.runtimeLinked});
   if(show){
    const from=key(path,'calculator',r.id),to=key(path,show.kind,show.id);
    // Target must be the same-page canonical FAQ or table, not a guessed title.
    if(!records.has(to))issue('conditional-target');
    else edges.set(from,{from,to,condition:condition(r.formula)});
   }
  }
  const programs=readProgramPage(files,path,{definitionOnly:true}),programLinked=programState(files,path).ok;if(!programs.ok)issue('program-definition');else if(programs.records.length&&!programLinked)issue('program-runtime');
  for(const r of programs.records){const g=r.graph;add({kind:'program',id:r.id,title:g.title,data:{fields:g.inputs,results:g.outputs.map(({key,label})=>({key,label})),formula:[...g.outputs].sort((a,b)=>a.key.localeCompare(b.key)).map(({key,program})=>({key,program})),dependencies:[...g.outputs].sort((a,b)=>a.key.localeCompare(b.key)).map(n=>({key:n.key,dependsOn:programFields(n.program)})),layout:g.layout??null,transfer:g.link?{direction:g.link.direction,peer:g.link.peer,mapping:g.link.mapping}:null},runtime:'xs-program.js',linked:programLinked})}
  const collections=collectionPageState(files[path]);if(!collections.ok)issue('collection-definition');
  for(const r of collections.records)add({kind:'collection',id:'xs-collection-'+r.id,title:r.schema.title,data:{schema:r.schema},runtime:null,linked:true});
  for(const feature of features)if(pageWebsiteFeature(path,files[path],feature))capabilities.set(JSON.stringify([path,feature]),{path,feature});
 }
 // A malformed source cannot claim complete dependency coverage.
 return {records,edges,issues,capabilities};
}
const dataAspects={program:[['fields','fields'],['results','program-results'],['formula','formula'],['dependencies','program-dependencies'],['layout','program-layout'],['transfer','program-transfer']],collection:[['schema','definition']],wizard:[['steps','wizard-steps']],configurator:[['configuration','definition']],choice:[['items','choice-options']],calculator:[['fields','fields'],['formula','formula'],['condition','condition'],['visibility','visibility-link'],['result','result-label'],['note','definition']],faq:[['questions','faq-content'],['mode','faq-mode']],table:[['columns','table-columns'],['rows','table-rows'],['sorting','table-sorting']],filter:[['entries','filter-entries'],['pageSize','filter-pagination']],contact:[['form','form-definition']]};
function aspects(a,b){
 const changes=[];
 if(a.title!==b.title)changes.push('title');
 for(const [field,aspect] of dataAspects[a.kind])if(!same(a.data[field],b.data[field]))changes.push(aspect);
 if(a.linked!==b.linked)changes.push('runtime-connection');
 return changes;
}
export function compareFunctionalImpact(before,after){
 const old=inventory(before),next=inventory(after),changes=[],changed=new Set(),runtimeEffects=[],relationships=[],capabilityChanges=[],review=new Set();
 const allKeys=sorted(new Set([...old.records.keys(),...next.records.keys()]));
 let unchangedDefinitionCount=0;
 for(const k of allKeys){
  const a=old.records.get(k),b=next.records.get(k);
  const fields=a&&b?aspects(a,b):[a?'removed':'added'];
  if(fields.length){changed.add(k);changes.push({...ref(b??a),change:!a?'added':!b?'removed':'updated',aspects:fields,...((b??a).kind==='calculator'&&fields.includes('condition')?{conditionChange:{before:a.data.condition,after:b.data.condition}}:{}),...(a&&b&&b.kind==='filter'&&fields.includes('filter-pagination')?{paginationChange:{before:a.data.pageSize??null,after:b.data.pageSize??null}}:{}),...(a&&b&&b.kind==='calculator'&&fields.includes('formula')&&!same(a.data.adjustment,b.data.adjustment)?{adjustmentChange:{before:a.data.adjustment,after:b.data.adjustment}}:{})});review.add((b??a).path)}else unchangedDefinitionCount++;
  // Even an unchanged definition can have changed behavior when it reads a
  // shared interpreter that was upgraded or restored.
  if(a&&b&&b.runtime&&a.runtime===b.runtime&&before[b.runtime]!==after[b.runtime]){
   runtimeEffects.push({...ref(b),runtime:b.runtime});review.add(b.path);
  }
 }
 for(const k of sorted(new Set([...old.edges.keys(),...next.edges.keys()]))){
  const a=old.edges.get(k),b=next.edges.get(k);
  const emit=(graph,edge,effect,previousCondition)=>{const controller=graph.records.get(edge.from),target=graph.records.get(edge.to);if(controller&&target){relationships.push({controller:ref(controller),target:ref(target),effect,condition:edge.condition,...(previousCondition?{previousCondition}:{})});review.add(controller.path);review.add(target.path)}};
  if(a&&(!b||a.to!==b.to))emit(old,a,'detached');
  if(b&&(!a||a.to!==b.to))emit(next,b,'attached');
  if(a&&b&&a.to===b.to){if(!same(a.condition,b.condition))emit(next,b,'condition-changed',a.condition);if(changed.has(b.to))emit(next,b,'target-definition-changed')}
 }
 for(const k of sorted(new Set([...old.capabilities.keys(),...next.capabilities.keys()]))){
  const a=old.capabilities.get(k),b=next.capabilities.get(k);
  if(!a||!b){capabilityChanges.push({...((b??a)),change:b?'added':'removed'});review.add((b??a).path)}
 }
 const newIssueCount=[...next.issues].filter(i=>!old.issues.has(i)).length;
 const reviewPages=sorted(review);
 const truncated=[changes,relationships,runtimeEffects,capabilityChanges,reviewPages].some(a=>a.length>maxRows);
 return {version:1,method:'static-functional',complete:old.issues.size===0&&next.issues.size===0&&!truncated,truncated,beforeCount:old.records.size,afterCount:next.records.size,unchangedDefinitionCount,
  changedCount:changes.length,relationshipCount:relationships.length,runtimeEffectCount:runtimeEffects.length,capabilityChangeCount:capabilityChanges.length,reviewPageCount:reviewPages.length,
  beforeIssueCount:old.issues.size,afterIssueCount:next.issues.size,newIssueCount,
  changes:changes.slice(0,maxRows),relationships:relationships.slice(0,maxRows),runtimeEffects:runtimeEffects.slice(0,maxRows),capabilityChanges:capabilityChanges.slice(0,maxRows),reviewPages:reviewPages.slice(0,maxRows)};
}
