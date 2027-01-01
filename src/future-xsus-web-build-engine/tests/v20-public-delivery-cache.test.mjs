import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync,brotliCompressSync,gunzipSync,brotliDecompressSync} from 'node:zlib';
import {createPublicDeliveryCache} from '../public-delivery-cache.mjs';
import {createPersistentGateway,encodePublicBody} from '../persistent-gateway.mjs';
import {createPublications} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {request} from 'node:http';
const data=Buffer.from('<html><body>'+('A realistic heading and body with more content. '.repeat(400))+'</body></html>');
const encode=async (plain,codec)=>codec==='br'?brotliCompressSync(plain):gzipSync(plain);
test('V20.6 cache uses exact bytes, scope and encoding; never shares caller-mutable buffers',async()=>{
 const c=createPublicDeliveryCache({encode});
 const a=await c.compress(data,'scope-a','gzip');assert.deepEqual(gunzipSync(a),data);a.fill(0);
 assert.deepEqual(gunzipSync(await c.compress(data,'scope-a','gzip')),data);
 const b=Buffer.from(data);b[25]=42;
 assert.deepEqual(gunzipSync(await c.compress(b,'scope-a','gzip')),b);
 assert.deepEqual(gunzipSync(await c.compress(data,'scope-b','gzip')),data);
 assert.deepEqual(brotliDecompressSync(await c.compress(data,'scope-a','br')),data);
 assert.equal(c.diagnostics().hits,1);assert.equal(c.diagnostics().misses,4);
 for(const body of [Buffer.concat([data,Buffer.from('<form method="post"></form>')]),Buffer.concat([data,Buffer.from('<input NAME = "requestId">')])]){await c.compress(body,'scope-a','gzip');await c.compress(body,'scope-a','gzip')}
 assert.equal(c.diagnostics().bypassed,4);assert.equal(c.diagnostics().entries,4);
 assert.equal((await encodePublicBody(data,'identity',c,'scope-a')).encoding,null);
});
test('V20.6 bounded LRU, coalesced in-flight work, failures do not poison or retain entries',async()=>{
 let invocations=0,release;const gate=new Promise(r=>release=r);
 const c=createPublicDeliveryCache({maxBytes:20000,maxEntries:2,maxPending:1,encode:async(p,codec)=>{invocations++;await gate;return encode(p,codec)}});
 const a=c.compress(data,'a','gzip'),b=c.compress(data,'a','gzip'),different=c.compress(data,'b','gzip');release();const values=await Promise.all([a,b,different]);assert.equal(invocations,2);assert.deepEqual(values[0],values[1]);assert.equal(c.diagnostics().coalesced,1);assert.equal(c.diagnostics().pending,0);
 await c.compress(data,'b','gzip');await c.compress(data,'c','gzip');assert.equal(c.diagnostics().entries,2);
 await c.compress(data,'a','gzip');assert.equal(c.diagnostics().entries,2);assert.equal(invocations,5);
 let fails=true;const bad=createPublicDeliveryCache({encode:async()=>{if(fails)throw Error('compression unavailable');return Buffer.from('ok')}});
 await assert.rejects(bad.compress(data,'a','gzip'),/unavailable/);assert.equal(bad.diagnostics().pending,0);assert.equal(bad.diagnostics().entries,0);fails=false;assert.equal((await bad.compress(data,'a','gzip')).toString(),'ok');
});
const pages=['index','reservations','contact'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p,body:'Confirmed '+p+' information.'}]}));
const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'V20.6 QA',pages,language:'en',design:{visualProfile:'restaurant',palette:'bistro'}})}});
async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'xs-v206-'));const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token?{id:token}:null,generate:generation,publicOrigin:'https://verified.example.test'});
 const g=createPersistentGateway({runtime});await new Promise(r=>g.server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{g.server.close(r);g.server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'V20.6 QA',prompt:'restaurant'});const id=created.job.id,base='http://127.0.0.1:'+g.server.address().port,site=base+'/sites/'+id+'/';
 const publish=input=>fetch(base+'/projects/'+id+'/publication',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({action:'publish',approved:true,includeCatalog:false,expectedRelease:null,sourceRevision:0,operationsRevision:0,indexable:false,...input})});
 const raw=(url,headers={},method='GET')=>new Promise((resolve,reject)=>{const r=request(url,{method,headers},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))});r.on('error',reject);r.end()});
 return {runtime,g,directory,id,base,site,publish,raw}
}
test('V20.6 HTTP warms only static public HTML; exact headers, fresh form tokens, unpublish and republish stay authoritative',async t=>{
 const f=await fixture(t);const one=await (await f.publish({})).json();
 assert(one.published);const headers={'Accept-Encoding':'br'};
 const a=await f.raw(f.site+'index.html',headers),b=await f.raw(f.site+'index.html',headers);
 assert.equal(a.status,200);assert.deepEqual(a.body,b.body);assert.equal(f.g.deliveryDiagnostics().hits,1);assert.equal(b.headers['cache-control'],'no-store');assert.equal(b.headers['x-xsus-release'],one.release);
 const original=await f.raw(f.site+'index.html',{'Accept-Encoding':'identity'});assert.deepEqual(brotliDecompressSync(b.body),original.body);
 const head=await f.raw(f.site+'index.html',headers,'HEAD');assert.equal(head.body.length,0);assert.equal(head.headers['content-length'],b.headers['content-length']);
 const contact1=await f.raw(f.site+'contact.html',headers),contact2=await f.raw(f.site+'contact.html',headers);
 const form1=brotliDecompressSync(contact1.body).toString(),form2=brotliDecompressSync(contact2.body).toString();
 const nonce=s=>s.match(/name="requestId" value="([^"]+)"/)?.[1];
 assert(nonce(form1));assert(nonce(form2));assert.notEqual(nonce(form1),nonce(form2));assert.equal(f.g.deliveryDiagnostics().bypassed,2);
 await f.publish({action:'unpublish',expectedRelease:one.release});assert.equal((await f.raw(f.site+'index.html',headers)).status,404);
 const state=await f.runtime.getPublication('owner',f.id);const two=await(await f.publish({expectedRelease:state.release,indexable:true})).json();assert(two.published);assert.notEqual(two.release,one.release);
 const fresh=await f.raw(f.site+'index.html',headers);assert.equal(fresh.headers['x-xsus-release'],two.release);assert.match(brotliDecompressSync(fresh.body).toString(),/name="robots" content="index,follow"/);
});
test('V20.6 read cache verifies actual publication bytes and owner per call; caller mutation, same-length corruption and removal fail closed',async t=>{
 const f=await fixture(t);await f.publish({});
 const publications=createPublications({directory:join(f.directory,'publications')});
 const file=join(f.directory,'publications',f.id+'.json'),original=await readFile(file,'utf8');
 const first=await publications.get(f.id,'owner');first.pages['index.html'].html='mutated';
 assert.notEqual((await publications.get(f.id,'owner')).pages['index.html'].html,'mutated');
 await assert.rejects(publications.get(f.id,'other'),/Not found/);
 const corrupted=original.replace('confirmed','CONFIRMED').replace('Confirmed','CONFIRMED');assert.notEqual(corrupted,original);assert.equal(corrupted.length,original.length);await writeFile(file,corrupted);await assert.rejects(publications.get(f.id,'owner'),/Invalid publication/);
 await writeFile(file,original);assert.equal((await publications.get(f.id,'owner')).published,true);
 const envelope=JSON.parse(original);envelope.data.owner='other';envelope.sha256=createHash('sha256').update(JSON.stringify(envelope.data)).digest('hex');await writeFile(file,JSON.stringify(envelope));await assert.rejects(publications.get(f.id,'owner'),/Not found/);
 await rm(file);await assert.rejects(publications.get(f.id,'other'),/Not found/);
});
test('V20.6 public booking reads only current availability; static pages do not load unrelated operations and damaged transactional data fails closed',async t=>{
 const f=await fixture(t),{randomUUID}=await import('node:crypto'),{createWebsiteOperations}=await import('../website-operations.mjs');
 let rev=0;
 const mutate=async(action,payload)=>{const r=await f.runtime.mutateOperations('owner',f.id,{action,payload,sourceRevision:0,expectedRevision:rev,requestId:randomUUID()});rev=r.revision;return r};
 const slot=new Date(Date.now()+86400000).toISOString().slice(0,10)+'T12:00';
 await mutate('booking.configure',{capacity:4});
 await mutate('contact.create',{name:'Private name',email:'private@example.invalid',message:'Private secret'});
 const pending=await mutate('booking.request',{name:'Private guest',email:'guest@example.invalid',slot,quantity:2});
 await mutate('booking.status',{id:pending.reservations[0].id,status:'confirmed'});
 const pub=await(await f.publish({operationsRevision:rev})).json();assert(pub.published);
 const store=createWebsiteOperations({directory:join(f.directory,'operations')});
 const snapshot=await store.deliverySnapshot('owner',f.id,{booking:true});assert.deepEqual(Object.keys(snapshot).sort(),['bookingSchedule','bookingTimeZone','capacity','reservations']);assert.deepEqual(snapshot.reservations,[{status:'confirmed',slot,quantity:2}]);assert.doesNotMatch(JSON.stringify(snapshot),/Private|example\.invalid/);
 const reservation=await f.raw(f.site+'reservations.html',{'Accept-Encoding':'br'});assert.equal(reservation.status,200);assert.doesNotMatch(brotliDecompressSync(reservation.body).toString(),/Private guest|guest@example/);
 const path=join(f.directory,'operations',createHash('sha256').update('owner').digest('hex'),f.id+'.json'),original=await readFile(path,'utf8');
 // A static page has no transactional dependency; booking must not silently
 // present outdated availability even when static delivery has been warmed.
 await writeFile(path,original.replace('Private secret','PRIVATE SECRET'));
 assert.equal((await f.raw(f.site+'index.html',{'Accept-Encoding':'br'})).status,200);
 assert.equal((await f.raw(f.site+'reservations.html',{'Accept-Encoding':'br'})).status,500);
 await writeFile(path,original);assert.equal((await f.raw(f.site+'reservations.html',{'Accept-Encoding':'br'})).status,200);
 assert.equal((await f.runtime.getOperations('owner',f.id)).contacts[0].message,'Private secret');
});
