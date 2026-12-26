import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../../intelligence.mjs';import {createPersistentRuntime} from '../../persistent-runtime.mjs';import {createPersistentGateway} from '../../persistent-gateway.mjs';import {sq} from '../fixtures/relational-collection-fixtures.mjs';
import {JSDOM} from 'jsdom';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
test('authenticated HTTP relational workflow preserves records and keeps linked data off public pages',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-relational-http-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 let runtime=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port,headers={Authorization:'Bearer owner','Content-Type':'application/json'},created=await fetch(base+'/projects',{method:'POST',headers,body:JSON.stringify({name:'QA Relations',language:'sq',prompt:sq})});assert.equal(created.status,201,await created.clone().text());const {job}=await created.json(),id=job.id,endpoint=base+'/projects/'+id+'/collections';
 const call=(token,body)=>fetch(endpoint,{headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal((await call(null)).status,401);assert.equal((await call('other')).status,404);
 let data=await(await call('owner')).json();assert.equal(data.collections.length,4);const collection=title=>data.collections.find(c=>c.schema.title===title);
 const req=(title,action,payload)=>({action,collectionId:collection(title).id,payload,sourceRevision:0,expectedRevision:data.revision,requestId:randomUUID()});
 async function change(title,action,payload){const r=await call('owner',req(title,action,payload));assert.equal(r.status,200,await r.clone().text());data=await r.json();return collection(title).records.at(-1)?.id}
 const customer=await change('Klientët','create',{values:{emri:'QA Person',email:'qa-relations@example.invalid'}}),product=await change('Produktet','create',{values:{kodi:'QA-SKU',emri:'QA Product',cmimi:12.5}});
 const values={klienti:customer,produkti:product,sasia:3},orderReq=()=>req('Porositë','create',{values});
 assert.equal((await call('owner',orderReq())).status,409);
 await change('Klientët','review',{id:customer,status:'approved'});await change('Produktet','review',{id:product,status:'approved'});
 assert.equal((await call('other',orderReq())).status,404);
 const order=await change('Porositë','create',{values}),booking=await change('Rezervimet','create',{values:{klienti:customer,data:'2030-01-02',persona:4}});
 const rejected=await call('owner',req('Klientët','delete',{id:customer,approved:true}));assert.equal(rejected.status,409);assert.equal((await rejected.json()).error,'Related record in use');
 assert.equal((await call('owner',{...orderReq(),sourceRevision:1})).status,409);
 // A rejected delete is atomic; both relationships survive.
 data=await(await call('owner')).json();assert.equal(collection('Porositë').records[0].id,order);assert.equal(collection('Rezervimet').records[0].id,booking);
 const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 assert((await runtime.checkPublication('owner',id,opts)).ready);
 const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
 for(const path of ['index.html',collection('Rezervimet').path]){const r=await fetch(base+'/sites/'+id+'/'+path);assert.equal(r.status,200);const html=await r.text(),d=new JSDOM(html);assert.equal(d.window.document.querySelector('[data-xs-collection]'),null);assert(!html.includes(customer)&&!html.includes(product)&&!html.includes('qa-relations@example.invalid')&&!html.includes('QA-SKU'));d.window.close()}
 assert.equal((await fetch(base+'/sites/'+id+'/collect/'+collection('Porositë').id,{method:'POST',body:new URLSearchParams({release:release.release,requestId:randomUUID(),consent:'on',f_klienti:customer,f_produkti:product,f_sasia:3})})).status,404);
 await runtime.mutatePublication('owner',id,{...opts,action:'unpublish',expectedRelease:release.release});
 const restarted=await createPersistentRuntime(config),persisted=await restarted.getCollections('owner',id);assert.deepEqual(persisted.collections.find(c=>c.schema.title==='Porositë').records[0].values,values);assert.equal(persisted.collections.find(c=>c.schema.title==='Rezervimet').records[0].values.klienti,customer);await restarted.flushTraffic();
});
