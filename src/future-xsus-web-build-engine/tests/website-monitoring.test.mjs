import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {importArchive} from '../archive-import.mjs';
import {createWebsiteMonitoring,monitorView,platformHead,domainHead,monitoredPaths,MONITOR_LIMITS} from '../website-monitoring.mjs';
const a='owner',host='https://future-xsus-web-build-engine.onrender.com',pages=['index','contact','about'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p,body:'Confirmed '+p}]}));
const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Monitoring QA',pages,language:'en',design:{visualProfile:'professional'}})}});
const listen=async(t,server)=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close()});return 'http://127.0.0.1:'+server.address().port};
test('real HEAD checks on published routes, owner auth, no visit inflation, cooldown, scheduling, release isolation and unpublish pause',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-monitor-'));t.after(()=>rm(directory,{force:true,recursive:true}));let now=Date.now(),base,probes=[];
 const config={directory,verifyIdentity:async token=>[a,'other'].includes(token)?{id:token}:null,generate:generation,publicOrigin:host,monitorAdapters:{clock:()=>now,platform:scope=>platformHead(scope,{fetchImpl:(url,opts)=>{assert.equal(url.origin,host);assert.equal(opts.method,'HEAD');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'manual');assert.equal(opts.headers.Authorization,undefined);probes.push(url.pathname);return fetch(base+url.pathname,opts)}})}};
 const r=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:r,allowedOrigins:['https://xsusstudio.com']});base=await listen(t,server);
 const job=(await r.generate(a,{name:'Monitoring QA',prompt:'professional website'})).job,id=job.id,files=importArchive((await r.download(a,id)).archive).files;await r.saveVersion(a,id,files,0);
 const url=base+'/projects/'+id+'/monitoring',call=async(method,body,token=a,origin)=>{const response=await fetch(url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...(origin?{Origin:origin}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,body:await response.json()}};
 assert.equal((await call('GET',null,null)).status,401);assert.equal((await call('GET',null,'other')).status,404);assert.equal((await call('GET',null,a,'https://evil.invalid')).status,403);
 assert.equal((await call('GET')).body.status,'not_published');
 assert.equal((await call('POST',{action:'configure',expectedRevision:0,expectedRelease:null,enabled:true,approved:true})).status,409);
 assert.equal((await call('POST',{action:'check',expectedRevision:0,expectedRelease:randomUUID()})).status,409);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},pub=await r.mutatePublication(a,id,{...opts,action:'publish',approved:true});
 const request={action:'check',expectedRevision:0,expectedRelease:pub.release};
 assert.equal((await call('POST',{...request,url:'https://evil.invalid'})).status,400);
 assert.equal((await call('POST',{...request,expectedRelease:randomUUID()})).status,409);
 const first=await call('POST',request);assert.equal(first.status,200,JSON.stringify(first.body));assert.equal(first.body.status,'healthy');assert.equal(first.body.latest.checks.length,3);assert.equal(first.body.summary.sampledAvailability,100);assert.equal(first.body.latest.checks.every(c=>c.statusCode===200&&c.reason===null),true);
 assert.equal(probes.length,3);assert(probes.includes('/sites/'+id+'/index.html'));
 assert.equal((await r.getAnalytics(a,id)).periods[7].views,0); // HEAD does not count as a visitor.
 assert.equal((await call('POST',{...request,expectedRevision:1})).status,429);
 const enabled=await call('POST',{action:'configure',expectedRevision:1,expectedRelease:pub.release,enabled:true,approved:true});assert.equal(enabled.body.enabled,true);
 assert.deepEqual(await r.runMonitorMaintenance(),{attempted:1,completed:1,paused:0,failed:0});
 assert.deepEqual(await r.runMonitorMaintenance(),{attempted:0,completed:0,paused:0,failed:0});
 now+=MONITOR_LIMITS.intervalMs+1;assert.equal((await r.runMonitorMaintenance()).completed,1);
 let current=await call('GET');assert.equal(current.body.summary.samples,3);assert.equal(current.body.latest.mode,'automatic');
 const restarted=await createPersistentRuntime(config);assert.equal((await restarted.getMonitoring(a,id)).summary.samples,3);
 const second=await r.mutatePublication(a,id,{...opts,expectedRelease:pub.release,action:'publish',approved:true});current=await call('GET');assert.equal(current.body.release,second.release);assert.equal(current.body.status,'not_checked');assert.equal(current.body.summary.samples,0);assert.equal(current.body.history.length,3);
 now+=MONITOR_LIMITS.intervalMs+1;assert.equal((await r.runMonitorMaintenance()).completed,1);assert.equal((await call('GET')).body.summary.samples,1);
 await r.mutatePublication(a,id,{action:'unpublish',expectedRelease:second.release});const paused=(await call('GET')).body;assert.equal(paused.status,'not_published');assert.equal(paused.enabled,false);assert.equal(paused.history.length,4);now+=MONITOR_LIMITS.intervalMs+1;assert.equal((await r.runMonitorMaintenance()).attempted,0);
 assert.equal((await fetch(base+'/sites/'+id+'/index.html')).status,404);
});
test('HTTP error, redirect, wrong release/content, timeout and domain result are measured without following redirects',async t=>{
 const id=randomUUID(),release=randomUUID();let mode='ok',hits=[];
 const server=createServer((req,res)=>{hits.push(req.url);if(mode==='redirect'){res.writeHead(302,{Location:'/unexpected'});res.end();return}
  if(mode==='down'){res.writeHead(503);res.end();return}
  res.writeHead(200,{'Content-Type':mode==='json'?'application/json':'text/html; charset=utf-8','X-XSUS-Release':mode==='wrong'?randomUUID():release});res.end()});
 const base=await listen(t,server),opts={fetchImpl:(url,init)=>fetch(base+url.pathname,init)},scope={origin:host,projectId:id,release,path:'index.html'};
 assert.equal((await platformHead(scope,opts)).reason,null);
 for(const [m,reason,code] of [['redirect','http-302',302],['down','http-503',503],['json','content-type',200],['wrong','release-mismatch',200]]){mode=m;const row=await platformHead(scope,opts);assert.equal(row.reason,reason);assert.equal(row.statusCode,code)}
 assert.equal(hits.includes('/unexpected'),false);assert.equal((await platformHead(scope,{fetchImpl:async()=>{throw new DOMException('timeout','TimeoutError')}})).reason,'timeout');
 assert.equal((await domainHead({domain:'example.com',release},{verify:async()=>[{passed:false,reason:'dns_unresolved'}]})).reason,'dns_unresolved');
 assert.deepEqual(monitoredPaths(['index.html','a.html','b.html','c.html'],0),['index.html','a.html','b.html']);assert.deepEqual(monitoredPaths(['index.html','a.html','b.html','c.html'],1),['index.html','c.html','a.html']);
});
test('durable bounded sampling calculates incidents, current-release availability and stale data honestly',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-monitor-state-'));t.after(()=>rm(directory,{force:true,recursive:true}));let now=1000000;
 const id=randomUUID(),release=randomUUID(),store=createWebsiteMonitoring({directory,clock:()=>now});
 let state=await store.configure(a,id,0,true),checks=(reason=null,durationMs=20)=>[{target:'platform',path:'index.html',statusCode:reason==='http-503'?503:200,reason,durationMs}];
 async function append(rows){state=await store.record(a,id,state.revision,{release,at:now,mode:'automatic',checks:rows});now+=MONITOR_LIMITS.intervalMs}
 await append(checks());await append(checks('http-503'));await append(checks(null,2000));await append(checks());
 let view=monitorView(state,{published:true,release},now);assert.equal(view.summary.sampledAvailability,75);assert.equal(view.incidents.length,1);assert.equal(view.incidents[0].status,'unavailable');assert.equal(view.incidents[0].resolvedAt,now-MONITOR_LIMITS.intervalMs);
 for(let i=0;i<100;i++)await append(checks());assert.equal(state.samples.length,96);view=monitorView(state,{published:true,release},now+3*MONITOR_LIMITS.intervalMs);assert.equal(view.stale,true);assert.equal(view.summary.sampledAvailability,100);
 assert.equal((await createWebsiteMonitoring({directory}).get(a,id)).samples.length,96);await assert.rejects(store.get('other',id),/Not found/);
 const file=join(directory,id+'.json'),stored=JSON.parse(await readFile(file,'utf8'));stored.state.samples[0].checks[0].durationMs=999;await writeFile(file,JSON.stringify(stored));await assert.rejects(store.get(a,id),/Monitoring integrity failure/);
});
test('monitoring refuses new measurements when the existing disk is below its safe reserve',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-monitor-quota-'));t.after(()=>rm(directory,{force:true,recursive:true}));const id=randomUUID(),release=randomUUID(),store=createWebsiteMonitoring({directory,diskFreeBytes:async()=>64n*1024n*1024n});
 await assert.rejects(store.configure(a,id,0,true),/Insufficient disk space/);assert.equal((await store.get(a,id)).enabled,false);
 await assert.rejects(store.record(a,id,0,{release,at:Date.now(),mode:'manual',checks:[{target:'platform',path:'index.html',statusCode:200,reason:null,durationMs:3}]}),/Insufficient disk space/);
 assert.equal((await store.get(a,id)).samples.length,0);
});
