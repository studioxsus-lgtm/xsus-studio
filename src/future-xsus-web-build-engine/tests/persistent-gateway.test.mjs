import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createPersistentGateway} from '../persistent-gateway.mjs';
const id=randomUUID(),archive=Buffer.from('504b0304','hex');
async function fixture(t){const check=token=>{if(token!=='a')throw Error('Unauthorized')};const runtime={async generate(token,input){check(token);if(!input.name)throw TypeError('Invalid input');return {job:{id,status:'completed'},publicationAuthorized:false}},async list(token){check(token);return [{id}]},async get(token,key){check(token);if(key!==id)throw Error('Not found');return {id}},async download(token,key){await this.get(token,key);return {archive}}};const g=createPersistentGateway({runtime});await new Promise(r=>g.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{g.server.close(r);g.server.closeAllConnections()}));const base='http://127.0.0.1:'+g.server.address().port;return {g,call:(path,method='GET',token='a',body)=>fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})})}}
test('health',async t=>{const {call}=await fixture(t);assert.equal((await call('/health','GET',null)).status,200)});
test('readiness',async t=>{const {g,call}=await fixture(t);g.stopAccepting();assert.equal((await call('/ready')).status,503)});
test('history',async t=>{const {call}=await fixture(t);assert.deepEqual(await (await call('/projects')).json(),[{id}])});
test('project detail',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects/'+id)).status,200)});
test('ZIP download',async t=>{const {call}=await fixture(t);const r=await call('/projects/'+id+'/download');assert.equal(r.headers.get('content-type'),'application/zip');assert.deepEqual(Buffer.from(await r.arrayBuffer()),archive)});
test('attachment header',async t=>{const {call}=await fixture(t);assert.match((await call('/projects/'+id+'/download')).headers.get('content-disposition'),/attachment/)});
test('missing token',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects','GET',null)).status,401)});
test('invalid token',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects/'+id+'/download','GET','b')).status,401)});
test('unknown project',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects/'+randomUUID())).status,404)});
test('generation',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects','POST','a',{name:'Demo'})).status,201)});
test('invalid input',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects','POST','a',{})).status,400)});
test('unsupported content type',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects','POST')).status,415)});
test('method rejected',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects','DELETE')).status,405)});
test('no cache',async t=>{const {call}=await fixture(t);assert.equal((await call('/projects/'+id+'/download')).headers.get('cache-control'),'no-store')});
test('real HTTP distinguishes transient capacity, registry capacity and disk pressure without leaking prompt or token',async t=>{
 let reason='Registry capacity exceeded',events=[];
 const runtime={async generate(){throw Error(reason)},async get(){},async list(){return []},async download(){}};
 const g=createPersistentGateway({runtime,onGenerationFailure:entry=>events.push(entry)});await new Promise(r=>g.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{g.server.close(r);g.server.closeAllConnections()}));
 const url='http://127.0.0.1:'+g.server.address().port+'/projects',call=()=>fetch(url,{method:'POST',headers:{Authorization:'Bearer PRIVATE_TOKEN','Content-Type':'application/json'},body:JSON.stringify({name:'PRIVATE_NAME',prompt:'PRIVATE_PROMPT'})});
 for(const [code,status,retry] of [['Registry capacity exceeded',429,null],['Attempt history capacity exceeded',429,null],['Generation capacity exceeded',429,'5'],['Rate limit exceeded',429,'60'],['Service capacity exceeded',503,'5'],['Insufficient disk space',507,null],['Generation timeout',504,null]]){
  reason=code;const r=await call();assert.equal(r.status,status);assert.equal(r.headers.get('retry-after'),retry);assert.match(r.headers.get('x-request-id'),/^[a-f0-9-]{36}$/);assert.deepEqual(await r.json(),{error:code});assert.equal(events.at(-1).requestId,r.headers.get('x-request-id'));assert.equal(events.at(-1).reason,code);
 }
 assert.equal(events.length,7);assert.doesNotMatch(JSON.stringify(events),/PRIVATE_/);
});
test('source-bearing endpoints accept bounded embedded font payloads without relaxing generation or explicit limits',async t=>{
 const runtime={async generate(){return {}},async get(){},async list(){return []},async download(){},async proposeVersion(token){if(token!=='owner')throw Error('Unauthorized');return {}},async previewProposalQuality(token){if(token!=='owner')throw Error('Unauthorized');return {}},async listVersions(){return []},async saveVersion(token){if(token!=='owner')throw Error('Unauthorized');return {}}};
 const files={'xsus-typefaces.css':'x'.repeat(80000)},body={files,name:'Test',expectedRevision:0};
 for(const options of [{}, {maxBodyBytes:65536}]){
  const g=createPersistentGateway({runtime,...options});await new Promise(r=>g.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{g.server.close(r);g.server.closeAllConnections()}));const base='http://127.0.0.1:'+g.server.address().port;
  const post=(path,input=body,token='owner')=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','Connection':'close',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(input)});
  for(const path of ['/regenerate','/regenerate/quality','/versions']){
   assert.equal((await post('/projects/'+id+path)).status,options.maxBodyBytes?413:path==='/versions'?201:200);
   assert.equal((await post('/projects/'+id+path,body,null)).status,401);
   assert.equal((await post('/projects/'+id+path,{...body,files:{x:'z'.repeat(270000)}})).status,413);
  }
  assert.equal((await post('/projects')).status,413);
 }
});
