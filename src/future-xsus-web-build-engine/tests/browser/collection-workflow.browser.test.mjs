import test from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {importArchive} from '../../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {cases as structuredCases} from '../fixtures/v6-workflow-fixtures.mjs';
import {cases as naturalCases} from '../fixtures/v14-natural-relations-fixtures.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
async function setup(t){
 const directory=await mkdtemp(join(tmpdir(),'xsus-workflow-v6-')),accounts=Object.fromEntries(['owner','employee','other'].map(x=>[x,randomUUID()])),config={directory,verifyIdentity:async token=>accounts[token]?{id:accounts[token]}:null,generate:input=>generateFromPrompt(input,transport)},runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port;
 const call=(token,path,body)=>fetch(base+path,{headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 const json=async(token,path,body,status=200)=>{const r=await call(token,path,body);assert.equal(r.status,status,await r.clone().text());return r.json()};
 const generate=async(prompt,language)=>{const {job}=await json('owner','/projects',{name:'QA Workflow',language,prompt},201);await runtime.saveVersion('owner',job.id,importArchive((await runtime.download('owner',job.id)).archive).files,0);return job.id};
 return {config,runtime,accounts,call,json,generate,base}
}
for(const [format,cases] of Object.entries({structured:structuredCases,natural:naturalCases}))for(const [language,c] of Object.entries(cases))test('HTTP multi-page approval workflow, role scope, atomic stock and persistence '+format+' '+language,async t=>{
 const {config,runtime,accounts,call,json,generate}=await setup(t),id=await generate(c.prompt,language),ep='/projects/'+id+'/collections',access='/projects/'+id+'/access',portal='/projects/'+id+'/portal';
 let data=await json('owner',ep);assert.equal(data.collections.length,4);const collection=title=>data.collections.find(x=>x.schema.title===title);
 assert.notEqual(collection(c.request).path,collection(c.order).path);assert.notEqual(collection(c.order).path,collection(c.dispatch).path);
 const input=(title,action,payload,requestId=randomUUID(),revision=data.revision)=>({action,collectionId:collection(title).id,payload,sourceRevision:1,expectedRevision:revision,requestId});
 async function mutate(title,action,payload){data=await json('owner',ep,input(title,action,payload));return collection(title).records.at(-1)?.id}
 async function rejected(title,action,payload,status,code){const before=await json('owner',ep);const e=await json('owner',ep,input(title,action,payload),status);assert.equal(e.error,code);assert.deepEqual(await json('owner',ep),before)}
 const product=await mutate(c.product,'create',{values:{[c.code]:'QA-STOCK',[c.stock]:5,[c.price]:12.5}});await mutate(c.product,'review',{id:product,status:'approved'});
 const stock=()=>collection(c.product).records[0].availability[c.stock].available;
 assert.equal(stock(),5);
 const invalid=await mutate(c.request,'create',{values:{[c.code]:'QA-LIMIT',[c.p]:product,[c.q]:11}});
 await rejected(c.request,'review',{id:invalid,status:'approved'},400,'Invalid input');assert.equal(collection(c.order).records.length,0);assert.equal(stock(),5);
 const rejectedRequest=await mutate(c.request,'create',{values:{[c.code]:'QA-REJECT',[c.p]:product,[c.q]:2}});await mutate(c.request,'review',{id:rejectedRequest,status:'rejected'});assert.equal(collection(c.order).records.length,0);
 const request=await mutate(c.request,'create',{values:{[c.code]:'QA-1',[c.p]:product,[c.q]:3}});
 const ids=titles=>titles.map(x=>collection(x).id);let admin=await json('owner',access);
 async function grant(titles){admin=await json('owner',access,{action:'grant',accountId:accounts.employee,role:'employee',collectionIds:ids(titles),expectedRevision:admin.revision,sourceRevision:1,approved:true});return json('employee',portal)}
 let member=await grant([c.request,c.product]);
 let staffReview={...input(c.request,'review',{id:request,status:'approved'},randomUUID(),member.revision),accessRevision:member.accessRevision};
 assert.equal((await call('employee',portal,staffReview)).status,404);assert.equal((await json('owner',ep)).collections.find(x=>x.id===collection(c.request).id).records.find(x=>x.id===request).status,'pending');
 member=await grant([c.request,c.product,c.order]);staffReview={...input(c.request,'review',{id:request,status:'approved'},randomUUID(),member.revision),accessRevision:member.accessRevision};
 const created=await json('employee',portal,staffReview);assert.equal(created.collections.find(x=>x.id===collection(c.order).id).records.length,1);data=await json('owner',ep);
 const row=collection(c.order).records[0];assert.equal(row.origin,'workflow');assert.equal(row.status,'pending');assert.equal(row.values[c.via1],request);assert.equal(row.values[c.total],37.5);assert.equal(stock(),5);
 const replay=await json('employee',portal,staffReview);assert.equal(replay.revision,data.revision);assert.equal(replay.collections.find(x=>x.id===collection(c.order).id).records.length,1);
 await rejected(c.order,'create',{values:{[c.via1]:request,[c.code]:'forged',[c.p]:product,[c.q]:1}},409,'Invalid collection transition');
 await rejected(c.order,'update',{id:row.id,values:{[c.via1]:request,[c.code]:'forged',[c.p]:product,[c.q]:1}},409,'Invalid collection transition');
 await rejected(c.order,'delete',{id:row.id,approved:true},409,'Invalid collection transition');
 const staffOrder={...input(c.order,'review',{id:row.id,status:'approved'},randomUUID(),data.revision),accessRevision:member.accessRevision};
 assert.equal((await call('employee',portal,staffOrder)).status,404);data=await json('owner',ep);assert.equal(stock(),5);assert.equal(collection(c.dispatch).records.length,0);
 member=await grant([c.request,c.product,c.order,c.dispatch]);const staffOrder2={...input(c.order,'review',{id:row.id,status:'approved'},randomUUID(),member.revision),accessRevision:member.accessRevision};
 member=await json('employee',portal,staffOrder2);data=await json('owner',ep);
 const dispatch=collection(c.dispatch).records[0];assert.equal(dispatch.origin,'workflow');assert.equal(dispatch.status,'pending');assert.equal(dispatch.values[c.via2],row.id);assert.equal(dispatch.values[c.amount],37.5);assert.equal(stock(),2);
 const second=await mutate(c.request,'create',{values:{[c.code]:'QA-2',[c.p]:product,[c.q]:3}});await mutate(c.request,'review',{id:second,status:'approved'});
 const secondOrder=collection(c.order).records.find(r=>r.values[c.via1]===second);await rejected(c.order,'review',{id:secondOrder.id,status:'approved'},409,'Insufficient collection capacity');assert.equal(collection(c.dispatch).records.length,1);assert.equal(stock(),2);
 member=await json('employee',portal);await json('employee',portal,{...input(c.dispatch,'review',{id:dispatch.id,status:'approved'},randomUUID(),member.revision),accessRevision:member.accessRevision});data=await json('owner',ep);assert.equal(collection(c.dispatch).records[0].status,'approved');
 assert.equal((await call('other',portal)).status,404);await rejected(c.request,'delete',{id:request,approved:true},409,'Related record in use');await rejected(c.order,'cancel',{id:row.id,approved:true},409,'Related record in use');
 const restarted=await createPersistentRuntime(config);const after=await restarted.getCollections('owner',id);assert.deepEqual(after,data);await restarted.flushTraffic();
});
test('public visitor request stays pending; approval alone creates private downstream record',async t=>{
 const {runtime,generate,base,json}=await setup(t),id=await generate('Create a website with 2 pages: Home, Work. No online payments.\nData collection: Requests\nFields: Code = text; Name = text\nAccess: public requests\nRules: unique Code; maximum 30\nData collection: Work\nFields: Request = Reference(Requests|Code); Name = text\nAccess: private\nRules: maximum 30\nWorkflow: After approval of Request; Copy Name from Name\nCollection page: Work','en'),ep='/projects/'+id+'/collections';
 let data=await json('owner',ep),source=data.collections.find(x=>x.schema.title==='Requests'),target=data.collections.find(x=>x.schema.title==='Work');
 const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};assert((await runtime.checkPublication('owner',id,opts)).ready);const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
 const requestResponse=await fetch(base+'/sites/'+id+'/collect/'+source.id,{method:'POST',body:new URLSearchParams({release:release.release,requestId:randomUUID(),consent:'on',f_code:'QA-VISITOR',f_name:'Synthetic Visitor'})});assert.equal(requestResponse.status,200);
 data=await json('owner',ep);source=data.collections.find(x=>x.id===source.id);assert.equal(source.records[0].status,'pending');assert.equal(data.collections.find(x=>x.id===target.id).records.length,0);
 data=await json('owner',ep,{action:'review',collectionId:source.id,expectedRevision:data.revision,sourceRevision:1,requestId:randomUUID(),payload:{id:source.records[0].id,status:'approved'}});
 target=data.collections.find(x=>x.id===target.id);assert.equal(target.records[0].values.name,'Synthetic Visitor');assert.equal(target.records[0].status,'pending');
 const publicPage=await fetch(base+'/sites/'+id+'/'+target.path);assert.equal(publicPage.status,200);const html=await publicPage.text();assert(!html.includes('Synthetic Visitor')&&!html.includes(target.records[0].id));await runtime.mutatePublication('owner',id,{...opts,action:'unpublish',expectedRelease:release.release});
});
test('fan-out approval rolls back all successors on failure and invalid source cannot bypass workflow',async t=>{
 const {runtime,generate,json}=await setup(t),id=await generate('Create a website with 3 pages: Home, Packing, Shipping. No online payments.\nData collection: Requests\nFields: Code = text; Quantity = integer 1-10\nAccess: private\nRules: unique Code; maximum 30\nData collection: Packing\nFields: Request = Reference(Requests|Code); Quantity = integer 1-10\nAccess: private\nRules: maximum 30\nWorkflow: After approval of Request; Copy Quantity from Quantity\nCollection page: Packing\nData collection: Shipping\nFields: Request = Reference(Requests|Code); Quantity = integer 1-5\nAccess: private\nRules: maximum 30\nWorkflow: After approval of Request; Copy Quantity from Quantity\nCollection page: Shipping','en'),ep='/projects/'+id+'/collections';
 let data=await json('owner',ep),source=data.collections.find(x=>x.schema.title==='Requests');
 const input=(action,payload,sourceRevision=data.sourceRevision)=>({action,collectionId:source.id,expectedRevision:data.revision,requestId:randomUUID(),sourceRevision,payload});
 data=await json('owner',ep,input('create',{values:{code:'QA-FANOUT',quantity:7}}));const row=data.collections.find(x=>x.id===source.id).records[0];
 const denied=await json('owner',ep,input('review',{id:row.id,status:'approved'}),400);assert.equal(denied.error,'Invalid input');
 data=await json('owner',ep);assert.equal(data.collections.find(x=>x.id===source.id).records[0].status,'pending');assert.equal(data.collections.filter(x=>x.id!==source.id).flatMap(x=>x.records).length,0);
 data=await json('owner',ep,input('update',{id:row.id,values:{code:'QA-FANOUT',quantity:4}}));
 const v=await runtime.getVersion('owner',id,1),files={...v.files};const page=data.collections.find(x=>x.schema.title==='Shipping').path;files[page]=files[page].replace('data-xs-collection=','data-xs-collection-invalid=');
 await runtime.saveVersion('owner',id,files,1);const invalid=await json('owner',ep);assert.equal(invalid.sourceRevision,2);data=invalid;
 assert.equal((await json('owner',ep,input('review',{id:row.id,status:'approved'}),409)).error,'Invalid collection source');
 await runtime.restoreVersion('owner',id,1,2);data=await json('owner',ep);assert.equal(data.sourceRevision,3);
 data=await json('owner',ep,input('review',{id:row.id,status:'approved'}));assert.equal(data.collections.filter(x=>x.id!==source.id).flatMap(x=>x.records).length,2);
});
