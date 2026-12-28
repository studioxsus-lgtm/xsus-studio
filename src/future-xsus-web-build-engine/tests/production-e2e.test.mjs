import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPersistentProduction} from '../production.mjs';
const users={alice:'12345678-1234-1234-1234-123456789abc',bob:'22345678-1234-1234-1234-123456789abc'};
async function fixture(t,{fail=false,freeBytes=512*1024*1024,beforeInterpret=async()=>{}}={}){
 const directory=await mkdtemp(join(tmpdir(),'xsus-e2e-'));const servers=[];t.after(async()=>{for(const s of servers)await new Promise(r=>{s.close(r);s.closeAllConnections()});await rm(directory,{recursive:true,force:true})});
 const env={XSUS_DATA_DIRECTORY:directory,XSUS_PUBLIC_ORIGIN:'https://127.0.0.1',XSUS_AUTH_URL:'https://auth.example',XSUS_AUTH_PUBLIC_KEY:'public',XSUS_FUTURE_URL:'https://future.example/interpret',XSUS_HYPER_URL:'https://hyper.example/plan',XSUS_FUTURE_TOKEN:'future-secret',XSUS_HYPER_TOKEN:'hyper-secret'};
 const calls=[],diagnostics=[];
 const fetchImpl=async(url,o)=>{const u=new URL(url);calls.push(u.hostname);
 if(u.hostname==='auth.example'){const id=users[o.headers.Authorization.slice(7)];return id?Response.json({id}):new Response('',{status:401})}
 const body=JSON.parse(o.body);assert.equal(body.executionAllowed,false);
 if(u.hostname==='future.example'){await beforeInterpret(body);assert.equal(o.headers.Authorization,'Bearer future-secret');return fail?new Response('',{status:503}):Response.json({contractVersion:'1.0.0',status:'ready'})}
 assert.equal(u.hostname,'hyper.example');assert.equal(o.headers.Authorization,'Bearer hyper-secret');
 return Response.json({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]},{path:'about.html',title:'About',sections:[{kind:'hero',title:'About us'}]}]}})
 };
 async function start(){const r=await createPersistentProduction({env,fetchImpl,logDiagnostic:e=>diagnostics.push(e),resourceSampler:async()=>({memoryUsedBytes:64*1024*1024,memoryLimitBytes:512*1024*1024,memorySource:'process-rss',cpuRatio:0.1,cpuLimitCores:0.5,cpuSource:'process',diskFreeBytes:freeBytes,diskCapacityBytes:1024*1024*1024})});servers.push(r.server);await new Promise(resolve=>r.server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+r.server.address().port;return {r,call:(path,method='GET',token='alice',body)=>fetch(base+path,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})})}}
 return {start,calls,diagnostics};
}
const input={name:'Demo',prompt:'Create a two page website'};
test('full generation and ZIP retrieval',async t=>{const {start,calls}=await fixture(t);const {call}=await start();const response=await call('/projects','POST','alice',input);assert.equal(response.status,201);const x=await response.json();assert.equal(x.job.status,'completed');assert.equal(x.publicationAuthorized,false);assert.ok(calls.includes('future.example'));assert.ok(calls.includes('hyper.example'));const zip=await call('/projects/'+x.job.id+'/download');assert.equal(zip.status,200);const b=Buffer.from(await zip.arrayBuffer());assert.equal(b.readUInt32LE(0),0x04034b50);assert.ok(b.includes(Buffer.from('about.html')))});
test('cross-user download denied',async t=>{const {start}=await fixture(t);const {call}=await start();const x=await (await call('/projects','POST','alice',input)).json();assert.equal((await call('/projects/'+x.job.id+'/download','GET','bob')).status,404)});
test('invalid identity blocks cores',async t=>{const {start,calls}=await fixture(t);const {call}=await start();assert.equal((await call('/projects','POST','unknown',input)).status,401);assert.deepEqual(calls,['auth.example'])});
test('core failure recorded without publication',async t=>{const {start,calls}=await fixture(t,{fail:true});const {call}=await start();assert.equal((await call('/projects','POST','alice',input)).status,500);const history=await (await call('/projects')).json();assert.equal(history[0].status,'failed');assert.ok(!calls.includes('hyper.example'))});


test('production composition blocks new generation under disk pressure without core calls or registry allocation',async t=>{const {start,calls}=await fixture(t,{freeBytes:63*1024*1024});const {r,call}=await start();assert.equal(r.diagnostics().resources.state,'critical');const rejected=await call('/projects','POST','alice',input);assert.equal(rejected.status,507);assert.equal((await rejected.json()).error,'Insufficient disk space');assert.ok(calls.length>=1&&calls.every(x=>x==='auth.example'));const history=await call('/projects');assert.equal(history.status,200);assert.deepEqual(await history.json(),[]);assert.equal((await call('/health')).status,200);assert.equal(r.diagnostics().resources.activeWork,0)});


