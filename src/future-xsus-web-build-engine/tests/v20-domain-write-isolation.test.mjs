import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID,createHash} from 'node:crypto';
import {request} from 'node:http';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {pageWebsiteFeature} from '../website-operations.mjs';
const main='future-xsus-web-build-engine.onrender.com',custom='qa-race.example.com',managed='qa-race.sites.xsusstudio.com';
const core={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a restaurant website. No online payments.\nBusiness goals: receive contact requests, accept reservation requests, accept order requests, manage stock\nData collection: Work requests\nFields: Customer = text; Email = email; Budget = decimal 0-1000\nAccess: public requests\nRules: unique Email; maximum 20';
async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'xs-v207-'));let now=Date.now(),routeObserved;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,core),domainAdapters:{clock:()=>now,verify:async()=>({status:'verified'}),probe:async()=>({status:'verified'})},subdomainAdapters:{clock:()=>now,probe:async()=>({status:'verified'})}});
 // Synchronize at the real route lookup, before the remainder of a streamed
 // form is received. The actual gateway/runtime and all stores remain active.
 const gateway=createPersistentGateway({runtime:{...runtime,async domainRoute(host,path){const result=await runtime.domainRoute(host,path);if(routeObserved){routeObserved(result);routeObserved=null}return result}},primaryHost:main,allowedOrigins:['https://xsusstudio.com']});
 await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));const port=gateway.server.address().port;
 t.after(async()=>{await new Promise(r=>{gateway.server.close(r);gateway.server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 async function create(owner){
  const id=(await runtime.generate(owner,{name:'QA '+owner,prompt,language:'en'})).job.id;
  const files=importArchive((await runtime.download(owner,id)).archive).files;await runtime.saveVersion(owner,id,files,0);
  let ops=await runtime.getOperations(owner,id);const mutate=async(action,payload)=>{ops=await runtime.mutateOperations(owner,id,{action,payload,sourceRevision:1,expectedRevision:ops.revision,requestId:randomUUID()})};
  await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:20}});
  await mutate('catalog.create',{name:'QA product',description:'QA',priceMinor:1200,currency:'EUR',stock:10});
  const collection=(await runtime.getCollections(owner,id)).collections[0].id;
  const pub=await runtime.mutatePublication(owner,id,{action:'publish',approved:true,sourceRevision:1,operationsRevision:ops.revision,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false});
  assert(pub.published);return {owner,id,pub,collection,sku:ops.catalog[0].id}
 }
 const a=await create('owner'),b=await create('other');
 const binding=async(p,host)=>{
  if(host===managed){
   const old=(await runtime.getDomain(p.owner,p.id)).managedSubdomain;
   const reserved=(await runtime.mutateDomain(p.owner,p.id,{action:'reserve-subdomain',label:'qa-race',expectedRevision:old.revision})).managedSubdomain;
   return (await runtime.mutateDomain(p.owner,p.id,{action:'activate-subdomain',approved:true,expectedRevision:reserved.revision})).managedSubdomain
  }
  const begun=await runtime.mutateDomain(p.owner,p.id,{action:'begin',domain:host,expectedRevision:0});
  const verified=await runtime.mutateDomain(p.owner,p.id,{action:'verify',expectedRevision:begun.revision});
  return runtime.mutateDomain(p.owner,p.id,{action:'activate',approved:true,expectedRevision:verified.revision})
 };
 const disconnect=async(p,host)=>{
  const d=await runtime.getDomain(p.owner,p.id);
  return runtime.mutateDomain(p.owner,p.id,host===managed?{action:'release-subdomain',approved:true,expectedRevision:d.managedSubdomain.revision}:{action:'disconnect',approved:true,expectedRevision:d.revision})
 };
 const form=(p,kind)=>new URLSearchParams({release:p.pub.release,requestId:randomUUID(),...(kind==='collect'?{consent:'on',f_customer:'QA synthetic',f_email:randomUUID()+'@example.invalid',f_budget:'120.5'}:{name:'QA synthetic',email:'qa@example.invalid',...(kind==='contact'?{message:'QA message'}:kind==='booking'?{slot:new Date(Date.now()+86400000).toISOString().slice(0,10)+'T12:00',quantity:'1'}:{consent:'on',['qty-'+p.sku]:'1'})})}).toString();
 const path=(p,kind)=>kind==='collect'?'collect/'+p.collection:kind;
 const call=(host,path,body,token)=>new Promise((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',port,path,method:body===undefined?'GET':'POST',headers:{Host:host,...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/x-www-form-urlencoded','Content-Length':Buffer.byteLength(body)})}},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,text:Buffer.concat(chunks).toString(),headers:res.headers}))});req.on('error',reject);req.end(body)
 });
 function paused(host,p,kind){
  const payload=form(p,kind);let resolveResponse,rejectResponse;const result=new Promise((r,j)=>{resolveResponse=r;rejectResponse=j});
  const routed=new Promise(r=>routeObserved=r);
  const req=request({hostname:'127.0.0.1',port,path:'/'+path(p,kind),method:'POST',headers:{Host:host,'Content-Type':'application/x-www-form-urlencoded','Content-Length':Buffer.byteLength(payload)}},res=>{const parts=[];res.on('data',c=>parts.push(c));res.on('end',()=>resolveResponse({status:res.statusCode,text:Buffer.concat(parts).toString()}))});
  req.on('error',rejectResponse);req.write(payload.slice(0,1));
  return {routed,finish:()=>{req.end(payload.slice(1));return result}}
 }
 const state=async p=>{const operations=await runtime.getOperations(p.owner,p.id);delete operations.administration.asOf;return {operations,collections:await runtime.getCollections(p.owner,p.id),analytics:(await runtime.getAnalytics(p.owner,p.id)).advanced,archive:(await runtime.download(p.owner,p.id)).sha256,source:createHash('sha256').update(JSON.stringify((await runtime.getVersion(p.owner,p.id,1)).files)).digest('hex')}};
 return {runtime,a,b,binding,disconnect,call,paused,form,path,state,advance:ms=>now+=ms}
}
for(const host of [custom,managed])test('V20.7 '+host+' rejects all four in-flight visitor writes on withdrawal/rebinding; legit fresh submissions still work',async t=>{
 const f=await fixture(t);await f.binding(f.a,host);
 const beforeA=await f.state(f.a),beforeB=await f.state(f.b);
 for(const kind of ['contact','booking','order','collect']){
  const pending=f.paused(host,f.a,kind);assert.equal((await pending.routed).project,f.a.id);
  await f.disconnect(f.a,host);
  // A rebind to the same project must not revive the stale authorization.
  // For a customer domain the revision may reset, so the proof also matters.
  if(kind!=='collect')await f.binding(f.a,host);
  const denied=await pending.finish();assert.equal(denied.status,404,kind);assert.deepEqual(JSON.parse(denied.text),{error:'Not found'});
  assert.deepEqual(await f.state(f.a),beforeA);assert.deepEqual(await f.state(f.b),beforeB);
 }
 assert.equal((await f.call(host,'/')).status,404);
 await f.binding(f.a,host);
 for(const kind of ['contact','booking','order','collect']){
  const result=await f.call(host,'/'+f.path(f.a,kind),f.form(f.a,kind));assert.equal(result.status,200,kind);assert.equal(result.headers['cache-control'],'no-store');assert.doesNotMatch(result.text,/bindingStamp|qa@example.invalid/)
 }
 const after=await f.state(f.a);assert.equal(after.operations.contacts.length,1);assert.equal(after.operations.reservations.length,1);assert.equal(after.operations.orders.length,1);assert.equal(after.collections.collections[0].records.length,1);assert.deepEqual(await f.state(f.b),beforeB);
});
test('V20.7 custom domain reassigned to another owner during upload cannot create a record in either tenant',async t=>{
 const f=await fixture(t);await f.binding(f.a,custom);const a=await f.state(f.a),b=await f.state(f.b);
 const pending=f.paused(custom,f.a,'contact');assert.equal((await pending.routed).project,f.a.id);
 await f.disconnect(f.a,custom);await f.binding(f.b,custom);
 assert.equal((await pending.finish()).status,404);assert.deepEqual(await f.state(f.a),a);assert.deepEqual(await f.state(f.b),b);
 assert.equal((await f.call(custom,'/contact',f.form(f.a,'contact'))).status,409); // old release
 assert.equal((await f.call(custom,'/contact',f.form(f.b,'contact'))).status,200);
 assert.equal((await f.state(f.b)).operations.contacts.length,1);assert.deepEqual(await f.state(f.a),a);
});
test('V20.7 expired binding during upload fails closed without changing platform access',async t=>{
 const f=await fixture(t);await f.binding(f.a,managed);const before=await f.state(f.a);
 const pending=f.paused(managed,f.a,'contact');assert.equal((await pending.routed).project,f.a.id);f.advance(86400001);
 assert.equal((await pending.finish()).status,404);assert.deepEqual(await f.state(f.a),before);
 assert.equal((await f.call(main,'/sites/'+f.a.id+'/contact',f.form(f.a,'contact'))).status,200);
 assert.equal((await f.state(f.a)).operations.contacts.length,1);
});
test('V20.7 authenticated route matrix denies foreign or anonymous callers before parsing or allocating mutations',async t=>{
 const f=await fixture(t);const before=await f.state(f.a),routes=['','/download','/versions','/versions/1','/memory/clear','/regenerate','/regenerate/quality','/operations','/publication','/publication/check','/publication/preview','/domain','/backups','/backups/'+randomUUID()+'/download','/manage','/media','/monitoring','/analytics','/seo-intelligence','/collections','/collections/'+f.a.collection+'/reports/qa','/generated-apis/qa/pages/1','/generated-dashboards/qa','/access','/portal','/business-access','/business-portal','/collection-tests'];
 for(const suffix of routes){
  const url='/projects/'+f.a.id+suffix;
  for(const [token,status] of [['other',404],[undefined,401]]){
   const get=await f.call(main,url,undefined,token);assert.equal(get.status,status,suffix);
   const post=await f.call(main,url,'malformed',token);assert.equal(post.status,status,suffix);
   assert.deepEqual(JSON.parse(get.text),{error:status===404?'Not found':'Unauthorized'});assert.deepEqual(JSON.parse(post.text),JSON.parse(get.text))
  }
 }
 assert.deepEqual(await f.state(f.a),before);assert.equal((await f.call(main,'/projects/'+f.a.id,undefined,'owner')).status,200);assert.equal((await f.call(main,'/projects/'+f.b.id,undefined,'other')).status,200);
});

