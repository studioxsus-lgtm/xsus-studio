import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
const input={name:'Demo',prompt:'Create a site'};
const generate=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Demo',pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]}]})}});
async function fixture(t,opts={}){const directory=await mkdtemp(join(tmpdir(),'xsus-runtime-'));t.after(()=>rm(directory,{recursive:true,force:true}));const config={directory,generate,verifyIdentity:async token=>token?{id:token}:null,...opts};return {config,r:await createPersistentRuntime(config)}}
test('generation completes',async t=>{const {r}=await fixture(t);const x=await r.generate('a',input);assert.equal(x.job.status,'completed');assert.equal(x.job.artifactId,x.artifact.id)});
test('ZIP retrieval',async t=>{const {r}=await fixture(t);const x=await r.generate('a',input);assert.equal((await r.download('a',x.job.id)).archive.readUInt32LE(0),0x04034b50)});
test('restart retrieval',async t=>{const {r,config}=await fixture(t);const x=await r.generate('a',input);const restarted=await createPersistentRuntime(config);assert.equal((await restarted.download('a',x.job.id)).sha256,x.artifact.sha256)});
test('history persists',async t=>{const {r,config}=await fixture(t);await r.generate('a',input);assert.equal((await (await createPersistentRuntime(config)).list('a')).length,1)});
test('owner isolation',async t=>{const {r}=await fixture(t);const x=await r.generate('a',input);await assert.rejects(r.download('b',x.job.id),/Not found/);assert.deepEqual(await r.list('b'),[])});
test('unauthorized',async t=>{const {r}=await fixture(t);await assert.rejects(r.generate(null,input),/Unauthorized/)});
test('failed generation recorded',async t=>{const {r}=await fixture(t,{generate:async()=>{throw Error('Failure')}});await assert.rejects(r.generate('a',input));assert.equal((await r.list('a'))[0].status,'failed');assert.equal(r.diagnostics().active,0)});
test('non-draft rejected',async t=>{const {r}=await fixture(t,{generate:async()=>({status:'published'})});await assert.rejects(r.generate('a',input),/Draft unavailable/)});
test('invalid input rejected',async t=>{const {r}=await fixture(t);await assert.rejects(r.generate('a',{...input,prompt:''}));assert.equal((await r.list('a')).length,0)});
test('publication blocked',async t=>{const {r}=await fixture(t);assert.equal((await r.generate('a',input)).publicationAuthorized,false)});
test('failed job cannot download',async t=>{const {r}=await fixture(t,{generate:async()=>{throw Error('Failure')}});await assert.rejects(r.generate('a',input));const [j]=await r.list('a');await assert.rejects(r.download('a',j.id),/unavailable/)});
test('capacity bounded',async t=>{let release,entered;const ready=new Promise(r=>entered=r);const {r}=await fixture(t,{maxConcurrent:1,generate:async()=>{entered();await new Promise(r=>release=r);return generate()}});const p=r.generate('a',input);await ready;await assert.rejects(r.generate('a',input),/capacity/);release();await p});

test('generation deadline records failure and retains pending capacity',async t=>{let release,signal;const {r}=await fixture(t,{maxConcurrent:1,generationTimeoutMs:10,generate:(_,options)=>{signal=options.signal;return new Promise(resolve=>release=resolve)}});await assert.rejects(r.generate('a',input),/Generation timeout/);assert.equal(signal.aborted,true);assert.equal((await r.list('a'))[0].status,'failed');assert.equal(r.diagnostics().pending,1);await assert.rejects(r.generate('a',input),/capacity/);release(await generate());await new Promise(resolve=>setImmediate(resolve));assert.equal(r.diagnostics().pending,0);assert.equal((await r.list('a'))[0].artifactId,null)});
test('invalid generation timeout rejected',async t=>{await assert.rejects(fixture(t,{generationTimeoutMs:0}),/Invalid generation timeout/)});

