import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {JSDOM} from 'jsdom';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {cases,transport,payload} from '../fixtures/v13-business-logic-fixtures.mjs';
for(const [language,c] of Object.entries(cases))test('V13.5 conditional obligations via real HTTP, persistence and isolation '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v135-http-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port,headers={Authorization:'Bearer owner','Content-Type':'application/json'},response=await fetch(base+'/projects',{method:'POST',headers,body:JSON.stringify({name:'QA V13.5',language,prompt:c.base+'\n'+c.heading})});
 assert.equal(response.status,201,await response.clone().text());const {job}=await response.json(),id=job.id,endpoint=base+'/projects/'+id+'/collections';
 const call=(token,body)=>fetch(endpoint,{headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal((await call(null)).status,401);assert.equal((await call('other')).status,404);
 let data=await(await call('owner')).json(),collection=data.collections[0],req=(action,payload)=>({action,collectionId:collection.id,payload,sourceRevision:0,expectedRevision:data.revision,requestId:randomUUID()});
 const invalid=[payload(c,1,null),payload(c,1,'   '),payload(c,1,'QA address',5,12,59),payload(c,0,null,11)];
 for(const values of invalid){const bad=await call('owner',req('create',{values}));assert.equal(bad.status,422);assert.equal((await bad.json()).error,'Business rule rejected');assert.deepEqual(await(await call('owner')).json(),data)}
 assert.equal((await call('owner',req('create',{values:{...payload(c,1,'QA address'),[c.keys[5]]:1}}))).status,400);
 const saved=await call('owner',req('create',{values:payload(c,0,null)}));assert.equal(saved.status,200,await saved.clone().text());data=await saved.json();delete data.replayed;
 const row=data.collections[0].records[0];assert.equal(row.values[c.keys[5]],60);assert.equal(row.values[c.keys[1]],null);
 for(const values of invalid){assert.equal((await call('owner',req('update',{id:row.id,values}))).status,422);assert.deepEqual(await(await call('owner')).json(),data)}
 const updated=await call('owner',req('update',{id:row.id,values:payload(c,1,'QA address')}));assert.equal(updated.status,200,await updated.clone().text());data=await updated.json();delete data.replayed;
 assert.equal(data.collections[0].records[0].values[c.keys[1]],'QA address');assert.equal(data.collections[0].records[0].values[c.keys[5]],60);
 const opts={expectedRelease:null,sourceRevision:0,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,JSON.stringify(proof));
 const url=base+'/sites/'+id+'/'+c.path;assert.equal((await fetch(url)).status,404);
 const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),page=await fetch(url);assert.equal(page.status,200);
 const dom=new JSDOM(await page.text());t.after(()=>dom.window.close());
 if(language==='en'){
  const form=dom.window.document.querySelector('form[action*="/collect/"]');assert(form);assert.equal(form.querySelectorAll('.xs-business-obligation').length,2);assert.equal(form.querySelector('[name="f_total"]'),null);
  const post=values=>fetch(base+'/sites/'+id+'/collect/'+collection.id,{method:'POST',body:new URLSearchParams({release:release.release,requestId:randomUUID(),consent:'on',...Object.fromEntries(Object.entries(values).filter(([,v])=>v!==null).map(([k,v])=>['f_'+k,String(v)]))})});
  for(const values of invalid)assert.equal((await post(values)).status,422);
  assert.equal((await post({...payload(c,1,'QA address'),total:1})).status,400);
  assert.deepEqual(await(await call('owner')).json(),data);
  assert.equal((await post(payload(c,1,'QA address'))).status,200);
  data=await(await call('owner')).json();assert.equal(data.collections[0].records[1].values.total,60);
 }else assert.equal(dom.window.document.querySelector('form[action*="/collect/"]'),null);
 assert(!(await fetch(url).then(r=>r.text())).includes('QA address'));
 await runtime.mutatePublication('owner',id,{...opts,action:'unpublish',expectedRelease:release.release});assert.equal((await fetch(url)).status,404);
 await runtime.flushTraffic();const restarted=await createPersistentRuntime(config);const after=await restarted.getCollections('owner',id);assert.deepEqual(after.collections[0].records,data.collections[0].records);await restarted.flushTraffic();
});
