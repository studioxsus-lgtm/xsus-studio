import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {cases} from '../fixtures/v6-dynamic-database-fixtures.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
for(const [language,c] of Object.entries(cases))test('real HTTP relational values, combined keys, isolation and restart '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-database-v6-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port,headers={Authorization:'Bearer owner','Content-Type':'application/json'},create=async()=>{const r=await fetch(base+'/projects',{method:'POST',headers,body:JSON.stringify({name:'QA database',language,prompt:c.prompt})});assert.equal(r.status,201,await r.clone().text());return (await r.json()).job.id};
 const id=await create(),endpoint=base+'/projects/'+id+'/collections',call=(token,body,ep=endpoint)=>fetch(ep,{headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal((await call(null)).status,401);assert.equal((await call('other')).status,404);
 let data=await(await call('owner')).json();const collection=title=>data.collections.find(r=>r.schema.title===title);
 const req=(title,action,payload,requestId=randomUUID())=>({action,collectionId:collection(title).id,payload,sourceRevision:0,expectedRevision:data.revision,requestId});
 async function mutate(title,action,payload){const r=await call('owner',req(title,action,payload));assert.equal(r.status,200,await r.clone().text());data=await r.json();return collection(title).records.at(-1)?.id}
 async function rejected(title,action,payload,status,code){const revision=data.revision;const r=await call('owner',req(title,action,payload));assert.equal(r.status,status,await r.clone().text());if(code)assert.equal((await r.json()).error,code);const unchanged=await(await call('owner')).json();assert.equal(unchanged.revision,revision);assert.deepEqual(unchanged.collections,data.collections)}
 const client=await mutate(c.client,'create',{values:c.clientInput}),product=await mutate(c.product,'create',{values:c.productInput});
 const values=(customer,item,quantity,budget)=>({[c.clientKey]:customer,[c.productKey]:item,[c.quantityKey]:quantity,[c.budgetKey]:budget});
 const order=values(client,product,4,c.rate*4);
 await rejected(c.order,'create',{values:order},409,'Related record unavailable');
 await mutate(c.client,'review',{id:client,status:'approved'});await mutate(c.product,'review',{id:product,status:'approved'});
 await rejected(c.order,'create',{values:{...order,[c.lookupKey]:1}},400);
 await rejected(c.order,'create',{values:{...order,[c.totalKey]:1}},400);
 await rejected(c.order,'create',{values:{...order,[c.budgetKey]:c.rate*4-1}},422,'Business rule rejected');
 const orderId=await mutate(c.order,'create',{values:order});
 assert.equal(collection(c.order).records[0].values[c.lookupKey],c.rate);assert.equal(collection(c.order).records[0].values[c.totalKey],c.rate*4);
 await rejected(c.order,'create',{values:{...order,[c.quantityKey]:3}},409,'Duplicate collection value');
 const secondProduct=await mutate(c.product,'create',{values:c.secondProduct});await mutate(c.product,'review',{id:secondProduct,status:'approved'});
 const secondClient=await mutate(c.client,'create',{values:c.secondClient});await mutate(c.client,'review',{id:secondClient,status:'approved'});
 const secondOrder=await mutate(c.order,'create',{values:values(client,secondProduct,2,c.rate2*2)});await mutate(c.order,'create',{values:values(secondClient,product,3,c.rate*3)});
 const rates=collection(c.order).records.map(r=>r.values[c.lookupKey]);assert.deepEqual(rates,[c.rate,c.rate2,c.rate]);
 await rejected(c.order,'update',{id:orderId,values:values(client,secondProduct,2,c.rate2*2)},409,'Duplicate collection value');
 await mutate(c.order,'update',{id:orderId,values:values(client,product,3,c.rate*3)});assert.equal(collection(c.order).records.find(r=>r.id===orderId).values[c.totalKey],c.rate*3);assert.equal(collection(c.order).records.find(r=>r.id===secondOrder).values[c.totalKey],c.rate2*2);
 await rejected(c.product,'update',{id:product,values:c.secondProduct},409,'Invalid collection transition');
 await rejected(c.product,'delete',{id:product,approved:true},409,'Related record in use');
 if(language==='en'){
  const otherId=await create(),otherEP=base+'/projects/'+otherId+'/collections',otherData=await(await call('owner',null,otherEP)).json(),target=otherData.collections.find(x=>x.schema.title===c.product);
  const post=await call('owner',{action:'create',collectionId:target.id,sourceRevision:0,expectedRevision:0,requestId:randomUUID(),payload:{values:c.productInput}},otherEP);assert.equal(post.status,200);const foreign=(await post.json()).collections.find(x=>x.id===target.id).records[0].id;
  const approved=await call('owner',{action:'review',collectionId:target.id,sourceRevision:0,expectedRevision:1,requestId:randomUUID(),payload:{id:foreign,status:'approved'}},otherEP);assert.equal(approved.status,200);
  await rejected(c.order,'create',{values:values(client,foreign,1,1000)},409,'Related record unavailable');
 }
 const opts={expectedRelease:null,sourceRevision:0,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};assert((await runtime.checkPublication('owner',id,opts)).ready);const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
 const privateIds=collection(c.order).records.map(r=>r.id);for(const path of new Set(data.collections.map(c=>c.path))){const page=await fetch(base+'/sites/'+id+'/'+path);assert.equal(page.status,200);const html=await page.text();assert(!html.includes('data-xs-collection='));for(const value of [...privateIds,client,product,c.clientInput.email])assert(!html.includes(value))}
 await runtime.mutatePublication('owner',id,{...opts,action:'unpublish',expectedRelease:release.release});
 const restarted=await createPersistentRuntime(config);const after=await restarted.getCollections('owner',id);assert.deepEqual(after.collections,data.collections);await restarted.flushTraffic();
});
test('composite uniqueness in published visitor request table, no lookup or payments',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-composite-http-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)}),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const {job}=await runtime.generate('owner',{name:'QA Rooms',language:'en',prompt:'Create a website. No online payments.\nData collection: Room requests\nFields: Room = text; Date = date\nAccess: public requests\nRules: unique together Room, Date; maximum 20'}),id=job.id,c=(await runtime.getCollections('owner',id)).collections[0],opts={expectedRelease:null,sourceRevision:0,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};
 const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
 const submit=(room,date)=>fetch('http://127.0.0.1:'+server.address().port+'/sites/'+id+'/collect/'+c.id,{method:'POST',body:new URLSearchParams({release:release.release,requestId:randomUUID(),consent:'on',f_room:room,f_date:date})});
 assert.equal((await submit('A','2031-02-03')).status,200);assert.equal((await submit('a','2031-02-03')).status,409);assert.equal((await submit('A','2031-02-04')).status,200);assert.equal((await submit('B','2031-02-03')).status,200);
 assert.equal((await runtime.getCollections('owner',id)).collections[0].records.length,3);
});