test('proposals bind to exact persisted project revision and restoration preserves both versions',async t=>{
 const {createCoreRegeneration}=await import('../core-regeneration.mjs');
 const {importArchive}=await import('../archive-import.mjs');
 const transport={interpret:async()=>{throw Error('Unexpected core call')},plan:async()=>{throw Error('Unexpected core call')}};
 const {r,config}=await fixture(t,{regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})});
 const created=await r.generate('owner',input),id=created.job.id;
 const files=importArchive((await r.download('owner',id)).archive).files;
 const proposalInput={name:'Demo',language:'en',prompt:'Change colors to green',files,expectedRevision:0,executionAllowed:false};
 const initial=await r.proposeVersion('owner',id,proposalInput);assert.equal(initial.baseRevision,0);
 assert.equal((await r.listVersions('owner',id)).revision,0);
 await r.saveVersion('owner',id,files,0);
 await assert.rejects(r.proposeVersion('owner',id,proposalInput),/Revision conflict/);
 await assert.rejects(r.proposeVersion('other',id,{...proposalInput,expectedRevision:1}),/Not found/);
 await assert.rejects(r.proposeVersion('owner',id,{...proposalInput,expectedRevision:1,files:{...files,'index.html':'tampered'}}),/Revision conflict/);
 const proposal=await r.proposeVersion('owner',id,{...proposalInput,expectedRevision:1});assert.equal(proposal.baseRevision,1);assert.deepEqual(proposal.removedPaths,[]);
 assert.deepEqual((await r.getVersion('owner',id,1)).files,files);
 await r.saveVersion('owner',id,proposal.files,1);
 const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,2)).files,proposal.files);
 await restarted.restoreVersion('owner',id,1,2);
 assert.deepEqual((await restarted.getVersion('owner',id,3)).files,files);
 assert.deepEqual((await restarted.getVersion('owner',id,2)).files,proposal.files);
});

test('assistant named edits keep the owner source intact until accepted, and restore exactly',async t=>{
 const {createCoreRegeneration}=await import('../core-regeneration.mjs');
 const {importArchive}=await import('../archive-import.mjs');
 const transport={interpret:async()=>{throw Error('Unexpected interpretation')},plan:async()=>{throw Error('Unexpected plan')}};
 const {r,config}=await fixture(t,{generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Hotel QA',language:'sq',design:{palette:'coast',visualProfile:'hospitality'},pages:[{path:'index.html',title:'Ballina',sections:[{kind:'hero',title:'Mirë se vini',body:'Përshkrimi.'}]},{path:'rooms.html',title:'Dhomat',sections:[{kind:'hero',title:'Dhomat',body:'Informacion.'}]}]})}}),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})});
 const created=await r.generate('owner',{...input,name:'Hotel QA',language:'sq'}),id=created.job.id;
 const files=importArchive((await r.download('owner',id)).archive).files;
 await r.saveVersion('owner',id,files,0);
 const req={name:'Hotel QA',language:'sq',prompt:'Riemërto faqen "Dhomat" në "Akomodimi"; Shto seksionin "Mbërritja" në faqen "Akomodimi": "Pas orës 15:00"',files,expectedRevision:1,executionAllowed:false};
 await assert.rejects(r.proposeVersion('other',id,req),/Not found/);
 const proposal=await r.proposeVersion('owner',id,req);assert.deepEqual(proposal.operations,[{kind:'rename-page',path:'rooms.html'},{kind:'add-section',path:'rooms.html'}]);assert.match(proposal.files['rooms.html'],/Pas orës 15:00/);
 assert.equal((await r.listVersions('owner',id)).revision,1);assert.deepEqual((await r.getVersion('owner',id,1)).files,files);
 await r.saveVersion('owner',id,proposal.files,1);
 await assert.rejects(r.proposeVersion('owner',id,req),/Revision conflict/);
 const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,2)).files,proposal.files);
 await restarted.restoreVersion('owner',id,1,2);assert.deepEqual((await restarted.getVersion('owner',id,3)).files,files);
});
test('low remaining disk rejects generation before new job, preserves downloadable prior project',async t=>{
 let bytes=100n*1024n*1024n;
 const {r,config}=await fixture(t,{diskFreeBytes:async()=>bytes});const kept=await r.generate('owner',input);bytes=32n*1024n*1024n;
 await assert.rejects(r.generate('owner',input),/Insufficient disk space/);assert.equal((await r.list('owner')).length,1);assert.equal((await r.download('owner',kept.job.id)).sha256,kept.artifact.sha256);assert.equal(r.diagnostics().active,0);
 bytes=100n*1024n*1024n;const r2=await createPersistentRuntime(config);await r2.generate('owner',input);assert.equal((await r2.list('owner')).length,2);
});

