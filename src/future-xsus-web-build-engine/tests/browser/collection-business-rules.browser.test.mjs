import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {JSDOM} from 'jsdom';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {businessCases} from '../fixtures/v6-business-rules-fixtures.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
for(const [language,c] of Object.entries(businessCases))test('real HTTP server authoritative collection calculations and rejection '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-business-v6-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port,headers={Authorization:'Bearer owner','Content-Type':'application/json'},response=await fetch(base+'/projects',{method:'POST',headers,body:JSON.stringify({name:'QA V6 Business',language,prompt:c.prompt})});assert.equal(response.status,201,await response.clone().text());const {job}=await response.json(),id=job.id,endpoint=base+'/projects/'+id+'/collections';
 const call=(token,body)=>fetch(endpoint,{headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal((await call(null)).status,401);assert.equal((await call('other')).status,404);
 let data=await(await call('owner')).json(),collection=data.collections[0],req=(action,payload,requestId=randomUUID())=>({action,collectionId:collection.id,payload,sourceRevision:0,expectedRevision:data.revision,requestId});
 const bad=await call('owner',req('create',{values:c.bad}));assert.equal(bad.status,422);assert.equal((await bad.json()).error,'Business rule rejected');
 assert.equal((await call('owner',req('create',{values:{...c.input,...c.computed}}))).status,400);
 assert.deepEqual(await(await call('owner')).json(),data);
 const created=await call('owner',req('create',{values:c.input}));assert.equal(created.status,200,await created.clone().text());data=await created.json();delete data.replayed;
 const record=data.collections[0].records[0];assert.deepEqual(record.values,{...c.input,...c.computed});assert.equal(record.status,'pending');
 const badUpdate=await call('owner',req('update',{id:record.id,values:c.bad}));assert.equal(badUpdate.status,422);assert.deepEqual(await(await call('owner')).json(),data);
 const update=await call('owner',req('update',{id:record.id,values:c.updated}));assert.equal(update.status,200);data=await update.json();assert.deepEqual(data.collections[0].records[0].values,{...c.updated,...c.updatedComputed});
 const opts={expectedRelease:null,sourceRevision:0,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};assert((await runtime.checkPublication('owner',id,opts)).ready);
 if(language==='en'){
  const batch=await runtime.previewPublication('owner',id,{...opts,paths:[c.path]});
  assert.equal(batch.pages[0].behavior.collectionCases,4);
  let resolve;const receipt=new Promise(r=>resolve=r),preview=new JSDOM(batch.pages[0].html,{runScripts:'dangerously',pretendToBeVisual:true,beforeParse:w=>{w.postMessage=data=>{if(data?.type==='xsus-behavior-v1'||data?.type==='xsus-behavior-v3')resolve(data)}}});t.after(()=>preview.window.close());
  let timer;const report=await Promise.race([receipt,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Missing collection form QA receipt')),3000)})]).finally(()=>clearTimeout(timer));
  assert.equal(report.passed,4);assert.equal(report.failed,0);assert(preview.window.document.querySelector('form button[type=submit]').disabled);
 }
 const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),site=base+'/sites/'+id+'/'+c.path;
 const published=await fetch(site);assert.equal(published.status,200);const page=new JSDOM(await published.text());t.after(()=>page.window.close());
 if(language==='en'){
  const form=page.window.document.querySelector('form[action*="/collect/"]');assert(form);assert.equal(form.querySelector('[name="f_total"]'),null);assert.equal(form.querySelector('[name="f_discount"]'),null);
  const post=values=>fetch(base+'/sites/'+id+'/collect/'+collection.id,{method:'POST',body:new URLSearchParams({release:release.release,requestId:randomUUID(),consent:'on',...Object.fromEntries(Object.entries(values).map(([k,v])=>['f_'+k,String(v)]))})});
  assert.equal((await post(c.bad)).status,422);assert.equal((await post({...c.input,total:1})).status,400);
  const received=await post(c.input);assert.equal(received.status,200);const text=await received.text();assert(text.includes('awaits owner review'));
  data=await(await call('owner')).json();assert.deepEqual(data.collections[0].records[1].values,{...c.input,...c.computed});
  // No submitted private request data embedded in the published site.
  const snapshot=await fetch(site).then(r=>r.text());assert(!snapshot.includes(data.collections[0].records[1].id));
 }else assert.equal(page.window.document.querySelector('[data-xs-collection]'),null);
 await runtime.mutatePublication('owner',id,{...opts,action:'unpublish',expectedRelease:release.release});
 const restarted=await createPersistentRuntime(config);const after=await restarted.getCollections('owner',id);assert.deepEqual(after.collections[0].records,data.collections[0].records);await restarted.flushTraffic();
});