test('individual product routes on verified custom and managed domains remain clean and project scoped',async t=>{
 const f=await fixture(t);for(const host of [custom,managed]){
  await f.binding(f.a,host);
  const files=(await f.runtime.getVersion(f.a.owner,f.a.id,1)).files,menuPath=Object.keys(files).find(path=>path.endsWith('.html')&&pageWebsiteFeature(path,files[path],'catalog'));assert(menuPath);
  const catalog=await f.call(host,'/'+menuPath);assert.equal(catalog.status,200);
  const path=/href="(\/__xsus-product\/[a-f0-9]{32}\.html)"/.exec(catalog.text)?.[1];assert(path);
  const detail=await f.call(host,path);assert.equal(detail.status,200);assert.equal(detail.headers['x-xsus-release'],f.a.pub.release);
  assert.match(detail.text,/data-xs-product-detail="1"/);assert.match(detail.text,/QA product/);assert.match(detail.text,/action="\/order"/);assert.doesNotMatch(detail.text,/href="\/sites\/|action="\/sites\//);assert.match(detail.text,new RegExp('href="/'+menuPath+'"'));
  const other=await f.call(main,'/sites/'+f.b.id+path);assert.equal(other.status,404);
  await f.disconnect(f.a,host);assert.equal((await f.call(host,path)).status,404);
 }
});