test('queued edit shares generation slot and rechecks revision before invoking core',async t=>{
 const {createGenerationScheduler}=await import('../generation-scheduler.mjs');
 const {importArchive}=await import('../archive-import.mjs');
 const scheduler=createGenerationScheduler({maxActive:1,maxQueued:2,waitMs:5000});
 let unblock,entered,block=false,edits=0;const ready=new Promise(r=>entered=r);
 const {r}=await fixture(t,{maxConcurrent:1,generationScheduler:scheduler,generate:async()=>{if(block){entered();await new Promise(r=>unblock=r)}return generate()},regenerate:async()=>{edits++;throw Error('Unexpected stale edit')}});
 const created=await r.generate('owner',input),id=created.job.id,files=importArchive((await r.download('owner',id)).archive).files;
 block=true;const running=r.generate('other',input);await ready;
 const queued=r.proposeVersion('owner',id,{name:'Demo',language:'en',prompt:'Change colors to green',files,expectedRevision:0,executionAllowed:false});
 try{
  for(let i=0;i<100&&!scheduler.snapshot().waiting;i++)await new Promise(r=>setTimeout(r,5));
  assert.equal(scheduler.snapshot().waiting,1);await r.saveVersion('owner',id,files,0);
  unblock();await running;await assert.rejects(queued,/Revision conflict/);assert.equal(edits,0);assert.equal(scheduler.snapshot().active,0);
 }finally{unblock();await Promise.allSettled([running,queued])}
});
test('timeout preserves resource lease until actual generation settles; cancelled queue does not reserve project',async t=>{
 const {createGenerationScheduler}=await import('../generation-scheduler.mjs');
 let lease=0,unblock,started;
 const scheduler=createGenerationScheduler({maxActive:1,maxQueued:2,waitMs:5000,acquireResource:()=>{lease++;return ()=>lease--}});
 const ready=new Promise(r=>started=r);
 const {r}=await fixture(t,{maxConcurrent:1,generationTimeoutMs:30,generationScheduler:scheduler,generate:async()=>{started();await new Promise(r=>unblock=r);return generate()}});
 const running=r.generate('a',input);const timedOut=assert.rejects(running,/Generation timeout/);await ready;
 const abort=new AbortController(),queued=r.generate('b',input,{signal:abort.signal});
 for(let i=0;i<100&&!scheduler.snapshot().waiting;i++)await new Promise(r=>setTimeout(r,5));
 abort.abort();await assert.rejects(queued,/cancelled/);
 await timedOut;assert.equal(lease,1);assert.equal(scheduler.snapshot().active,1);assert.deepEqual(await r.list('b'),[]);
 unblock();for(let i=0;i<100&&lease;i++)await new Promise(r=>setTimeout(r,5));assert.equal(lease,0);assert.equal((await r.list('a'))[0].status,'failed');
});

