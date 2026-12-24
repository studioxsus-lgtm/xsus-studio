import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {createWebsiteTraffic,summarizeWebsiteTraffic} from '../website-traffic.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
const date=(s)=>Date.parse(s+'T12:00:00Z');
async function directory(t){const d=await mkdtemp(join(tmpdir(),'xsus-traffic-'));t.after(()=>rm(d,{force:true,recursive:true}));return d}
test('UTC aggregate counts are atomic, durable, bounded to the requested reporting window, and contain no visitor identifiers',async t=>{
 const dir=await directory(t),id=randomUUID();let now=date('2027-01-02');
 const a=createWebsiteTraffic({directory:dir,clock:()=>now});assert.equal((await a.get(id)).firstDay,null);
 const writes=Array.from({length:24},()=>a.record(id,'menu.html'));assert.equal(a.pending(),24);await a.flush();await Promise.all(writes);assert.equal(a.pending(),0);await a.record(id,'index.html');
 now=date('2027-01-03');await a.record(id,'index.html');
 const restarted=createWebsiteTraffic({directory:dir,clock:()=>now}),d=await restarted.get(id);
 const records={contacts:[{createdAt:'2027-01-02T18:00:00Z',email:'private@example.invalid'}],reservations:[{createdAt:'2027-01-03T03:00:00Z'}],orders:[]};
 const report=summarizeWebsiteTraffic(d,records,7);assert.equal(report.views,26);assert.deepEqual(report.topPages,[{path:'menu.html',views:24},{path:'index.html',views:2}]);assert.deepEqual(report.requests,{contacts:1,reservations:1,orders:0});assert.equal(report.days[0].views,null);assert.equal(report.days.at(-1).views,1);
 const raw=await readFile(join(dir,id+'.json'),'utf8');assert.doesNotMatch(raw,/private@example|userAgent|cookie|referrer|visitorId|ipAddress/);
 now=date('2027-02-05');assert.equal(summarizeWebsiteTraffic(await restarted.get(id),records,30).views,0);
 await restarted.record(id,'index.html');const after=await restarted.get(id);assert.equal(after.days.length,1);assert.equal(after.days[0].date,'2027-02-05');
 assert.throws(()=>restarted.record(id,'index.html?private=1'),/Invalid traffic page/);
 assert.equal((await restarted.get(randomUUID())).firstDay,null);
});
test('limits distinct pages per day without silently dropping the total',async t=>{
 const dir=await directory(t),id=randomUUID(),a=createWebsiteTraffic({directory:dir,clock:()=>date('2027-01-02')});
 for(let i=0;i<105;i++)await a.record(id,'page-'+i+'.html');
 const data=await a.get(id),report=summarizeWebsiteTraffic(data,{},7);assert.equal(report.views,105);assert.equal(report.unattributed,5);assert.equal(report.topPages.length,10);
});
test('traffic storage failures are explicit and cannot fabricate counts',async t=>{
 const dir=await directory(t),id=randomUUID(),a=createWebsiteTraffic({directory:dir,clock:()=>date('2027-01-02'),maxBytes:1000});
 let failure=false;for(let i=0;i<100;i++){try{await a.record(id,'very-long-page-name-'+i+'.html')}catch(e){assert.match(e.message,/quota/);failure=true;break}}
 assert.equal(failure,true);const data=await a.get(id);assert.equal(data.complete,false);assert(data.days[0].total<100);
});
test('authenticated HTTP stats count only completed 200 public GET pages; exclude private previews, HEAD, receipts, failed paths, sitemap and other projects',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'xsus-traffic-http-')),pages=['index','contact','menu'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p}]}));
 const config={directory:dir,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'QA traffic',pages})}})};
 const runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})});
 const base='http://127.0.0.1:'+server.address().port;
 const job=(await runtime.generate('owner',{name:'QA',prompt:'Create website'})).job,id=job.id,other=(await runtime.generate('other',{name:'QA2',prompt:'Create website'})).job.id;
 const api=base+'/projects/'+id+'/analytics',site=base+'/sites/'+id+'/';
 const auth=token=>({Authorization:'Bearer '+token}),get=async()=>{const r=await fetch(api,{headers:auth('owner')});assert.equal(r.status,200);return r.json()};
 assert.equal((await fetch(api)).status,401);assert.equal((await fetch(api,{headers:auth('other')})).status,404);assert.equal((await fetch(api,{headers:{...auth('owner'),Origin:'https://evil.invalid'}})).status,403);assert.equal((await fetch(api,{method:'POST',headers:auth('owner')})).status,405);
 assert.equal((await fetch(site+'index.html')).status,404);assert.equal((await get()).firstDay,null);
 const publish=await runtime.mutatePublication('owner',id,{action:'publish',approved:true,includeCatalog:false,indexable:true,expectedRelease:null,sourceRevision:0,operationsRevision:0});
 await runtime.publicPage(id,'index.html');assert.equal((await get()).firstDay,null);
 for(const p of ['index.html','index.html','menu.html']){const r=await fetch(site+p);assert.equal(r.status,200);await r.text()}
 assert.equal((await fetch(site+'menu.html',{method:'HEAD'})).status,200);assert.equal((await fetch(site+'missing.html')).status,404);assert.equal((await fetch(site+'sitemap.xml')).status,200);
 const submitted=await fetch(site+'contact',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:publish.release,requestId:randomUUID(),name:'QA guest',email:'private@example.invalid',message:'Private message'})});assert.equal(submitted.status,200);await submitted.text();
 const stats=await get();assert.equal(stats.published,true);assert.equal(stats.publicAccess,false);assert.equal(stats.periods[7].views,3);assert.equal(stats.periods[30].views,3);assert.deepEqual(stats.periods[7].topPages,[{path:'index.html',views:2},{path:'menu.html',views:1}]);assert.equal(stats.periods[7].requests.contacts,1);assert.doesNotMatch(JSON.stringify(stats),/private@example|Private message|QA guest/);
 const second=await createPersistentRuntime(config);assert.equal((await second.getAnalytics('owner',id)).periods[30].views,3);assert.equal((await second.getAnalytics('other',other)).periods[30].views,0);
 await runtime.mutatePublication('owner',id,{action:'unpublish',expectedRelease:publish.release});assert.equal((await fetch(site+'index.html')).status,404);const after=await get();assert.equal(after.published,false);assert.equal(after.periods[30].views,3);
});
