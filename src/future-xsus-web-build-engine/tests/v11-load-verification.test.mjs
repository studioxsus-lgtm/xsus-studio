import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {createPersistentProduction} from '../production.mjs';
import {loopbackCall,closeLoopback} from './fixtures/loopback-http.mjs';

const MiB=1024*1024,accounts=Object.fromEntries(Array.from({length:8},(_,i)=>['qa-'+i,randomUUID()]));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(predicate,timeout=5000){const end=performance.now()+timeout;while(performance.now()<end){if(predicate())return;await pause(10)}assert.fail('Timed out waiting for expected state')}
const summarize=rows=>{const ms=rows.map(r=>r.ms).sort((a,b)=>a-b),p=q=>Math.round(ms[Math.max(0,Math.ceil(ms.length*q)-1)]*10)/10;return {requests:rows.length,p50Ms:p(.5),p95Ms:p(.95),maxMs:p(1),successfulP95Ms:rows.filter(r=>r.status===200).length?Math.round(rows.filter(r=>r.status===200).map(r=>r.ms).sort((a,b)=>a-b)[Math.ceil(rows.filter(r=>r.status===200).length*.95)-1]*10)/10:null,statusCounts:rows.reduce((counts,r)=>(counts[r.status]=(counts[r.status]??0)+1,counts),{})}};