test('public publication is fail-closed when valid disk envelope belongs to a different tenant than the registry',async t=>{
 const {readFile,writeFile}=await import('node:fs/promises'),{createHash,randomUUID}=await import('node:crypto'),{importArchive}=await import('../archive-import.mjs');
 const {r,config}=await fixture(t,{generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'QA contact',pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]},{path:'contact.html',title:'Contact',sections:[{kind:'hero',title:'Contact'}]}]})}})});
 const a=await r.generate('owner',input),b=await r.generate('other',input),id=a.job.id,files=importArchive((await r.download('owner',id)).archive).files;
 await r.saveVersion('owner',id,files,0);const release=await r.mutatePublication('owner',id,{action:'publish',approved:true,sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
 assert.match(await r.publicPage(id,'index.html'),/Welcome/);
 const path=join(config.directory,'publications',id+'.json'),envelope=JSON.parse(await readFile(path,'utf8'));envelope.data.owner='other';envelope.sha256=createHash('sha256').update(JSON.stringify(envelope.data)).digest('hex');await writeFile(path,JSON.stringify(envelope));
 await assert.rejects(r.publicPage(id,'index.html'),/Not found/);
 await assert.rejects(r.publicSitemap(id),/Not found/);
 await assert.rejects(r.publicSubmit(id,{kind:'contact',release:release.release,requestId:randomUUID(),payload:{name:'Foreign',email:'qa@example.invalid',message:'Foreign submission'}}),/Not found/);
 assert.equal((await r.getOperations('owner',id)).contacts.length,0);assert.equal((await r.getOperations('other',b.job.id)).contacts.length,0);
});

test('V20.4 HTTP storage optimization preserves saved versions, trash, original hashes, and tenant boundaries',async t=>{
 const {readFile,writeFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto'),{createPersistentGateway}=await import('../persistent-gateway.mjs'),{importArchive}=await import('../archive-import.mjs');
 const {r,config}=await fixture(t),owner='a',foreign='b';
 const a=await r.generate(owner,input),b=await r.generate(owner,input),c=await r.generate(foreign,input);
 const saved=await r.download(owner,a.job.id),savedTrash=await r.download(owner,b.job.id),savedOther=await r.download(foreign,c.job.id);
 const files=importArchive(saved.archive).files;
 await r.saveVersion(owner,a.job.id,files,0);
 await r.manageProject(owner,b.job.id,{action:'trash',expectedRevision:b.job.revision,approved:true});
 const records=await r.list(owner),history=await r.listVersions(owner,a.job.id);
 const makeLegacy=async(who,job,source)=>{
  const path=join(config.directory,'artifacts',createHash('sha256').update(who).digest('hex'),job.artifactId+'.json');
  const current=JSON.parse(await readFile(path));current.data=source.archive.toString('base64');delete current.encoding;await writeFile(path,JSON.stringify(current));return path
 };
 await makeLegacy(owner,a.job,saved);await makeLegacy(owner,b.job,savedTrash);
 const foreignPath=await makeLegacy(foreign,c.job,savedOther),foreignBefore=await readFile(foreignPath);
 const g=createPersistentGateway({runtime:r});await new Promise(resolve=>g.server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>{g.server.close(resolve);g.server.closeAllConnections()}));
 const url='http://127.0.0.1:'+g.server.address().port+'/project-storage';
 const call=(token,body)=>fetch(url,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 assert.equal((await call(null)).status,401);assert.equal((await call(owner,{approved:false})).status,400);
 assert.equal((await call(owner,{approved:true,owner:foreign})).status,400);
 const pre=await (await call(owner)).json();assert.equal(pre.limitBytes,60000000);assert.equal(pre.fileCount,2);
 const response=await call(owner,{approved:true});assert.equal(response.status,200);const after=await response.json();
 assert.equal(after.optimized,2);assert.equal(after.failed,0);assert.equal(after.remaining,0);assert.equal(after.usedBytes,pre.usedBytes-after.savedBytes);assert.ok(after.savedBytes>0);
 assert.deepEqual(await r.list(owner),records);assert.deepEqual(await r.listVersions(owner,a.job.id),history);
 assert.deepEqual(await readFile(foreignPath),foreignBefore);
 const restarted=await createPersistentRuntime(config);assert.deepEqual(await restarted.download(owner,a.job.id),saved);
 const trashed=records.find(x=>x.id===b.job.id);await restarted.manageProject(owner,b.job.id,{action:'restore',expectedRevision:trashed.revision,approved:true});
 assert.deepEqual(await restarted.download(owner,b.job.id),savedTrash);
 assert.deepEqual(await restarted.download(foreign,c.job.id),savedOther);
});