async function until(predicate){for(let i=0;i<200;i++){if(predicate())return;await new Promise(r=>setTimeout(r,10))}assert.fail('Timed out waiting for condition')}
test('production HTTP: two overlapping builds, bounded FIFO per owner, fair third build and private independent results',async t=>{
 let release;const barrier=new Promise(r=>release=r);let entered=0;
 const {start}=await fixture(t,{beforeInterpret:async()=>{entered++;await barrier}});const {r,call}=await start();
 const requests=[];
 const submit=(name,token='alice')=>{const p=call('/projects','POST',token,{...input,name}).then(async res=>({status:res.status,data:await res.json(),retry:res.headers.get('retry-after')}));requests.push(p);return p};
 const a=submit('First'),b=submit('Second');
 try{
  await until(()=>entered===2);assert.equal(r.diagnostics().generationQueue.active,2);
  const c=submit('Third'),d=submit('Fourth');await until(()=>r.diagnostics().generationQueue.waiting===2);
  const excessive=await submit('Rejected');assert.equal(excessive.status,429);assert.equal(excessive.retry,'5');
  const other=submit('Bob private','bob');await until(()=>r.diagnostics().generationQueue.waiting===3);
  assert.equal((await call('/projects','GET','alice')).status,200);
  assert.equal((await call('/health')).status,200);
  release();const results=await Promise.all([a,b,c,d,other]);
  for(const x of results){assert.equal(x.status,201);assert.equal(x.data.job.status,'completed');assert.equal(x.data.publicationAuthorized,false)}
  assert.equal(new Set(results.map(x=>x.data.job.id)).size,5);
  assert.equal((await call('/projects/'+results[4].data.job.id,'GET','alice')).status,404);
  assert.equal((await call('/sites/'+results[0].data.job.id+'/index.html')).status,404);
  assert.equal((await (await call('/projects','GET','alice')).json()).length,4);
  assert.equal((await (await call('/projects','GET','bob')).json()).length,1);
  assert.equal(r.diagnostics().generationQueue.peakActive,2);assert.equal(r.diagnostics().generationQueue.peakQueued,3);
  assert.equal(r.diagnostics().generationQueue.completed,5);assert.equal(r.diagnostics().resources.activeWork,0);
 }finally{release();await Promise.allSettled(requests)}
});


test('V11.3 production HTTP tenant gate denies every foreign project route before body checks or resource leasing',async t=>{
 const {start,diagnostics}=await fixture(t);const {r,call}=await start();
 const alice=await (await call('/projects','POST','alice',{...input,name:'Alice private'})).json();
 const bob=await (await call('/projects','POST','bob',{...input,name:'Bob private'})).json();
 const a='/projects/'+alice.job.id,b='/projects/'+bob.job.id;
 const ownerList=await (await call('/projects','GET','alice')).json();assert.deepEqual(ownerList.map(x=>x.id),[alice.job.id]);
 const foreignList=await (await call('/projects','GET','bob')).json();assert.deepEqual(foreignList.map(x=>x.id),[bob.job.id]);
 const get=['','/download','/versions','/versions/1','/media','/operations','/access','/portal','/business-access','/business-portal','/collections','/publication','/domain','/backups','/backups/11111111-1111-1111-1111-111111111111/download','/analytics','/monitoring','/seo-intelligence'];
 const post=['/manage','/versions','/versions/1/restore','/regenerate','/regenerate/quality','/memory/clear','/media','/operations','/access','/portal','/business-access','/business-portal','/collections','/collection-tests','/publication','/publication/check','/publication/preview','/domain','/backups','/monitoring','/seo-intelligence'];
 const before=r.diagnostics().resources.peakWork;
 for(const suffix of get){const res=await call(a+suffix,'GET','bob');assert.equal(res.status,404,suffix);assert.deepEqual(await res.json(),{error:'Not found'});assert.equal(res.headers.get('cache-control'),'no-store');assert.match(res.headers.get('vary'),/Authorization/)}
 for(const suffix of post){const res=await call(a+suffix,'POST','bob',{owner:users.alice,sourceRevision:1,expectedRevision:0,action:'publish',approved:true});assert.equal(res.status,404,suffix);assert.deepEqual(await res.json(),{error:'Not found'})}
 const oversized=await call(a+'/operations','POST','bob',{message:'x'.repeat(20000)});assert.equal(oversized.status,404);
 assert.equal((await call(b+'/download','GET','alice')).status,404);
 assert.equal((await call(a+'/download','GET','alice')).status,200);
 assert.equal((await call(b+'/download','GET','bob')).status,200);
 assert.equal(r.diagnostics().resources.peakWork,before);assert.equal(r.diagnostics().generationQueue.admitted,2);
 assert.equal((await call('/sites/'+alice.job.id+'/index.html','GET','bob')).status,404);
 assert.equal((await call('/sites/'+bob.job.id+'/index.html','GET','alice')).status,404);
 const denials=diagnostics.filter(e=>e.event==='tenant_access_denied');assert.equal(denials.length,get.length+post.length+2);
 assert.doesNotMatch(JSON.stringify(denials),/alice|bob|private|12345678|22345678|projectId|token/);
 assert.deepEqual((await (await call('/projects','GET','alice')).json()).map(x=>x.id),[alice.job.id]);
});

test('V11.5 production generation budget blocks abusive repeated requests before core work and isolates verified accounts',async t=>{
 const {start,calls,diagnostics}=await fixture(t);const {r,call}=await start();
 for(let i=0;i<10;i++){const res=await call('/projects','POST','alice',{name:'Incomplete'});assert.equal(res.status,400)}
 const rejected=await call('/projects','POST','alice',input);assert.equal(rejected.status,429);assert.equal(rejected.headers.get('retry-after'),'60');
 assert.equal(calls.filter(x=>x==='future.example'||x==='hyper.example').length,0);
 assert.equal((await (await call('/projects','GET','alice')).json()).length,0);
 const accepted=await call('/projects','POST','bob',input);assert.equal(accepted.status,201);
 const project=await accepted.json();assert.equal(project.job.status,'completed');
 assert.equal((await call('/projects/'+project.job.id,'GET','alice')).status,404);
 assert.equal((await call('/health')).status,200);
 assert.equal(r.diagnostics().abuse.account.active,0);
 assert.equal(r.diagnostics().abuse.rejected.generation,1);
 const log=diagnostics.find(e=>e.event==='abuse_protection');assert.equal(log.status,429);
 assert.doesNotMatch(JSON.stringify(log),/alice|bob|Incomplete|12345678|22345678/);
});
