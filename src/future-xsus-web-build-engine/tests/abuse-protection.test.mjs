import {test} from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {Readable} from 'node:stream';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {createAbuseProtection,createAbuseReporter,readBoundedBody} from '../abuse-protection.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';

const make=o=>createAbuseProtection({memory:()=>0,...o});
test('account activity stays bounded across expiry; other accounts retain capacity',()=>{
 let now=0;const g=make({clock:()=>now,windowMs:100,ownerActive:2});
 const a=g.account('a'),b=g.account('a');
 assert.throws(()=>g.account('a'),/Account concurrency/);const other=g.account('b');
 now=101;assert.throws(()=>g.account('a'),/Account concurrency/);
 a();a();const c=g.account('a');b();c();other();
 assert.equal(g.diagnostics().account.active,0);
});
test('mutation and generation budgets are separate, expire and do not leak active leases',()=>{
 let now=0;const g=make({clock:()=>now,windowMs:100,ownerLimit:20,mutationLimit:4,generationLimit:2});
 for(let i=0;i<2;i++)g.account('a',{mutation:true,generation:true})();
 assert.throws(()=>g.account('a',{mutation:true,generation:true}),/Rate limit/);
 g.account('a',{mutation:true})();assert.throws(()=>g.account('a',{mutation:true}),/Rate limit/);
 g.account('a')();g.account('b',{mutation:true,generation:true})();
 assert.equal(g.diagnostics().account.active,0);assert.equal(g.diagnostics().mutation.active,0);
 now=100;g.account('a',{mutation:true,generation:true})();
});
test('expired subject entries are purged and their old leases remain counted',()=>{
 let now=0;const a=createAdmission({maxSubjects:1,maxActive:2,maxActivePerSubject:1,windowMs:10,clock:()=>now,memory:()=>0});
 const first=a.acquire('first');now=10;const second=a.acquire('second');
 assert.throws(()=>a.acquire('first'),/Service capacity/);first();second();assert.equal(a.diagnostics().active,0)
});
test('diagnostic burst is limited and suppressed totals are reported without identifiers',()=>{
 let now=0;const logs=[],report=createAbuseReporter({log:e=>logs.push(e),clock:()=>now,limit:2,windowMs:100});
 for(let i=0;i<10;i++)report({status:429,reason:'Rate limit exceeded'});
 assert.equal(logs.length,2);now=100;report({status:408,reason:'Request body timeout'});
 assert.deepEqual(logs[2],{event:'abuse_diagnostics_suppressed',count:8});assert.equal(logs[3].status,408);
});

