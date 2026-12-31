// Runs the actual runtime on a disposable directory and exact saved source.
// No generated JavaScript is executed, no real account, production data,
// network listener, external core request or public deployment is created.
import {createHash,randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {collectionSourceState,validateCollectionValues} from './collection-source.mjs';
import {extendedBusinessProgram} from './collection-business-rules.mjs';
import {evaluateCalculationOracle} from './calculation-behavior.mjs';
import {workflowSource,workflowPayload} from './collection-workflow.mjs';
import {eligibleCollections} from './project-access.mjs';
import {validateProject} from './quality.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const unknownKey=s=>Array.from({length:9},(_,i)=>'qa_forbidden_'+i).find(k=>!s.fields.some(f=>f.key===k));
const must=x=>{if(!x)throw Error('assertion_failed')};
const routeMatches=(schema,values)=>{const c=schema.workflow?.condition;if(!c)return true;const states=c.predicates.map(p=>{const a=values[p.field],b=p.value;switch(p.op){case '==':return a===b;case '!=':return a!==b;case '>=':return a>=b;case '<=':return a<=b;case '>':return a>b;case '<':return a<b;default:throw Error('assertion_failed')}});return c.mode==='any'?states.includes(true):!states.includes(false)};
const inputField=f=>!['computed','lookup'].includes(f.type);
// Check the persisted values with the independent expression-tree oracle,
// rather than relying solely on the same validator used by the writer.
function verifyExtendedResults(schema,values){
 const formulas=schema.fields.filter(f=>f.type==='computed');
 if(!formulas.some(f=>extendedBusinessProgram(f.program)))return;
 for(const f of formulas){const predicted=evaluateCalculationOracle(f.program,values,{raw:true});must(predicted!==null&&Number(predicted.toPrecision(12))===values[f.key])}
}
const normal=x=>typeof x==='string'?x.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase():x;
const safeReasons=new Set(['assertion_failed','sample_unavailable','dependency_unavailable','workflow_unreached','outside_capacity','not_applicable','schema_invalid','source_invalid','source_too_large','publication_unavailable','Business rule rejected','Duplicate collection value','Related record unavailable','Insufficient collection capacity','Collection quota exceeded','Invalid collection transition','Invalid collection data','Workflow source unavailable','Not found','Unauthorized','Revision conflict']);
const reason=e=>e instanceof TypeError?'Invalid collection data':safeReasons.has(e?.message)?e.message:'execution_failed';
const resultStatus=tests=>tests.some(t=>t.status==='failed')?'failed':tests.some(t=>t.status==='inconclusive')?'inconclusive':tests.some(t=>t.status==='passed')?'passed':'not_applicable';
function lookup(data,schema){return (f,values)=>{
 const via=schema.fields.find(x=>x.key===f.via),target=data.collections.find(x=>x.id===via?.target),row=target?.records.find(r=>r.id===values[f.via]&&r.status==='approved');if(!row)throw Error('Related record unavailable');return row.values[f.source]
}}
function fixtureCandidates(record,data,schemas,serial,{maxQuantity=false}={}){
 const fields=record.schema.fields.filter(inputField),all=record.schema.fields;
 const cap=new Set(schemas.flatMap(s=>(s.schema.allocations??[]).filter(a=>s.schema.fields.find(f=>f.key===a.via)?.target===record.id).map(a=>a.capacity)));
 const quantity=new Set((record.schema.allocations??[]).map(a=>a.quantity));
 const choices=fields.map(f=>{
  if(f.type==='reference'){const rows=data.collections.find(c=>c.id===f.target)?.records.filter(r=>r.status==='approved')??[];return rows.length?rows.slice(0,4).map(r=>r.id):f.required?[]:[null]}
  if(f.type==='text')return ['XSQA-'+serial+'-'+f.key];
  if(f.type==='email')return ['xsqa-'+serial+'-'+f.key+'@example.invalid'];
  if(f.type==='date')return ['2032-01-'+String(1+serial%28).padStart(2,'0')];
  if(f.type==='choice')return f.options.slice(0,4);
  if(['integer','decimal'].includes(f.type)){
   const mid=f.type==='integer'?Math.floor((f.min+f.max)/2):Number(((f.min+f.max)/2).toPrecision(8));
   const pref=cap.has(f.key)?Math.min(f.max,Math.max(f.min,5)):quantity.has(f.key)&&maxQuantity?f.max:quantity.has(f.key)?f.min:Math.min(f.max,Math.max(f.min,1));
   return [...new Set([pref,f.min,f.max,mid,0,1,5,10,100].filter(n=>Number.isFinite(n)&&n>=f.min&&n<=f.max&&(f.type!=='integer'||Number.isSafeInteger(n))))].slice(0,6)
  }
  return []
 });
 if(choices.some(x=>!x.length))return [];
 const initial=choices.map(x=>x[0]),vectors=[initial,choices.map(x=>x.at(-1)),choices.map(x=>x[1]??x[0]),choices.map(x=>x[2]??x[0])];
 for(let i=0;i<choices.length;i++)for(const value of choices[i].slice(1))vectors.push(initial.map((v,j)=>j===i?value:v));
 // Bounded Cartesian enumeration of alternatives, no unbounded search.
 for(let n=0;n<64;n++){let code=n;vectors.push(choices.map(c=>{const v=c[code%c.length];code=Math.floor(code/c.length);return v}))}
 const existing=data.collections.find(c=>c.id===record.id)?.records??[],seen=new Set(),out=[];
 for(const vec of vectors.slice(0,128)){
  const values=Object.fromEntries(fields.map((f,i)=>[f.key,vec[i]])),key=JSON.stringify(values);if(seen.has(key))continue;seen.add(key);
  let normalized;try{normalized=validateCollectionValues(record.schema,values,{lookup:lookup(data,record.schema)})}catch{continue}
  if(existing.some(r=>record.schema.unique.some(k=>normal(r.values[k])===normal(normalized[k]))||(record.schema.uniqueGroups??[]).some(g=>g.every(k=>normal(r.values[k])===normal(normalized[k])))))continue;
  if(Object.keys(normalized).length!==all.length)continue;out.push({values,normalized})
 }
 return out;
}
function ordered(schemas){
 const pending=[...schemas],done=new Set(),result=[];
 while(pending.length){const i=pending.findIndex(c=>c.schema.fields.filter(f=>f.type==='reference').every(f=>done.has(f.target)));if(i<0)throw Error('schema_invalid');const [c]=pending.splice(i,1);done.add(c.id);result.push(c)}return result
}
function expectedCapacity(data,schemas){
 const byId=new Map(data.collections.map(c=>[c.id,c])),expected=new Map();
 for(const c of schemas)for(const a of c.schema.allocations??[]){
  const via=c.schema.fields.find(f=>f.key===a.via),target=byId.get(via.target);
  for(const row of target?.records.filter(r=>r.status==='approved')??[]){const k=target.id+':'+row.id+':'+a.capacity;expected.set(k,{total:row.values[a.capacity],used:0})}
 }
 for(const c of data.collections)for(const row of c.records.filter(r=>r.status==='approved'))for(const a of c.schema.allocations??[]){
  const via=c.schema.fields.find(f=>f.key===a.via),k=via.target+':'+row.values[a.via]+':'+a.capacity;
  must(expected.has(k));expected.get(k).used+=row.values[a.quantity]
 }
 for(const c of data.collections)for(const row of c.records)for(const [field,balance] of Object.entries(row.availability??{})){
  const k=c.id+':'+row.id+':'+field,x=expected.get(k);must(x&&eq(balance,{total:x.total,used:x.used,available:x.total-x.used})&&x.used<=x.total);expected.delete(k)
 }
 must(expected.size===0)
}
export async function runCollectionQA({files,sourceRevision,projectId,createRuntime}){
 const tests=[],source=collectionSourceState(files),schemas=source.records.map(({id,schema,path})=>({id,schema,path}));
 const add=(code,status,c=null,why)=>tests.push({code,status,...(c?{collectionId:c.id,title:c.schema.title,path:c.path}:{}),...(why?{reason:why}:{})});
 const report=()=>({version:1,projectId,sourceRevision,mode:'isolated-saved-source',productionDataChanged:false,externalRequests:false,collections:schemas.length,status:resultStatus(tests),counts:{passed:tests.filter(t=>t.status==='passed').length,failed:tests.filter(t=>t.status==='failed').length,inconclusive:tests.filter(t=>t.status==='inconclusive').length,notApplicable:tests.filter(t=>t.status==='not_applicable').length},tests});
 if(!source.ok){add('source-contract','failed',null,'schema_invalid');return report()}
 if(!validateProject(files).valid){add('source-contract','failed',null,'source_invalid');return report()}
 if(!schemas.length){add('source-contract','not_applicable',null,'not_applicable');return report()}
 add('source-contract','passed');
 if(Object.keys(files).length>64||Object.keys(files).filter(p=>p.endsWith('.html')).length>16||Object.values(files).reduce((n,s)=>n+Buffer.byteLength(s),0)>4_000_000){add('fixture-runtime','inconclusive',null,'source_too_large');return report()}
 const directory=await mkdtemp(join(tmpdir(),'xsus-collection-qa-'));
 const accounts=Object.fromEntries(['owner','employee','client','other'].map(x=>[x,randomUUID()]));
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:hash(files[path])}));
 const config={directory,qaEnabled:false,verifyIdentity:async token=>accounts[token]?{id:accounts[token]}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:{status:'draft',publicationAuthorized:false,files,manifest}}}),maxJobs:2,maxConcurrent:1};
 let runtime,job,serial=0;
 const run=async(code,c,fn)=>{
  try{const outcome=await fn();if(outcome==='not_applicable')add(code,'not_applicable',c,'not_applicable');else if(typeof outcome==='string')add(code,'inconclusive',c,outcome);else add(code,'passed',c);return true}
  catch(e){add(code,'failed',c,reason(e));return false}
 };
 try{
  runtime=await createRuntime(config);
  ({job}=await runtime.generate('owner',{name:'Isolated XSUS validation',prompt:'Create a website. No online payments.',language:'en'}));
  await runtime.saveVersion('owner',job.id,files,0);
  const state=()=>runtime.getCollections('owner',job.id),snapshot=()=>state();
  const mutate=async(c,action,payload,{token='owner',revision,accessRevision,requestId=randomUUID()}={})=>{
   const d=await state(),input={collectionId:c.id,action,payload,sourceRevision:1,expectedRevision:revision??d.revision,requestId};
   return token==='owner'?runtime.mutateCollections(token,job.id,input):runtime.mutatePortal(token,job.id,{...input,accessRevision})
  };
  async function denied(fn,expected){const before=await snapshot();let error;try{await fn()}catch(e){error=e}must(error&&(expected==='type'?error instanceof TypeError:expected.includes(error.message)));must(eq(await snapshot(),before))}
  await run('anonymous-denied',null,()=>denied(()=>runtime.getCollections('anonymous',job.id),['Unauthorized']));
  await run('foreign-owner-denied',null,()=>denied(()=>runtime.getCollections('other',job.id),['Not found']));
  await run('ungranted-portal-denied',null,()=>denied(()=>runtime.getPortal('employee',job.id),['Not found']));
  await run('nonowner-access-denied',null,()=>denied(()=>runtime.getAccess('other',job.id),['Not found']));
  for(const c of ordered(schemas)){
   const data=await state(),prior=data.collections.find(x=>x.id===c.id);
   let row;
   if(c.schema.workflow){
    await run('manual-successor-denied',c,()=>denied(()=>mutate(c,'create',{values:{}}),['Invalid collection transition']));
    row=prior.records.find(r=>r.status==='pending');
    if(!row){add('workflow-stage','inconclusive',c,'workflow_unreached');continue}
    const sourceRow=data.collections.find(x=>x.id===workflowSource(c.schema))?.records.find(r=>r.id===row.values[c.schema.workflow.via]);
    await run('workflow-stage',c,async()=>{must(row.origin==='workflow'&&sourceRow?.status==='approved');for(const m of c.schema.workflow.mappings)must(row.values[m.to]===sourceRow.values[m.from]);verifyExtendedResults(c.schema,row.values)});
    await run('workflow-edit-denied',c,()=>denied(()=>mutate(c,'update',{id:row.id,values:{}}),['Invalid collection transition']));
   }else{
    const fixture=fixtureCandidates(c,data,schemas,++serial)[0];
    if(!fixture){add('valid-create','inconclusive',c,'sample_unavailable');continue}
    const created=await run('valid-create',c,async()=>{const out=await mutate(c,'create',{values:fixture.values}),post=out.collections.find(x=>x.id===c.id);must(out.revision===data.revision+1&&post.records.length===prior.records.length+1);row=post.records.find(r=>!prior.records.some(old=>old.id===r.id));must(row?.status==='pending'&&eq(row.values,fixture.normalized));verifyExtendedResults(c.schema,row.values)});
    if(!created||!row)continue;
    await run('unknown-field-denied',c,()=>denied(()=>mutate(c,'create',{values:{...fixture.values,[unknownKey(c.schema)]:'invalid'}}),'type'));
    const reference=c.schema.fields.find(f=>f.type==='reference');
    if(reference)await run('unknown-reference-denied',c,()=>denied(()=>mutate(c,'create',{values:{...fixture.values,[reference.key]:randomUUID()}}),['Related record unavailable']));
    const derived=c.schema.fields.find(f=>!inputField(f));
    if(derived)await run('derived-field-denied',c,()=>denied(()=>mutate(c,'create',{values:{...fixture.values,[derived.key]:-999}}),'type'));
    if(c.schema.unique.length||c.schema.uniqueGroups?.length){
     if(prior.records.length+1<c.schema.limit)await run('duplicate-denied',c,()=>denied(()=>mutate(c,'create',{values:fixture.values}),['Duplicate collection value']));
     else add('duplicate-denied','not_applicable',c,'not_applicable')
    }
    await run('stale-revision-denied',c,()=>denied(()=>mutate(c,'create',{values:fixture.values},{revision:data.revision}),['Revision conflict']));
   }
   const before=await state(),allSuccessors=schemas.filter(x=>workflowSource(x.schema)===c.id),successors=allSuccessors.filter(x=>routeMatches(x.schema,row.values)),expected=new Map();
   // Check successor contract using exact mapped input; if the fixture cannot
   // satisfy a downstream guard, the positive workflow is explicitly inconclusive.
   let expectedRejection=null;
   const predicted=structuredClone(before),sourceRow=predicted.collections.find(x=>x.id===c.id).records.find(x=>x.id===row.id);sourceRow.status='approved';
   for(const stage of successors){try{const next=validateCollectionValues(stage.schema,workflowPayload(stage.schema,c.schema,sourceRow),{lookup:lookup(predicted,stage.schema)});expected.set(stage.id,next)}catch(e){expectedRejection=e;break}}
   const over=(c.schema.allocations??[]).some(a=>{const via=c.schema.fields.find(f=>f.key===a.via),target=before.collections.find(x=>x.id===via?.target)?.records.find(r=>r.id===row.values[a.via]);return !target||row.values[a.quantity]>(target.availability?.[a.capacity]?.available??target.values[a.capacity])});
   if(over||expectedRejection){await run(over?'capacity-rejected':'workflow-guard-rejected',c,()=>denied(()=>mutate(c,'review',{id:row.id,status:'approved'}),over?['Insufficient collection capacity']:expectedRejection instanceof TypeError?'type':['Business rule rejected','Related record unavailable','Workflow source unavailable']));add('approve-and-transition','inconclusive',c,over?'outside_capacity':'sample_unavailable');continue}
   await run('approve-and-transition',c,async()=>{
    const receipt=randomUUID(),out=await mutate(c,'review',{id:row.id,status:'approved'},{requestId:receipt});
    must(out.revision===before.revision+1&&out.collections.find(x=>x.id===c.id).records.find(r=>r.id===row.id)?.status==='approved');
    for(const stage of successors){const old=before.collections.find(x=>x.id===stage.id),next=out.collections.find(x=>x.id===stage.id);must(next.records.length===old.records.length+1);const generated=next.records.find(r=>!old.records.some(o=>o.id===r.id));must(generated?.origin==='workflow'&&generated.status==='pending'&&eq(generated.values,expected.get(stage.id)))}
    for(const other of out.collections.filter(x=>x.id!==c.id&&!expected.has(x.id)))must(eq(other.records.map(({availability,...r})=>r),before.collections.find(x=>x.id===other.id).records.map(({availability,...r})=>r)));
    const replay=await mutate(c,'review',{id:row.id,status:'approved'},{requestId:receipt});must(replay.replayed===true&&replay.revision===out.revision&&eq(replay.collections,out.collections));
    if(schemas.some(x=>x.schema.allocations?.length))expectedCapacity(out,schemas)
   });
   // Exercise both true and false outcomes for every conditional edge. This
   // uses fresh valid fixtures and verifies all sibling counts atomically.
   const conditional=allSuccessors.filter(x=>x.schema.workflow.condition);
   if(conditional.length){
    const covered=new Map(conditional.map(x=>[x.id,new Set([routeMatches(x.schema,row.values)])]));
    if(!c.schema.workflow&&!c.schema.allocations?.length){
     for(const stage of conditional)for(const wanted of [true,false]){
      if(covered.get(stage.id).has(wanted))continue;
      const snapshot=await state(),fixture=fixtureCandidates(c,snapshot,schemas,++serial).find(f=>routeMatches(stage.schema,f.normalized)===wanted);
      if(!fixture)continue;
      await run('conditional-workflow-branch',stage,async()=>{
       const created=await mutate(c,'create',{values:fixture.values}),root=created.collections.find(x=>x.id===c.id).records.at(-1),receipt=randomUUID();
       const selected=allSuccessors.filter(x=>routeMatches(x.schema,root.values)),predicted=structuredClone(created),origin=predicted.collections.find(x=>x.id===c.id).records.find(x=>x.id===root.id);origin.status='approved';
       const expectedTargets=new Map(selected.map(x=>[x.id,validateCollectionValues(x.schema,workflowPayload(x.schema,c.schema,origin),{lookup:lookup(predicted,x.schema)})]));
       const approved=await mutate(c,'review',{id:root.id,status:'approved'},{requestId:receipt});
       must(approved.revision===created.revision+1&&approved.collections.find(x=>x.id===c.id).records.at(-1).status==='approved');
       for(const destination of allSuccessors){const old=created.collections.find(x=>x.id===destination.id),next=approved.collections.find(x=>x.id===destination.id),match=expectedTargets.has(destination.id);must(next.records.length===old.records.length+(match?1:0));if(match){const r=next.records.at(-1);must(r.origin==='workflow'&&r.status==='pending'&&eq(r.values,expectedTargets.get(destination.id)))}else must(eq(old.records,next.records))}
       const replay=await mutate(c,'review',{id:root.id,status:'approved'},{requestId:receipt});must(replay.replayed&&eq(replay.collections,approved.collections));
       for(const target of conditional)covered.get(target.id).add(routeMatches(target.schema,root.values));
      });
     }
    }
    for(const stage of conditional)add('conditional-workflow-coverage',covered.get(stage.id).size===2?'passed':'inconclusive',stage,covered.get(stage.id).size===2?undefined:'sample_unavailable');
   }
  }
  // Generated reports must return the actual persisted, status-scoped
  // values. Compute the oracle independently from the returned record set.
  for(const c of schemas.filter(x=>x.schema.reports?.length)){
   await run('owner-report-results',c,async()=>{
    const d=await state(),data=d.collections.find(x=>x.id===c.id);
    must(d.backendReportVersion===1&&data.reports?.length===c.schema.reports.length);
    for(const r of c.schema.reports){
     const result=await runtime.getCollectionReport('owner',job.id,c.id,r.id);
     const groupField=c.schema.fields.find(f=>f.key===r.groupBy);const groups=r.groupBy===null?[null]:groupField.type==='choice'?groupField.options:d.collections.find(x=>x.id===groupField.target&&x.active).records.filter(x=>x.status==='approved').map(x=>x.id);
     const expected=groups.map(group=>{
      const rows=data.records.filter(row=>(r.status==='all'||row.status===r.status)&&(group===null||row.values[r.groupBy]===group));
      const n=rows.length,values=rows.map(row=>r.field===null?0:row.values[r.field]),sum=values.reduce((a,b)=>a+b,0);
      const value=r.operation==='count'?n:r.operation==='sum'?sum:n===0?null:r.operation==='average'?sum/n:r.operation==='minimum'?Math.min(...values):Math.max(...values);
      return {group,count:n,value:value===null?null:Number(value.toPrecision(12))}
     });
     must(result.version===1&&result.publicAccess===false&&result.sourceRevision===1&&result.revision===d.revision&&result.collectionId===c.id&&eq(result.report,r)&&eq(result.rows,expected)&&eq(data.reports.find(x=>x.id===r.id)?.rows,expected));
    }
   });
   await run('owner-report-access',c,async()=>{
    const r=c.schema.reports[0];
    await denied(()=>runtime.getCollectionReport('anonymous',job.id,c.id,r.id),['Unauthorized']);
    await denied(()=>runtime.getCollectionReport('other',job.id,c.id,r.id),['Not found']);
    await denied(()=>runtime.getCollectionReport('owner',job.id,c.id,'unconfigured_report'),['Not found']);
   });
  }
  if(schemas.some(x=>x.schema.allocations?.length))await run('capacity-balance',null,async()=>expectedCapacity(await state(),schemas));
  // Test a real over-capacity approval where an independent input is possible.
  for(const c of schemas.filter(c=>c.schema.allocations?.length&&!c.schema.workflow)){
   await run('oversell-denied',c,async()=>{
    const before=await state(),sample=fixtureCandidates(c,before,schemas,++serial,{maxQuantity:true}).find(f=>c.schema.allocations.some(a=>{const via=c.schema.fields.find(x=>x.key===a.via),row=before.collections.find(x=>x.id===via.target)?.records.find(r=>r.id===f.normalized[a.via]);return row&&f.normalized[a.quantity]>(row.availability?.[a.capacity]?.available??row.values[a.capacity])}));if(!sample)return 'not_applicable';
    if(before.collections.find(x=>x.id===c.id).records.length>=c.schema.limit)return 'not_applicable';
    const out=await mutate(c,'create',{values:sample.values}),row=out.collections.find(x=>x.id===c.id).records.find(r=>!before.collections.find(x=>x.id===c.id).records.some(o=>o.id===r.id));must(row?.status==='pending');
    await denied(()=>mutate(c,'review',{id:row.id,status:'approved'}),['Insufficient collection capacity'])
   });
  }
  for(const c of schemas.filter(c=>c.schema.allocations?.length&&c.schema.workflow)){
   await run('workflow-oversell-denied',c,async()=>{
    const source=schemas.find(x=>x.id===workflowSource(c.schema));if(!source||source.schema.workflow||source.schema.allocations?.length||c.schema.workflow.condition)return 'not_applicable';
    const before=await state();if([source,c].some(x=>before.collections.find(y=>y.id===x.id).records.length>=x.schema.limit))return 'not_applicable';
    let selected;
    for(const f of fixtureCandidates(source,before,schemas,++serial,{maxQuantity:true})){
     const candidate={id:randomUUID(),status:'approved',values:f.normalized};
     let predicted;try{predicted=validateCollectionValues(c.schema,workflowPayload(c.schema,source.schema,candidate),{lookup:lookup(before,c.schema)})}catch{continue}
     const oversell=c.schema.allocations.some(a=>{const via=c.schema.fields.find(x=>x.key===a.via),target=before.collections.find(x=>x.id===via.target)?.records.find(r=>r.id===predicted[a.via]);return target&&predicted[a.quantity]>(target.availability?.[a.capacity]?.available??target.values[a.capacity])});
     if(!oversell)continue;
     // All other successors must also accept the candidate before testing this stage.
     try{for(const other of schemas.filter(x=>workflowSource(x.schema)===source.id&&x.id!==c.id&&routeMatches(x.schema,candidate.values??candidate)))validateCollectionValues(other.schema,workflowPayload(other.schema,source.schema,candidate),{lookup:lookup(before,other.schema)})}catch{continue}
     selected=f;break
    }
    if(!selected)return 'not_applicable';
    const created=await mutate(source,'create',{values:selected.values}),root=created.collections.find(x=>x.id===source.id).records.find(r=>!before.collections.find(x=>x.id===source.id).records.some(o=>o.id===r.id));must(root?.status==='pending');
    const forwarded=await mutate(source,'review',{id:root.id,status:'approved'}),child=forwarded.collections.find(x=>x.id===c.id).records.find(r=>r.values[c.schema.workflow.via]===root.id);must(child?.status==='pending'&&child.origin==='workflow');
    await denied(()=>mutate(c,'review',{id:child.id,status:'approved'}),['Insufficient collection capacity'])
   });
  }
  const afterStages=await state(),leaf=afterStages.collections.find(c=>c.schema.allocations?.length&&c.records.some(r=>r.status==='approved'&&!afterStages.collections.some(other=>other.schema.fields.some(f=>f.type==='reference'&&f.target===c.id&&other.records.some(x=>x.values[f.key]===r.id)))));
  if(leaf)await run('cancel-releases-capacity',leaf,async()=>{
   const before=await state(),row=leaf.records.find(r=>r.status==='approved'&&!before.collections.some(other=>other.schema.fields.some(f=>f.type==='reference'&&f.target===leaf.id&&other.records.some(x=>x.values[f.key]===r.id))));
   const after=await mutate(leaf,'cancel',{id:row.id,approved:true});must(after.collections.find(x=>x.id===leaf.id).records.find(r=>r.id===row.id)?.status==='cancelled');expectedCapacity(after,schemas)
  });else if(schemas.some(x=>x.schema.allocations?.length))add('cancel-releases-capacity','not_applicable',null,'not_applicable');
  // Use real owner and member APIs with isolated verified test identities.
  let privateIds=schemas.filter(c=>c.schema.access==='private').map(c=>c.id),prev;
  do{prev=privateIds.length;privateIds=privateIds.filter(id=>schemas.find(c=>c.id===id).schema.fields.filter(f=>f.type==='reference').every(f=>privateIds.includes(f.target)))}while(prev!==privateIds.length);
  const grant=async(role,account,ids)=>{const a=await runtime.getAccess('owner',job.id);return runtime.mutateAccess('owner',job.id,{action:'grant',accountId:accounts[account],role,collectionIds:ids,expectedRevision:a.revision,sourceRevision:1,approved:true})};
  const revoke=async(account)=>{const a=await runtime.getAccess('owner',job.id);return runtime.mutateAccess('owner',job.id,{action:'revoke',accountId:accounts[account],expectedRevision:a.revision,sourceRevision:1,approved:true})};
  if(privateIds.length>1){
   const root=schemas.find(c=>privateIds.includes(c.id)&&!c.schema.fields.some(f=>f.type==='reference'));
   if(root)await run('employee-ungranted-collection',root,async()=>{
    await grant('employee','employee',[root.id]);const portal=await runtime.getPortal('employee',job.id),other=schemas.find(x=>privateIds.includes(x.id)&&x.id!==root.id);
    must(portal.collections.length===1&&portal.collections[0].id===root.id);
    await denied(()=>mutate(other,'create',{values:{}},{token:'employee',accessRevision:portal.accessRevision}),['Not found']);await revoke('employee')
   });
  }
  if(privateIds.length)await run('employee-scope-and-revocation',null,async()=>{
   await grant('employee','employee',privateIds);
   const p=await runtime.getPortal('employee',job.id);must(p.role==='employee'&&eq(p.collections.map(c=>c.id).sort(),[...privateIds].sort())&&p.collections.every(c=>c.records.every(r=>!Object.hasOwn(r,'actor')&&!Object.hasOwn(r,'actorRole'))));
   for(const c of schemas.filter(x=>privateIds.includes(x.id)&&x.schema.reports?.length)){
    must(!p.collections.find(x=>x.id===c.id).schema.reports&&!p.collections.find(x=>x.id===c.id).reports);
    await denied(()=>runtime.getCollectionReport('employee',job.id,c.id,c.schema.reports[0].id),['Not found']);
   }
   await denied(()=>runtime.getCollections('employee',job.id),['Not found']);await denied(()=>runtime.getAccess('employee',job.id),['Not found']);await denied(()=>runtime.getVersion('employee',job.id,1),['Not found']);
   await revoke('employee');await denied(()=>runtime.getPortal('employee',job.id),['Not found'])
  });else add('employee-scope-and-revocation','not_applicable',null,'not_applicable');
  const client=eligibleCollections(schemas,'client')[0];
  if(client)await run('client-isolation',client,async()=>{
   const grantResult=await grant('client','client',[client.id]),p=await runtime.getPortal('client',job.id);must(p.role==='client'&&p.collections.length===1&&p.collections[0].records.length===0);
   const current=await state(),fixture=fixtureCandidates(client,current,schemas,++serial)[0],rows=current.collections.find(x=>x.id===client.id).records;
   if(rows.length)await denied(()=>mutate(client,'review',{id:rows[0].id,status:'approved'},{token:'client',accessRevision:p.accessRevision}),['Not found']);
   if(fixture&&rows.length<client.schema.limit){const after=await mutate(client,'create',{values:fixture.values},{token:'client',accessRevision:p.accessRevision});must(after.collections[0].records.length===1&&eq(after.collections[0].records[0].values,fixture.normalized)&&!Object.hasOwn(after.collections[0].records[0],'actor'))}
   await revoke('client');await denied(()=>runtime.getPortal('client',job.id),['Not found']);
   if(!fixture||rows.length>=client.schema.limit)return 'sample_unavailable'
  });else add('client-isolation','not_applicable',null,'not_applicable');
  // Publication only inside the isolated filesystem; no running HTTP listener.
  await run('public-data-isolation',null,async()=>{
   const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',job.id,opts);
   if(!check.ready)return 'publication_unavailable';
   const release=await runtime.mutatePublication('owner',job.id,{...opts,action:'publish',approved:true}),d=await state(),ids=d.collections.flatMap(c=>c.records.map(r=>r.id));
   for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){const html=await runtime.publicPage(job.id,path);must(!ids.some(id=>html.includes(id))&&!html.includes('XSQA-')&&!html.includes('xsqa-')&&schemas.filter(c=>c.schema.access==='private').every(c=>!html.includes('xs-collection-'+c.id)&&!html.includes('/collect/'+c.id)))}
   for(const c of schemas.filter(c=>c.schema.access==='requests')){
    const html=await runtime.publicPage(job.id,c.path);must(html.includes('/collect/'+c.id));
    const before=await state(),fixture=fixtureCandidates(c,before,schemas,++serial)[0],r=await runtime.publicCollect(job.id,c.id,{release:release.release,requestId:randomUUID(),values:{[unknownKey(c.schema)]:'invalid'}});must(r.status===400&&eq(await state(),before));add('public-invalid-request','passed',c);
    if(fixture&&before.collections.find(x=>x.id===c.id).records.length<c.schema.limit){
     const result=await runtime.publicCollect(job.id,c.id,{release:release.release,requestId:randomUUID(),values:fixture.values}),after=await state();must(result.status===200);const row=after.collections.find(x=>x.id===c.id).records.find(x=>!before.collections.find(y=>y.id===c.id).records.some(y=>y.id===x.id));must(row?.origin==='visitor'&&row.status==='pending'&&eq(row.values,fixture.normalized));const rendered=await runtime.publicPage(job.id,c.path);must(!rendered.includes(row.id)&&!rendered.includes('XSQA-')&&!rendered.includes('xsqa-'));add('public-valid-request','passed',c)
    }else add('public-valid-request','inconclusive',c,'sample_unavailable')
   }
   for(const c of schemas.filter(c=>c.schema.access==='private'))await denied(()=>runtime.publicCollect(job.id,c.id,{release:release.release,requestId:randomUUID(),values:{}}),['Not found']);
   await runtime.mutatePublication('owner',job.id,{...opts,action:'unpublish',expectedRelease:release.release})
  });
  await run('persistent-reload',null,async()=>{const before=await state(),reopened=await createRuntime(config);try{must(eq(await reopened.getCollections('owner',job.id),before))}finally{await reopened.flushTraffic()}})
 }catch(e){add('fixture-runtime','failed',null,reason(e))}
 finally{await runtime?.flushTraffic();await rm(directory,{force:true,recursive:true,maxRetries:3,retryDelay:30})}
 return report()
}
