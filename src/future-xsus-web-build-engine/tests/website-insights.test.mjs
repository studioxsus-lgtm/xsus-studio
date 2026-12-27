import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {request} from 'node:http';
import {createWebsiteInsights,summarizeWebsiteInsights} from '../website-insights.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
const a='owner',core={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const DAY=86400000;
async function directory(t){const d=await mkdtemp(join(tmpdir(),'xsus-insights-'));t.after(()=>rm(d,{force:true,recursive:true}));return d}
test('UTC hours, sources, accepted actions, missing days and durable anonymous retention',async t=>{
 const dir=await directory(t),id=randomUUID();let now=Date.parse('2027-01-02T10:00:00Z'),store=createWebsiteInsights({directory:dir,clock:()=>now});
 let v=summarizeWebsiteInsights(await store.get(id));assert.equal(v.firstDay,null);assert.equal(v.periods[7].views,0);assert.equal(v.periods[7].daily.at(-1).views,null);assert.equal(v.periods[7].actionsPer100Views,null);
 await store.recordAction(id,'contacts');v=summarizeWebsiteInsights(await store.get(id));assert.equal(v.periods[7].acceptedActions,1);assert.equal(v.periods[7].views,0);assert.equal(v.periods[7].actionsPer100Views,null);
 await Promise.all([store.recordView(id,'platform'),store.recordView(id,'connectedDomain'),store.recordView(id,'platform')]);now=Date.parse('2027-01-02T22:00:00Z');await store.recordView(id,'platform');await store.recordAction(id,'orders');
 now+=2*DAY;await store.recordView(id,'platform');v=summarizeWebsiteInsights(await store.get(id));assert.deepEqual(v.periods[7].sources,{platform:4,connectedDomain:1});assert.equal(v.periods[7].hourly[10],3);assert.equal(v.periods[7].hourly[22],2);assert.equal(v.periods[7].peakHour,10);assert.equal(v.periods[7].daily.at(-2).views,null);assert.equal(v.periods[7].acceptedActions,2);assert.equal(v.periods[7].actionsPer100Views,40);assert.equal(v.comparison.changePercent,null);
 const raw=await readFile(join(dir,id+'.json'),'utf8');assert.doesNotMatch(raw,/requestId|cookie|userAgent|visitorId|ipAddress|referrer|@/);
 store=createWebsiteInsights({directory:dir,clock:()=>now});assert.deepEqual(summarizeWebsiteInsights(await store.get(id)),v);assert.equal((await store.get(randomUUID())).firstDay,null);
 assert.throws(()=>store.recordView(id,'https://private.invalid'),/Invalid insight source/);assert.throws(()=>store.recordAction(id,'email'),/Invalid insight action/);
 now+=31*DAY;await store.recordView(id,'platform');assert.equal((await store.get(id)).days.length,1);assert.equal(summarizeWebsiteInsights(await store.get(id)).periods[30].views,1);
});
test('comparison only shows change when both seven-day windows have recorded observations',async t=>{
 const dir=await directory(t),id=randomUUID();let now=Date.parse('2027-01-01T10:00:00Z'),store=createWebsiteInsights({directory:dir,clock:()=>now});
 for(let i=0;i<14;i++){await store.recordView(id,'platform');if(i>=7)await store.recordView(id,'platform');if(i!==13)now+=DAY}
 const v=summarizeWebsiteInsights(await store.get(id));assert.equal(v.periods[7].views,14);assert.deepEqual(v.comparison,{currentViews:14,previousViews:7,currentObservedDays:7,previousObservedDays:7,changePercent:100});
});
test('disk reserve and corrupt counters fail honestly; known write failure retained after next successful write',async t=>{
 const dir=await directory(t),id=randomUUID();let free=64n*1024n*1024n;const store=createWebsiteInsights({directory:dir,diskFreeBytes:async()=>free});
 await assert.rejects(store.recordView(id,'platform'),/Insufficient disk space/);assert.equal((await store.get(id)).knownRecordingFailure,true);assert.equal((await store.get(id)).days.length,0);
 free*=2n;await store.recordView(id,'platform');const restarted=createWebsiteInsights({directory:dir,diskFreeBytes:async()=>free});assert.equal((await restarted.get(id)).knownRecordingFailure,true);
 const p=join(dir,id+'.json'),env=JSON.parse(await readFile(p,'utf8'));env.data.days[0].views=99;await writeFile(p,JSON.stringify(env));await assert.rejects(restarted.get(id),/Invalid insight storage/);
});
async function fixture(t,prompt){
 const dir=await directory(t),config={directory:dir,verifyIdentity:async token=>[a,'other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,core)},runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime,allowedOrigins:['https://xsusstudio.com']});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{server.closeAllConnections();server.close();await runtime.flushTraffic()});
 const id=(await runtime.generate(a,{name:'XSUS QA Insights',language:'en',prompt})).job.id,files=importArchive((await runtime.download(a,id)).archive).files;await runtime.saveVersion(a,id,files,0);
 const base='http://127.0.0.1:'+server.address().port,site=base+'/sites/'+id+'/',api=base+'/projects/'+id+'/analytics',stats=async()=>{const r=await fetch(api,{headers:{Authorization:'Bearer '+a}});assert.equal(r.status,200);return r.json()};
 return {dir,config,runtime,id,files,site,api,stats};
}
test('real HTTP analytics separates repeated loads, manual records, accepted requests and replays; no private data leaks',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-02T10:00:00Z')});
 const f=await fixture(t,'Create a restaurant website. No online payments.\nBusiness goals: receive contact requests, accept reservation requests, accept order requests, manage stock');
 const {runtime:r,id,site,stats,api}=f;assert.equal((await fetch(api)).status,401);assert.equal((await fetch(api,{headers:{Authorization:'Bearer other'}})).status,404);assert.equal((await fetch(api,{headers:{Authorization:'Bearer owner',Origin:'https://evil.invalid'}})).status,403);
 assert.equal((await stats()).advanced.firstDay,null);
 let ops=await r.getOperations(a,id);const mutate=async(action,payload)=>{ops=await r.mutateOperations(a,id,{action,payload,sourceRevision:1,expectedRevision:ops.revision,requestId:randomUUID()});return ops};
 await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:20}});
 await mutate('catalog.create',{name:'QA product',description:'QA',priceMinor:1200,currency:'EUR',stock:10});const sku=ops.catalog[0].id;
 const person={name:'PRIVATE SYNTHETIC',email:'qa@example.invalid'};await mutate('contact.create',{...person,message:'manual entry'});
 const opts={sourceRevision:1,operationsRevision:ops.revision,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false},pub=await r.mutatePublication(a,id,{...opts,action:'publish',approved:true});
 await r.publicPage(id,'index.html');assert.equal((await stats()).advanced.firstDay,null); // private runtime preview is not a request.
 const contactRoute=(await r.getVersion(a,id,1)).memory.analysis.businessIntelligence.goals[0].routes[0];
 for(const p of ['index.html','index.html',contactRoute]){const response=await fetch(site+p);assert.equal(response.status,200);await response.text()}
 assert.equal((await fetch(site+'index.html',{method:'HEAD'})).status,200);assert.equal((await fetch(site+'missing.html')).status,404);
 const submit=(kind,p,requestId=randomUUID())=>fetch(site+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:pub.release,requestId,...person,...p})});
 const requestId=randomUUID(),contact={message:'PRIVATE SYNTHETIC REQUEST'};assert.equal((await submit('contact',contact,requestId)).status,200);assert.equal((await submit('contact',contact,requestId)).status,200);assert.equal((await submit('contact',{message:'different'},requestId)).status,409);
 const bookingId=randomUUID(),booking={slot:'2027-01-05T15:00',quantity:'2'};assert.equal((await submit('booking',booking,bookingId)).status,200);assert.equal((await submit('booking',booking,bookingId)).status,200);assert.equal((await submit('booking',{slot:'2027-01-05T21:00',quantity:'1'})).status,409);
 const orderId=randomUUID(),order={consent:'on',['qty-'+sku]:'2'};assert.equal((await submit('order',order,orderId)).status,200);assert.equal((await submit('order',order,orderId)).status,200);
 await r.flushTraffic();const data=await stats(),p=data.advanced.periods[7];assert.equal(data.periods[7].views,3);assert.equal(data.periods[7].requests.contacts,2);assert.equal(p.views,3);assert.deepEqual(p.sources,{platform:3,connectedDomain:0});assert.deepEqual(p.actions,{contacts:1,reservations:1,orders:1,collections:0});assert.equal(p.acceptedActions,3);assert.equal(p.actionsPer100Views,100);assert.equal(p.peakHour,10);
 ops=await r.getOperations(a,id);await mutate('contact.remove',{id:ops.contacts.find(x=>x.message===contact.message).id});assert.equal((await stats()).advanced.periods[7].actions.contacts,1); // historical accepted activity not erased by record deletion
 const raw=await readFile(join(f.dir,'insights',id+'.json'),'utf8');assert.doesNotMatch(raw,/qa@example|PRIVATE|requestId|visitorId|userAgent|cookie/);
 const restarted=await createPersistentRuntime(f.config);assert.deepEqual((await restarted.getAnalytics(a,id)).advanced,(await stats()).advanced);
 await r.mutatePublication(a,id,{action:'unpublish',expectedRelease:pub.release});assert.equal((await fetch(site+'index.html')).status,404);assert.equal((await stats()).advanced.periods[7].views,3);
});
test('generated collection acceptance is counted once, invalid and replayed submissions are excluded',async t=>{
 const f=await fixture(t,'Create a website for a repair shop. No online payments.\nData collection: Work requests\nFields: Customer = text; Email = email; Budget = decimal 0-1000\nAccess: public requests\nRules: unique Email; maximum 2');
 const {runtime:r,id,site,stats}=f,collection=(await r.getCollections(a,id)).collections[0];
 const pub=await r.mutatePublication(a,id,{action:'publish',approved:true,sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
 const req=randomUUID(),payload=new URLSearchParams({release:pub.release,requestId:req,consent:'on',f_customer:'QA synthetic',f_email:'qa@example.invalid',f_budget:'120.5'}),post=p=>fetch(site+'collect/'+collection.id,{method:'POST',body:p});
 assert.equal((await post(payload)).status,200);assert.equal((await post(payload)).status,200);const invalid=new URLSearchParams(payload);invalid.set('requestId',randomUUID());invalid.set('f_budget','1001');assert.equal((await post(invalid)).status,400);
 const duplicate=new URLSearchParams(payload);duplicate.set('requestId',randomUUID());assert.equal((await post(duplicate)).status,409);
 const advanced=(await stats()).advanced.periods[7];assert.equal(advanced.actions.collections,1);assert.equal(advanced.views,0);assert.equal(advanced.actionsPer100Views,null);
});
test('gateway attributes only a successfully resolved connected-domain route, without storing the hostname',async t=>{
 const f=await fixture(t,'Create a simple professional informational business website.'),{runtime:r,id,stats}=f;
 const published=await r.mutatePublication(a,id,{action:'publish',approved:true,sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
 const bound={...r,domainRoute:async host=>host==='verified-qa.example.test'?{project:id}:null},gateway=createPersistentGateway({runtime:bound,primaryHost:'platform.example.test'});
 await new Promise(resolve=>gateway.server.listen(0,'127.0.0.1',resolve));t.after(()=>{gateway.server.closeAllConnections();gateway.server.close()});
 const base='http://127.0.0.1:'+gateway.server.address().port;
 const call=(host,path,method='GET')=>new Promise((resolve,reject)=>{const req=request({hostname:'127.0.0.1',port:gateway.server.address().port,path,method,headers:{Host:host}},res=>{res.resume();res.on('end',()=>resolve({status:res.statusCode,headers:res.headers}))});req.on('error',reject);req.end()});
 const publicView=await call('platform.example.test','/sites/'+id+'/index.html');assert.equal(publicView.status,200);
 const domainView=await call('verified-qa.example.test','/');assert.equal(domainView.status,200);assert.equal(domainView.headers['x-xsus-release'],published.release);
 assert.equal((await call('unverified.example.test','/')).status,404);assert.equal((await call('verified-qa.example.test','/', 'HEAD')).status,200);
 await r.flushTraffic();const d=(await stats()).advanced.periods[7];assert.deepEqual(d.sources,{platform:1,connectedDomain:1});const raw=await readFile(join(f.dir,'insights',id+'.json'),'utf8');assert.doesNotMatch(raw,/verified-qa|platform\.example\.test|unverified\.example\.test/);
});
test('legacy history remains intact without invented V10.9 attribution and advanced corruption does not hide legacy counts',async t=>{
 const f=await fixture(t,'Create a simple professional informational business website.'),{createWebsiteTraffic}=await import('../website-traffic.mjs');
 const legacy=createWebsiteTraffic({directory:join(f.dir,'traffic')});await legacy.record(f.id,'index.html');
 let data=await f.stats();assert.equal(data.periods[7].views,1);assert.equal(data.advanced.firstDay,null);assert.equal(data.advanced.periods[7].daily.at(-1).views,null);
 const pub=await f.runtime.mutatePublication(a,f.id,{action:'publish',approved:true,sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
 const r=await fetch(f.site+'index.html');assert.equal(r.status,200);await r.text();await f.runtime.flushTraffic();data=await f.stats();assert.equal(data.periods[7].views,2);assert.equal(data.advanced.periods[7].views,1);
 await writeFile(join(f.dir,'insights',f.id+'.json'),'{"broken":true}');data=await f.stats();assert.equal(data.periods[7].views,2);assert.deepEqual(data.advanced,{version:1,available:false,reason:'storage_unavailable'});
 await f.runtime.mutatePublication(a,f.id,{action:'unpublish',expectedRelease:pub.release})
});