const id=randomUUID();
async function fixture(t,opts={}){
 let generated=0,lookups=0,auths=0;const logs=[];
 const runtime={
  async authorizeRequest(token,project,scope,onIdentity){auths++;const actor=token==='a'||token==='a-refresh'?'account-a':token==='b'?'account-b':null;if(!actor)throw Error('Unauthorized');onIdentity(actor);if(project&&project!==id)throw Error('Not found');return actor},
  async list(){return []},async get(){return {id}},async download(){return {archive:Buffer.from('zip')}},
  async generate(){generated++;return {id}},async domainRoute(){lookups++;return null},
  async publicPage(){return '<html>public</html>'},async publicSubmit(){return 'ok'}
 };
 const abuse=make(opts.abuse);const g=createPersistentGateway({runtime,abuse,bodyTimeoutMs:opts.bodyTimeoutMs??10000,maxBodyBytes:1024,onAbuse:e=>logs.push(e),...(opts.primaryHost?{primaryHost:opts.primaryHost}:{})});
 await new Promise(r=>g.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{g.server.close(r);g.server.closeAllConnections()}));const port=g.server.address().port,base='http://127.0.0.1:'+port;
 const call=(path,token='a',method='GET',body,headers={})=>fetch(base+path,{method,headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body})});
 return {g,abuse,call,port,logs,counters:()=>({generated,lookups,auths})}
}
test('real HTTP: same verified account across tokens and spoofed forwarding headers is limited, second owner succeeds',async t=>{
 let now=0;const f=await fixture(t,{abuse:{ownerLimit:4,clock:()=>now,windowMs:100}});
 for(let i=0;i<4;i++)assert.equal((await f.call('/projects',i%2?'a-refresh':'a','GET',undefined,{'X-Forwarded-For':'192.0.2.'+(i+1)})).status,200);
 const denied=await f.call('/projects','a-refresh');assert.equal(denied.status,429);assert.equal(denied.headers.get('retry-after'),'60');assert.match(denied.headers.get('x-request-id'),/^[a-f0-9-]{36}$/);
 assert.equal((await f.call('/projects','b')).status,200);assert.equal((await f.call('/health')).status,200);
 now=100;assert.equal((await f.call('/projects','a')).status,200);assert.equal(f.abuse.diagnostics().account.active,0);
 assert.doesNotMatch(JSON.stringify(f.logs),/account-a|a-refresh|192\.0\.2/);
});
test('real HTTP: generation limits checked before reading or mutating; normal reads and other account still work',async t=>{
 const f=await fixture(t,{abuse:{generationLimit:2}});
 for(let i=0;i<2;i++)assert.equal((await f.call('/projects','a','POST','{}')).status,201);
 const denied=await f.call('/projects','a-refresh','POST','x'.repeat(2048));assert.equal(denied.status,429);assert.equal(denied.headers.get('connection'),'close');await denied.json();
 assert.equal(f.counters().generated,2);assert.equal((await f.call('/projects','a')).status,200);
 assert.equal((await f.call('/projects','b','POST','{}')).status,201);assert.equal(f.counters().generated,3);
});
test('real HTTP: global admission also covers unmapped custom domains and keeps health independent',async t=>{
 const f=await fixture(t,{primaryHost:'localhost',abuse:{globalLimit:2}});
 for(let i=0;i<2;i++)assert.equal((await f.call('/bad')).status,404);
 assert.equal((await f.call('/bad')).status,429);assert.equal(f.counters().lookups,2);
 assert.equal((await f.call('/health')).status,200);assert.equal((await f.call('/ready')).status,200);
});
function partial(port,headers,chunks,{end=false}={}){
 return new Promise((resolve,reject)=>{
  const req=request({host:'127.0.0.1',port,path:'/projects',method:'POST',headers:{Authorization:'Bearer a','Content-Type':'application/json',...headers}},res=>{res.resume();res.once('end',()=>{req.destroy();resolve({status:res.statusCode,headers:res.headers})})});
  req.on('error',reject);req.setTimeout(3000,()=>req.destroy(Error('test deadline')));
  for(const chunk of chunks)req.write(chunk);
  if(end)req.end();
 });
}
test('real HTTP: oversized declared and streamed payloads and slow body rejected, slots released',async t=>{
 const f=await fixture(t,{bodyTimeoutMs:80});
 const declared=await partial(f.port,{'Content-Length':'2048'},['x']);assert.equal(declared.status,413);assert.equal(declared.headers.connection,'close');
 const chunked=await partial(f.port,{},['x'.repeat(600),'x'.repeat(600)],{end:true});assert.equal(chunked.status,413);
 const slow=await partial(f.port,{},['{']);assert.equal(slow.status,408);
 assert.equal(f.counters().generated,0);assert.equal(f.abuse.diagnostics().account.active,0);assert.equal(f.abuse.diagnostics().ingress.active,0);
 assert.equal((await f.call('/projects','a','POST','{}')).status,201);assert.equal(f.counters().generated,1);
});

test('already-ended and disconnected body streams fail closed without waiting for a receive deadline',async()=>{
 const ended=Readable.from([Buffer.from('{}')]);ended.headers={};ended.resume();await once(ended,'end');
 await assert.rejects(readBoundedBody(ended,1024,10000),/Request disconnected/);
 const stream=new Readable({read(){}});stream.headers={};stream.complete=true;
 const pending=readBoundedBody(stream,1024,10000);stream.destroy();
 await assert.rejects(pending,/Request disconnected/);
});
test('real HTTP: disconnect during a partial POST releases all leases and subsequent request succeeds',async t=>{
 const f=await fixture(t,{bodyTimeoutMs:1000});
 const req=request({host:'127.0.0.1',port:f.port,path:'/projects',method:'POST',headers:{Authorization:'Bearer a','Content-Type':'application/json','Content-Length':'64'}});
 req.on('error',()=>{});req.write('{');
 try{
  for(let i=0;i<100&&!f.abuse.diagnostics().account.active;i++)await new Promise(r=>setTimeout(r,5));
  assert.equal(f.abuse.diagnostics().account.active,1);
 }finally{req.destroy()}
 for(let i=0;i<100&&f.abuse.diagnostics().account.active;i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(f.abuse.diagnostics().account.active,0);assert.equal(f.abuse.diagnostics().ingress.active,0);
 assert.equal(f.counters().generated,0);const good=await f.call('/projects','a','POST','{}');assert.equal(good.status,201);await good.json();
});
