import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {collectionSourceState,validateCollectionValues,validCollectionSchema,schemaFingerprint} from '../collection-source.mjs';
import {collectionReportRows} from '../collection-reports.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,brief,data,transport,oracle} from './fixtures/v16-backend-fixtures.mjs';
const number=n=>Number(n.toPrecision(12)),expected=(c,approved,pending)=>[
 {id:c.reportId,rows:c.groups.map((group,i)=>({group,count:approved.includes(i)?1:0,value:approved.includes(i)?c.rows[i].total:0}))},
 {id:c.averageId,rows:[{group:null,count:approved.length,value:approved.length?number(approved.reduce((v,i)=>v+c.rows[i].total,0)/approved.length):null}]},
 {id:c.pendingId,rows:[{group:null,count:pending,value:pending}]}
];
for(const [l,c] of Object.entries(cases))test('extended server formulas compile and match independent arithmetic '+l,async()=>{
 const p=brief(l),outline=analyzeDeepPromptOutline(p,l);assert(!outline.questions,JSON.stringify(outline.questions));const schema=outline.logic.collections[0].schema;
 assert(validCollectionSchema(schema));const total=schema.fields.at(-1).key;assert.deepEqual(schema.fields.at(-2).program,['$'+c.fields[2],12,'min']);
 for(const q of [1,2,7,12,13,100])for(const rate of [1,2.5,10,50])for(const fee of [0,1.5,3,10,50]){
  const values={...data(c,0),[c.fields[2]]:q,[c.fields[3]]:rate,[c.fields[4]]:fee,[c.fields[5]]:5000};
  const [cap,n]=oracle(q,rate,fee,c.factor),actual=validateCollectionValues(schema,values);assert.equal(actual[c.derived],cap);assert.equal(actual[total],n);
  if(n>1)assert.throws(()=>validateCollectionValues(schema,{...values,[c.fields[5]]:n-1}),/Business rule rejected/);
  assert.throws(()=>validateCollectionValues(schema,{...values,[total]:n}),/Invalid collection data/);
 }
 const r=await generateFromPrompt({name:'QA V16.4',language:l,prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);assert(verifyDeepPromptOutline(r.result.project.files,outline,l,'QA V16.4'));
 const state=collectionSourceState(r.result.project.files);assert(state.ok);assert.deepEqual(state.records[0].schema,schema);assert.equal(state.records[0].path,c.path);
 for(const invalid of [['$'+c.fields[2], 'min'],['$'+c.fields[2],'fetch'],['$'+c.fields[2],0,'/','abs'],['$'+c.fields[2],1e12,'*','abs'],['$'+total,'abs']]){
  const bad=structuredClone(schema);bad.fields.at(-1).program=invalid;assert(!validCollectionSchema(bad));
 }
});
const p=brief('en');
for(const [i,bad] of [
 p.replace('min(Quantity, 12)','min(Quantity)'),
 p.replace('min(Quantity, 12)','min(Quantity, 12, 13)'),
 p.replace('min(Quantity, 12)','min(Missing, 12)'),
 p.replace('min(Quantity, 12)','fetch(Quantity)'),
 p.replace('min(Quantity, 12)','Math.min(Quantity, 12)'),
 p.replace('min(Quantity, 12)','min(Quantity / Fee, 12)'),
 p.replace('min(Quantity, 12)','min(Quantity * 1000000000000, 12)'),
 p.replace('min(Quantity, 12)','min(Total, 12)'),
 p.replace('Quantity as a required whole number','Quantity as an optional whole number'),
 p.replace('min(Quantity, 12)','min(Quantity, 12); fetch(Quantity)')
].entries())test('unsafe generated backend formula rejected before core request '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',language:'en',prompt:bad},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
test('real owner-only HTTP report endpoints, guarded writes, approvals, persistence and public isolation in SQ/EN/FR',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v164-')),ids=Object.fromEntries(['owner','other','employee'].map(k=>[k,randomUUID()])),config={directory,verifyIdentity:async token=>ids[token]?{id:ids[token]}:null,generate:input=>generateFromPrompt(input,transport)};
 const rt=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:500,maxActive:8}),allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const request=(path,{token='owner',method='GET',body,headers={}}={})=>fetch(origin+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
 for(const [l,c] of Object.entries(cases)){
  const generated=await request('/projects',{method:'POST',body:{name:'Backend QA '+l,language:l,prompt:brief(l)}});assert.equal(generated.status,201,await generated.clone().text());const id=(await generated.json()).job.id;
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const path='/projects/'+id+'/collections',get=async()=>await (await request(path)).json();let state=await get(),col=state.collections[0],total=col.schema.fields.at(-1).key;
  const route=path+'/'+col.id+'/reports/',run=async(report,token='owner')=>request(route+report,{token});
  const mutate=(action,payload,old=state)=>request(path,{method:'POST',body:{action,payload,collectionId:col.id,requestId:randomUUID(),sourceRevision:1,expectedRevision:old.revision}});
  assert.equal(state.backendReportVersion,1);assert.deepEqual(col.reports,expected(c,[],0));assert.equal((await run(c.reportId,null)).status,401);assert.equal((await run(c.reportId,'other')).status,404);assert.equal((await run('unknown_report')).status,404);assert.equal((await request(route+c.reportId,{method:'POST',body:{}})).status,405);assert.equal((await request(route+c.reportId,{headers:{Origin:'https://evil.invalid'}})).status,403);
  const invalid=await mutate('create',{values:{...data(c,0),[c.fields.at(-1)]:c.rows[0].total-1}});assert.equal(invalid.status,422);assert.deepEqual(await get(),state);
  const forged=await mutate('create',{values:{...data(c,0),[total]:0}});assert.equal(forged.status,400);assert.deepEqual(await get(),state);
  for(let i=0;i<3;i++){const res=await mutate('create',{values:data(c,i)});assert.equal(res.status,200,await res.clone().text());state=await res.json();assert.equal(state.collections[0].records[i].values[total],c.rows[i].total);assert.equal(state.collections[0].records[i].values[c.derived],c.rows[i].billable)}
  assert.deepEqual(state.collections[0].reports,expected(c,[],3));
  const beforeUpdate=await get(),pendingRow=state.collections[0].records[2],invalidUpdate=await mutate('update',{id:pendingRow.id,values:{...data(c,2),[total]:0}});assert.equal(invalidUpdate.status,400);assert.deepEqual(await get(),beforeUpdate);
  const updated=await mutate('update',{id:pendingRow.id,values:{...data(c,2),[c.fields[2]]:2,[c.fields[5]]:5000}});assert.equal(updated.status,200,await updated.clone().text());state=await updated.json();const expectedUpdate=oracle(2,c.rows[2].input[3],c.rows[2].input[4],c.factor);assert.equal(state.collections[0].records[2].values[total],expectedUpdate[1]);assert.equal(state.collections[0].records[2].values[c.derived],expectedUpdate[0]);
  for(let i=0;i<2;i++){const res=await mutate('review',{id:state.collections[0].records[i].id,status:'approved'});assert.equal(res.status,200,await res.clone().text());state=await res.json()}
  assert.deepEqual(state.collections[0].reports,expected(c,[0,1],1));
  for(const [i,def] of col.schema.reports.entries()){const res=await run(def.id);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');const report=await res.json();assert.deepEqual(report,{version:1,publicAccess:false,sourceRevision:1,revision:state.revision,collectionId:col.id,report:def,rows:expected(c,[0,1],1)[i].rows});assert(!JSON.stringify(report).includes(c.rows[0].input[0]))}
  const access=await rt.getAccess('owner',id);await rt.mutateAccess('owner',id,{action:'grant',accountId:ids.employee,role:'employee',collectionIds:[col.id],expectedRevision:access.revision,sourceRevision:1,approved:true});assert.equal((await run(c.reportId,'employee')).status,404);const portal=await rt.getPortal('employee',id);assert(!portal.collections[0].reports&&!portal.collections[0].schema.reports);
  await rt.flushTraffic();const reopened=await createPersistentRuntime(config);assert.deepEqual((await reopened.getCollections('owner',id)).collections,state.collections);await reopened.flushTraffic();
  const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),html=await (await request('/sites/'+id+'/'+c.path,{token:null})).text();assert(!html.includes(c.report)&&!html.includes(col.id)&&!html.includes(c.rows[0].input[0]));
  assert.equal((await request('/sites/'+id+'/collections/'+col.id+'/reports/'+c.reportId,{token:null})).status,404);await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});assert.equal((await request('/sites/'+id+'/'+c.path,{token:null})).status,404);
  const qa=await rt.testCollections('owner',id,{sourceRevision:1});assert.equal(qa.status,'passed',JSON.stringify(qa.tests));assert(qa.tests.some(r=>r.code==='owner-report-results'&&r.status==='passed'));assert(qa.tests.some(r=>r.code==='owner-report-access'&&r.status==='passed'));
 }
});
test('public visitor request computes capped amounts on server without exposing private state',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v164-public-')),config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 const rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const prompt=p.replace('private data collection','public request data collection').split('\n').filter(l=>!l.includes('Create an owner report')).join('\n');
 const {job}=await rt.generate('owner',{name:'Public requests QA',language:'en',prompt}),id=job.id;
 const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const state=()=>rt.getCollections('owner',id),before=await state(),col=before.collections[0];
 const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
 const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),path='/sites/'+id+'/requests.html';
 const html=await fetch(base+path).then(r=>r.text());assert(html.includes('name="f_quantity"'));assert(!html.includes('name="f_total"')&&!html.includes('name="f_billable"'));
 const post=values=>fetch(base+'/sites/'+id+'/collect/'+col.id,{method:'POST',body:new URLSearchParams({release:release.release,requestId:randomUUID(),consent:'on',...Object.fromEntries(Object.entries(values).map(([k,v])=>['f_'+k,String(v)]))})});
 const value=data(cases.en,0);
 assert.equal((await post({...value,budget:1})).status,422);assert.equal((await post({...value,total:1})).status,400);assert.deepEqual(await state(),before);
 const good=await post(value);assert.equal(good.status,200,await good.clone().text());assert(!(await good.text()).includes(value.code));
 const row=(await state()).collections[0].records[0];assert.equal(row.values.total,cases.en.rows[0].total);assert.equal(row.values.billable,12);assert.equal(row.origin,'visitor');assert.equal(row.status,'pending');
 assert(!(await fetch(base+path).then(r=>r.text())).includes(value.code));
 await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});assert.equal((await fetch(base+path)).status,404);
});