test('V11.8 isolated real HTTP load: visitor delivery, bounded generation, tenant isolation, pressure and recovery',{timeout:90000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v118-load-'));
 let block=false,releaseBarrier;const barrier=new Promise(r=>releaseBarrier=r);let entered=0,freeBytes=700*MiB,peakRss=process.memoryUsage().rss;
 const calls=[],started=performance.now(),cpuStart=process.cpuUsage();
 const env={XSUS_DATA_DIRECTORY:directory,XSUS_PUBLIC_ORIGIN:'https://127.0.0.1',XSUS_AUTH_URL:'https://auth.example',XSUS_AUTH_PUBLIC_KEY:'qa-public',XSUS_FUTURE_URL:'https://future.example/interpret',XSUS_HYPER_URL:'https://hyper.example/plan',XSUS_FUTURE_TOKEN:'qa-future',XSUS_HYPER_TOKEN:'qa-hyper',XSUS_MAX_JOBS:'500',XSUS_MAX_CONCURRENT:'2',XSUS_CORE_TIMEOUT_MS:'10000'};
 // Synthetic auth/core responses, no DNS or external requests. Everything
 // from the HTTP gateway through build, persistence, release and rendering
 // uses the real production composition. CPU and disk pressure are injected;
 // actual process RSS and elapsed HTTP time are measured.
 const runtime=await createPersistentProduction({env,fetchImpl:async(url,o)=>{
  const host=new URL(url).hostname;calls.push(host);
  if(host==='auth.example'){const user=accounts[o.headers.Authorization.slice(7)];return user?Response.json({id:user}):new Response('',{status:401})}
  if(host==='future.example'){if(block){entered++;await barrier}return Response.json({contractVersion:'1.0.0',status:'ready'})}
  assert.equal(host,'hyper.example');return Response.json({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]},{path:'about.html',title:'About',sections:[{kind:'hero',title:'About us'}]}]}})
 },resourceSampler:async()=>({memoryUsedBytes:process.memoryUsage().rss,memoryLimitBytes:512*MiB,memorySource:'process-rss',cpuRatio:0.1,cpuLimitCores:0.5,cpuSource:'process',diskFreeBytes:freeBytes,diskCapacityBytes:1024*MiB})});
 await new Promise(resolve=>runtime.server.listen(0,'127.0.0.1',resolve));runtime.startMaintenance();const port=runtime.server.address().port;
 const memTimer=setInterval(()=>{peakRss=Math.max(peakRss,process.memoryUsage().rss)},25);
 const pending=[];t.after(async()=>{releaseBarrier();clearInterval(memTimer);await Promise.allSettled(pending);runtime.stopAccepting();await runtime.stopMaintenance();await closeLoopback(runtime.server);await rm(directory,{recursive:true,force:true})});
 const call=async(path,{method='GET',token,body,headers={}}={})=>{const at=performance.now(),r=await loopbackCall(port,path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...headers},body,timeoutMs:20000});return {...r,ms:performance.now()-at,json:()=>JSON.parse(r.body.toString('utf8'))}};
 const generate=(token,name)=>call('/projects',{method:'POST',token,body:{name,prompt:'Create a two page website',language:'en'}});
 const projects=[];
 for(let i=0;i<3;i++){let token='qa-'+i;const r=await generate(token,'Local QA '+i);assert.equal(r.status,201);const job=r.json().job;const p=await call('/projects/'+job.id+'/publication',{method:'POST',token,body:{action:'publish',approved:true,expectedRelease:null,sourceRevision:0,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false}});assert.equal(p.status,200,p.body.toString());projects.push({token,id:job.id,release:p.json().release})}
 async function visitors(count,concurrency,{pace=25,allowOverload=false}={}){let next=0;const results=[];await Promise.all(Array.from({length:concurrency},async()=>{while(next<count){const i=next++,p=projects[i%3],page=i%2?'about.html':'index.html';const r=await call('/sites/'+p.id+'/'+page,{headers:{'Accept-Encoding':'gzip'}});if(r.status!==200){assert(allowOverload&&[429,503].includes(r.status),r.body.toString());assert([5,60].includes(Number(r.headers.get('retry-after'))));assert(['Rate limit exceeded','Rate capacity exceeded','Account concurrency exceeded','Service capacity exceeded'].includes(r.json().error));results.push(r);if(pace)await pause(pace);continue}assert.equal(r.headers.get('x-xsus-release'),p.release);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');const html=r.headers.get('content-encoding')==='gzip'?gunzipSync(r.body).toString():r.body.toString();assert.match(html,/<html/i);results.push(r);if(pace)await pause(pace)}}));return results}
 const baseline=await visitors(24,2,{pace:35});block=true;
 const submit=(token,name)=>{const p=generate(token,name);pending.push(p);return p};
 const first=[submit('qa-0','Parallel A'),submit('qa-1','Parallel B')];await until(()=>entered===2);
 const queued=[submit('qa-2','Queued C'),submit('qa-3','Queued D'),submit('qa-4','Queued E'),submit('qa-5','Queued F')];await until(()=>runtime.diagnostics().generationQueue.waiting===4);
 const overflow=await Promise.all([generate('qa-6','Overflow G'),generate('qa-7','Overflow H')]);for(const r of overflow){assert.equal(r.status,429);assert.equal(r.headers.get('retry-after'),'5')}
 const loaded=await visitors(96,8,{pace:40,allowOverload:true});assert(loaded.filter(r=>r.status===200).length>=48,'At least half of bounded burst should complete; overload must be controlled');assert.equal(runtime.diagnostics().generationQueue.active,2);assert.equal(runtime.diagnostics().generationQueue.waiting,4);
 assert.equal((await call('/ready')).status,200);releaseBarrier();const completed=await Promise.all([...first,...queued]);assert(completed.every(r=>r.status===201));assert.equal(new Set(completed.map(r=>r.json().job.id)).size,6);
 for(let i=0;i<completed.length;i++){const id=completed[i].json().job.id;assert.equal((await call('/sites/'+id+'/index.html')).status,404);assert.equal((await call('/projects/'+id,{token:'qa-'+((i+1)%6)})).status,404)}
 await until(()=>runtime.diagnostics().generationQueue.active===0&&runtime.diagnostics().resources.activeWork===0);
 const queue=runtime.diagnostics().generationQueue;
 assert.equal(queue.peakActive,2);assert.equal(queue.peakQueued,4);assert.equal(queue.rejected,2);assert.equal(queue.completed,9);
 freeBytes=60*MiB;await until(()=>runtime.diagnostics().resources.state==='critical',7000);
 const coreCount=calls.filter(x=>x==='future.example'||x==='hyper.example').length,pressure=await generate('qa-6','Disk pressure denied');assert.equal(pressure.status,507);assert.equal(calls.filter(x=>x==='future.example'||x==='hyper.example').length,coreCount);
 const pressureVisitor=await visitors(3,1,{pace:30});assert.equal((await call('/ready')).status,200);
 freeBytes=700*MiB;await until(()=>runtime.diagnostics().resources.state==='normal',13000);
 const recovered=await generate('qa-6','Recovered capacity');assert.equal(recovered.status,201);
 for(const p of projects){const r=await call('/projects/'+p.id+'/publication',{method:'POST',token:p.token,body:{action:'unpublish',expectedRelease:p.release}});assert.equal(r.status,200);assert.equal((await call('/sites/'+p.id+'/index.html')).status,404)}
 await until(()=>runtime.diagnostics().http.active===0&&runtime.diagnostics().resources.activeWork===0&&runtime.diagnostics().abuse.ingress.active===0);
 const final=runtime.diagnostics();assert.equal(final.generationQueue.waiting,0);assert.equal(final.generationQueue.active,0);assert.equal(final.resources.activeRequests,0);assert.equal(final.abuse.account.active,0);
 const cpu=process.cpuUsage(cpuStart);console.log('XSUS_V11_LOAD_EVIDENCE '+JSON.stringify({scope:'loopback production composition; synthetic auth/core and resource pressure, not Render capacity',baseline:summarize(baseline),loaded:summarize(loaded),pressureViews:summarize(pressureVisitor),queue:{accepted:6,rejected:2,peakActive:queue.peakActive,peakWaiting:queue.peakQueued,completed:6},tenantDenials:6,privateDenials:6,unpublished:3,recovery:recovered.status,pressureStatus:pressure.status,peakRssMiB:Math.round(peakRss/MiB*10)/10,cpuSeconds:Math.round((cpu.user+cpu.system)/1e5)/10,elapsedSeconds:Math.round((performance.now()-started)/100)/10,activeAfter:final.http.active}))
});
