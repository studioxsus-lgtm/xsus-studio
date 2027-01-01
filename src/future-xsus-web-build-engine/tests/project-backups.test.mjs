import {test} from 'node:test';
import {loopbackCall,closeLoopback} from './fixtures/loopback-http.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {importArchive} from '../archive-import.mjs';
import {verifyProjectBackup,BACKUP_SECTIONS,BACKUP_LIMITS} from '../project-backups.mjs';
const first='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDEoop0ssk8zzTSNJLIxZ3c5ZieSST1NeufFn//2Q==';

const mainHost='future-xsus-web-build-engine.onrender.com',owner='owner',hash=v=>createHash('sha256').update(v).digest('hex');
const pages=['index','contact','menu'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p,body:'Confirmed '+p}]}));
const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Backup QA',pages,language:'en',design:{visualProfile:'restaurant'}})}});
async function fixture(t,extra={}){
 const directory=await mkdtemp(join(tmpdir(),'xsus-backups-'));let now=Date.now();const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:generation,backupAdapters:{clock:()=>now,...extra}};
 const runtime=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;t.after(async()=>{await closeLoopback(server);await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'Backup QA',prompt:'restaurant'}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const path='/projects/'+id+'/backups';
 const call=async(method,suffix='',body,token='owner')=>{const r=await loopbackCall(port,path+suffix,{method,headers:token?{Authorization:'Bearer '+token}:{},body});const binary=(r.headers.get('content-type')??'').startsWith('application/gzip');return {status:r.status,headers:r.headers,body:binary?r.body:JSON.parse(r.body.toString('utf8'))}};
 return {runtime,config,directory,id,files,call,advance:ms=>{now+=ms}}
}
test('real HTTP private backup captures exact source/history and server business records; verified download and restart do not change project',async t=>{
 const f=await fixture(t);assert.equal((await f.call('GET','',undefined,null)).status,401);assert.equal((await f.call('GET','',undefined,'other')).status,404);
 await f.runtime.mutateOperations(owner,f.id,{action:'contact.create',payload:{name:'Fictional QA',email:'qa@example.invalid',message:'Backup record'},expectedRevision:0,sourceRevision:1,requestId:randomUUID()});
 await f.runtime.mutateMedia(owner,f.id,{action:'upload',expectedRevision:0,data:first,alt:'Fictional QA image'});
 const initial=await f.call('GET');assert.equal(initial.body.backups.length,0);assert.equal(initial.body.automatic.enabled,false);
 const created=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1});assert.equal(created.status,200,JSON.stringify(created.body));const entry=created.body.backups[0];assert.equal(entry.sections,9);assert.equal(entry.summary.sourceRevision,1);assert.equal(entry.summary.records,1);assert.equal(entry.summary.mediaItems,1);assert.equal(entry.summary.versions,1);assert.equal(entry.summary.published,false);
 assert.equal((await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1})).status,409);
 const download=await f.call('GET','/'+entry.id+'/download');assert.equal(download.status,200);assert.equal(download.headers.get('cache-control'),'no-store');assert.equal(download.headers.get('content-type'),'application/gzip');assert.equal(hash(download.body),entry.sha256);
 assert.equal((await f.call('GET','/'+entry.id+'/download',undefined,'other')).status,404);
 const packageData=await verifyProjectBackup(download.body,{owner,id:f.id,entry});assert.deepEqual(packageData.manifest.sections.map(x=>x.name),BACKUP_SECTIONS);assert.deepEqual(packageData.sections.history.versions.at(-1).files,f.files);assert.equal(packageData.sections.operations.contacts[0].name,'Fictional QA');assert.equal(packageData.sections.operations.contacts[0].message,'Backup record');assert.equal(packageData.sections.media.items[0].data,first);assert.equal(packageData.sections.media.items[0].alt,'Fictional QA image');assert.equal(packageData.sections.domainBindings.custom.stage,'unbound');assert(!Object.hasOwn(packageData.sections.domainBindings.custom,'token'));assert.equal(packageData.manifest.publicationAuthorized,false);
 const changed={...f.files,'index.html':f.files['index.html'].replace('Confirmed index','Changed text')};await f.runtime.saveVersion(owner,f.id,changed,1);
 await f.runtime.mutateOperations(owner,f.id,{action:'contact.create',payload:{name:'Second fictional QA',email:'qa2@example.invalid',message:'Later record'},expectedRevision:1,sourceRevision:2,requestId:randomUUID()});
 const verified=await f.call('POST','',{action:'verify',backupId:entry.id,sha256:entry.sha256});assert.equal(verified.status,200);assert.equal(verified.body.backups[0].sha256,entry.sha256);
 const restarted=await createPersistentRuntime(f.config),list=await restarted.listBackups(owner,f.id);assert.equal(list.backups[0].sha256,entry.sha256);const archived=await restarted.downloadBackup(owner,f.id,entry.id);assert.equal(hash(archived.archive),entry.sha256);assert.equal((await restarted.getOperations(owner,f.id)).contacts.length,2);assert.equal((await restarted.listVersions(owner,f.id)).revision,2);assert.equal((await restarted.getPublication(owner,f.id)).published,false);
 assert.equal((await f.call('POST','',{action:'delete',expectedRevision:verified.body.revision,backupId:entry.id,sha256:entry.sha256,approved:false})).status,400);
 const deleted=await f.call('POST','',{action:'delete',expectedRevision:verified.body.revision,backupId:entry.id,sha256:entry.sha256,approved:true});assert.equal(deleted.status,200);assert.equal(deleted.body.backups.length,0);assert.equal((await f.call('GET','/'+entry.id+'/download')).status,404);assert.equal((await f.runtime.getOperations(owner,f.id)).contacts.length,2)
});
test('corrupted archive is rejected, stale source cannot be backed up and manual retention never silently deletes',async t=>{
 const f=await fixture(t,{limits:{...BACKUP_LIMITS,manual:1}});assert.equal((await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:0})).status,409);
 const created=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1});assert.equal(created.status,200);const entry=created.body.backups[0];
 const blocked=await f.call('POST','',{action:'create',expectedRevision:created.body.revision,expectedSourceRevision:1});assert.equal(blocked.status,409);assert.equal(blocked.body.error,'Backup limit reached');
 const path=join(f.directory,'backups',hash(owner),f.id,entry.id+'.json.gz'),raw=await readFile(path);raw[raw.length-1]^=1;await writeFile(path,raw);
 assert.equal((await f.call('POST','',{action:'verify',backupId:entry.id,sha256:entry.sha256})).status,409);assert.equal((await f.call('GET','/'+entry.id+'/download')).status,409);assert.equal((await f.call('GET')).body.backups.length,1);assert.equal((await f.runtime.listVersions(owner,f.id)).revision,1)
});
test('opt-in daily maintenance creates and rotates only automatic copies; restart persists schedule, manual copy survives',async t=>{
 const f=await fixture(t);const manual=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1});assert.equal(manual.status,200);const manualId=manual.body.backups[0].id;
 const enabled=await f.call('POST','',{action:'automatic',expectedRevision:manual.body.revision,enabled:true,approved:true});assert.equal(enabled.status,200);assert.equal(enabled.body.automatic.enabled,true);
 assert.deepEqual(await f.runtime.runBackupMaintenance(),{attempted:1,completed:1,failed:0});let index=await f.runtime.listBackups(owner,f.id);assert.equal(index.backups.length,2);const firstAuto=index.backups.find(x=>x.kind==='automatic').id;
 assert.deepEqual(await f.runtime.runBackupMaintenance(),{attempted:0,completed:0,failed:0});
 f.advance(86400001);assert.equal((await f.runtime.runBackupMaintenance()).completed,1);
 f.advance(86400001);const restarted=await createPersistentRuntime(f.config);assert.equal((await restarted.runBackupMaintenance()).completed,1);index=await restarted.listBackups(owner,f.id);assert.equal(index.backups.filter(x=>x.kind==='automatic').length,2);assert(index.backups.some(x=>x.id===manualId));assert(!index.backups.some(x=>x.id===firstAuto));assert(index.automatic.nextDueAt>index.automatic.lastAttempt);
 const disabled=await restarted.mutateBackups(owner,f.id,{action:'automatic',expectedRevision:index.revision,enabled:false,approved:true});assert.equal(disabled.automatic.enabled,false);assert.equal(disabled.backups.length,3);f.advance(86400001);assert.equal((await restarted.runBackupMaintenance()).attempted,0)
});
test('disk and global quotas refuse backup without replacing source or any retained archive',async t=>{
 const f=await fixture(t,{limits:{...BACKUP_LIMITS,maxTotalBytes:1000}});const failed=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1});assert.equal(failed.status,507);assert.equal(failed.body.error,'Backup quota exceeded');assert.equal((await f.call('GET')).body.backups.length,0);assert.equal((await f.runtime.listVersions(owner,f.id)).revision,1);
});
test('private dynamic collection records and audit receipts survive the exact backup package',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-collection-backups-'));t.after(()=>rm(directory,{force:true,recursive:true}));
 const {generateFromPrompt}=await import('../intelligence.mjs'),{transport}=await import('./fixtures/v9-typed-program-fixtures.mjs');
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
 const result=await runtime.generate('owner',{name:'Collection QA',language:'en',prompt:'Create a website. No online payments.\nData collection: Notes\nFields: Title = text; Quantity = integer 1-10\nAccess: private\nRules: maximum 30'}),id=result.job.id,files=importArchive((await runtime.download(owner,id)).archive).files;
 await runtime.saveVersion(owner,id,files,0);const state=await runtime.getCollections(owner,id),collection=state.collections.find(x=>x.schema.title==='Notes');assert(collection);
 const values=Object.fromEntries(collection.schema.fields.map(f=>[f.key,f.type==='integer'?4:'Backup test note']));
 await runtime.mutateCollections(owner,id,{action:'create',collectionId:collection.id,payload:{values},sourceRevision:1,expectedRevision:state.revision,requestId:randomUUID()});
 const snapshot=await runtime.mutateBackups(owner,id,{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=snapshot.backups[0],file=await runtime.downloadBackup(owner,id,entry.id),pkg=await verifyProjectBackup(file.archive,{owner,id,entry});assert.equal(pkg.sections.collections.collections[0].records.length,1);assert.equal(pkg.sections.collections.receipts.length,1);assert.equal(entry.summary.records,1);assert.deepEqual(pkg.sections.collections.collections[0].records[0].values,values);
 const recovered=await runtime.mutateBackups(owner,id,{action:'recover',expectedRevision:snapshot.revision,backupId:entry.id,sha256:entry.sha256,approved:true}),newId=recovered.project.id;
 assert.notEqual(newId,id);const restored=await runtime.getCollections(owner,newId);assert.deepEqual(restored.collections.find(x=>x.id===collection.id).records[0].values,values);
 assert.equal(restored.revision,1);await runtime.mutateCollections(owner,newId,{action:'create',collectionId:collection.id,payload:{values},sourceRevision:1,expectedRevision:restored.revision,requestId:randomUUID()});assert.equal((await runtime.getCollections(owner,newId)).collections.find(x=>x.id===collection.id).records.length,2);assert.equal((await runtime.getCollections(owner,id)).collections.find(x=>x.id===collection.id).records.length,1)
});
test('free-disk reserve protects active project and refuses new backup',async t=>{
 const f=await fixture(t,{diskFreeBytes:async()=>BigInt(BACKUP_LIMITS.minFreeBytes)});const result=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1});assert.equal(result.status,507);assert.equal(result.body.error,'Insufficient disk space');assert.equal((await f.call('GET')).body.backups.length,0);assert.equal((await f.runtime.listVersions(owner,f.id)).revision,1)
});
test('V10.6 recovers exact history, operations and media into an independently owned private project; original data survives',async t=>{
 const f=await fixture(t);await f.runtime.mutateOperations(owner,f.id,{action:'contact.create',payload:{name:'First QA',email:'qa@example.invalid',message:'Recovered contact'},expectedRevision:0,sourceRevision:1,requestId:randomUUID()});
 await f.runtime.mutateMedia(owner,f.id,{action:'upload',expectedRevision:0,data:first,alt:'Recovered media'});
 const backup=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=backup.body.backups[0];
 const changed={...f.files,'index.html':f.files['index.html'].replace('Confirmed index','Changed since backup')};await f.runtime.saveVersion(owner,f.id,changed,1);
 await f.runtime.mutateOperations(owner,f.id,{action:'contact.create',payload:{name:'Later QA',email:'later@example.invalid',message:'Preserve later work'},expectedRevision:1,sourceRevision:2,requestId:randomUUID()});
 const req={action:'recover',expectedRevision:backup.body.revision,backupId:entry.id,sha256:entry.sha256,approved:true};
 assert.equal((await f.call('POST','',{...req,approved:false})).status,400);
 assert.equal((await f.call('POST','',req,'other')).status,404);
 assert.equal((await f.call('POST','',req,null)).status,401);
 assert.equal((await f.call('POST','',{...req,sha256:'0'.repeat(64)})).status,409);
 assert.equal((await f.call('POST','',{...req,expectedRevision:0})).status,409);
 const recovered=await f.call('POST','',req);assert.equal(recovered.status,200,JSON.stringify(recovered.body));assert.equal(recovered.body.publicationAuthorized,false);assert.equal(recovered.body.replayed,false);
 const clone=recovered.body.project.id;assert.notEqual(clone,f.id);assert.equal(recovered.body.project.name,'Backup QA (Recovered)');assert.equal(recovered.body.project.status,'completed');
 assert.deepEqual((await f.runtime.getVersion(owner,clone,1)).files,f.files);
 assert.equal((await f.runtime.getOperations(owner,clone)).contacts.length,1);assert.equal((await f.runtime.getOperations(owner,clone)).contacts[0].message,'Recovered contact');
 assert.equal((await f.runtime.getMedia(owner,clone)).items[0].data,first);assert.equal((await f.runtime.getPublication(owner,clone)).published,false);
 assert.equal((await f.runtime.getDomain(owner,clone)).stage,'unbound');assert.equal((await f.runtime.getAccess(owner,clone)).members.length,0);assert.equal((await f.runtime.getBusinessAccess(owner,clone)).members.length,0);assert.equal((await f.runtime.listBackups(owner,clone)).backups.length,0);
 assert.equal((await f.runtime.getOperations(owner,f.id)).contacts.length,2);assert.deepEqual((await f.runtime.getVersion(owner,f.id,2)).files,changed);
 await assert.rejects(f.runtime.getVersion('other',clone,1),/Not found/);
 const retry=await f.call('POST','',req);assert.equal(retry.body.project.id,clone);assert.equal(retry.body.replayed,true);
 const restarted=await createPersistentRuntime(f.config);assert.deepEqual((await restarted.getVersion(owner,clone,1)).files,f.files);assert.equal((await restarted.getOperations(owner,clone)).contacts.length,1);
 await restarted.mutateOperations(owner,clone,{action:'contact.create',payload:{name:'Independent QA',email:'clone@example.invalid',message:'New copied project'},expectedRevision:1,sourceRevision:1,requestId:randomUUID()});assert.equal((await restarted.getOperations(owner,clone)).contacts.length,2);assert.equal((await restarted.getOperations(owner,f.id)).contacts[1].message,'Preserve later work');
});
test('V10.6 rejects corrupt archives before reserving a recovery project',async t=>{
 const f=await fixture(t),backup=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=backup.body.backups[0],file=join(f.directory,'backups',hash(owner),f.id,entry.id+'.json.gz');
 const raw=await readFile(file);raw[30]^=1;await writeFile(file,raw);
 const result=await f.call('POST','',{action:'recover',expectedRevision:backup.body.revision,backupId:entry.id,sha256:entry.sha256,approved:true});assert.equal(result.status,409);assert.equal((await f.runtime.list(owner)).length,1)
});
test('V10.6 deliberately does not reactivate public releases or staff membership in recovered copy',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-recovery-security-'));let server,r;
 // Stop requests and drain asynchronous traffic writes before deleting the test directory.
 t.after(async()=>{try{if(server?.listening)await closeLoopback(server);if(r)await r.flushTraffic()}finally{await rm(directory,{force:true,recursive:true})}});
 const a=randomUUID(),staff=randomUUID();r=await createPersistentRuntime({directory,verifyIdentity:async token=>[a,staff].includes(token)?{id:token}:null,generate:generation,publicOrigin:'https://future-xsus-web-build-engine.onrender.com'});
 const original=(await r.generate(a,{name:'Recovery Security QA',language:'en',prompt:'restaurant'})).job.id,files=importArchive((await r.download(a,original)).archive).files;await r.saveVersion(a,original,files,0);
 const expiresOn=new Date(Date.now()+86400000*5).toISOString().slice(0,10);
 const access=await r.mutateBusinessAccess(a,original,{action:'grant',accountId:staff,scopes:['messages'],expiresOn,sourceRevision:1,expectedRevision:0,approved:true});assert.equal(access.members.length,1);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},publication=await r.mutatePublication(a,original,{...opts,action:'publish',approved:true});assert.equal(publication.published,true);
 const index=await r.mutateBackups(a,original,{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=index.backups[0];assert.equal(entry.summary.published,true);
 const result=await r.mutateBackups(a,original,{action:'recover',expectedRevision:index.revision,backupId:entry.id,sha256:entry.sha256,approved:true}),id=result.project.id;
 assert.equal((await r.getPublication(a,id)).published,false);assert.equal((await r.getPublication(a,original)).published,true);assert.equal((await r.getBusinessAccess(a,original)).members.length,1);assert.equal((await r.getBusinessAccess(a,id)).members.length,0);await assert.rejects(r.getBusinessPortal(staff,id),/Not found/);
 ({server}=createPersistentGateway({runtime:r,allowedOrigins:['https://xsusstudio.com']}));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const port=server.address().port;assert.equal((await loopbackCall(port,'/sites/'+original+'/index.html')).status,200);assert.equal((await loopbackCall(port,'/sites/'+id+'/index.html')).status,404);
});
test('V10.6 restart after a partial recovery removes only abandoned files and permits a fresh verified copy',async t=>{
 const f=await fixture(t);const index=await f.runtime.mutateBackups(owner,f.id,{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=index.backups[0],verified=await f.runtime.downloadBackup(owner,f.id,entry.id);
 const snapshot=await verifyProjectBackup(verified.archive,{owner,id:f.id,entry});
 const {openJobRegistry}=await import('../job-registry.mjs'),{createArtifactStorage}=await import('../artifacts.mjs'),{createVersionStore}=await import('../version-store.mjs'),{createWebsiteOperations}=await import('../website-operations.mjs');
 const registry=await openJobRegistry({directory:join(f.directory,'registry')}),reserved=await registry.reserveRecovery(owner,{name:'Interrupted recovery',language:'en'},f.id,entry.id),id=reserved.job.id;
 const artifacts=createArtifactStorage({directory:join(f.directory,'artifacts'),verifyIdentity:f.config.verifyIdentity});
 const files=importArchive(Buffer.from(snapshot.sections.original.data,'base64')).files,manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:hash(files[path])}));
 await artifacts.save(owner,{status:'draft',publicationAuthorized:false,files,manifest},{recoveryId:id});
 const versions=createVersionStore({directory:join(f.directory,'versions'),verifyIdentity:f.config.verifyIdentity});await versions.recoverNewProject(owner,id,snapshot.sections.history);
 const operations=createWebsiteOperations({directory:join(f.directory,'operations')});await operations.recoverNewProject(owner,id,snapshot.sections.operations);
 const runtime=await createPersistentRuntime(f.config);
 assert.equal((await runtime.get(owner,id)).status,'interrupted');await assert.rejects(runtime.download(owner,id),/Artifact unavailable/);
 await assert.rejects(artifacts.readForOwner(owner,id),/Not found/);await assert.rejects(versions.currentForOwner(owner,id),/Not found/);
 assert.equal((await operations.snapshotForOwner(owner,id)).revision,0);assert.deepEqual((await runtime.getVersion(owner,f.id,1)).files,f.files);
 const copy=await runtime.mutateBackups(owner,f.id,{action:'recover',expectedRevision:index.revision,backupId:entry.id,sha256:entry.sha256,approved:true});assert.notEqual(copy.project.id,id);assert.deepEqual((await runtime.getVersion(owner,copy.project.id,1)).files,f.files)
});

test('V20.8 HTTP recovery drill restores actual backup bytes and checks a private disposable release without changing the owner project, domains or archive',async t=>{
 const f=await fixture(t);await f.runtime.mutateOperations(owner,f.id,{action:'contact.create',payload:{name:'First QA',email:'qa@example.invalid',message:'Backup record'},expectedRevision:0,sourceRevision:1,requestId:randomUUID()});
 await f.runtime.mutateMedia(owner,f.id,{action:'upload',expectedRevision:0,data:first,alt:'Recovery drill image'});
 const pub=await f.runtime.mutatePublication(owner,f.id,{action:'publish',approved:true,sourceRevision:1,operationsRevision:1,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
 const backup=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=backup.body.backups[0];assert.equal(entry.summary.published,true);
 const edited={...f.files,'index.html':f.files['index.html'].replace('Confirmed index','Later saved draft')};await f.runtime.saveVersion(owner,f.id,edited,1);
 const before=await f.runtime.list(owner),domain=await f.runtime.getDomain(owner,f.id),originalArchive=await f.runtime.downloadBackup(owner,f.id,entry.id);
 const req={action:'verify-recovery',expectedRevision:backup.body.revision,backupId:entry.id,sha256:entry.sha256};
 assert.equal((await f.call('POST','',req,'other')).status,404);assert.equal((await f.call('POST','',req,null)).status,401);
 assert.equal((await f.call('POST','',{...req,expectedRevision:0})).status,409);assert.equal((await f.call('POST','',{...req,sha256:'0'.repeat(64)})).status,409);
 const checked=await f.call('POST','',req);assert.equal(checked.status,200,JSON.stringify(checked.body));
 assert.deepEqual(checked.body,{version:1,projectId:f.id,backupId:entry.id,sha256:entry.sha256,mode:'isolated-recovery',status:'passed',sourceRevision:1,restored:{versions:1,files:entry.summary.files,records:1,mediaItems:1},publication:{status:'passed',pages:3,rendered:3},productionDataChanged:false,externalRequests:false,publicationAuthorized:false});
 assert.deepEqual(await f.runtime.list(owner),before);assert.deepEqual(await f.runtime.getDomain(owner,f.id),domain);assert.equal((await f.runtime.getPublication(owner,f.id)).release,pub.release);assert.deepEqual((await f.runtime.getVersion(owner,f.id,2)).files,edited);
 assert.deepEqual(await f.runtime.downloadBackup(owner,f.id,entry.id),originalArchive);assert.deepEqual((await f.call('GET')).body,backup.body);
 const real=await f.call('POST','',{action:'recover',expectedRevision:backup.body.revision,backupId:entry.id,sha256:entry.sha256,approved:true});assert.equal(real.status,200);assert.notEqual(real.body.project.id,f.id);
 assert.equal((await f.runtime.getPublication(owner,real.body.project.id)).published,false);assert.equal((await f.runtime.getDomain(owner,real.body.project.id)).stage,'unbound');assert.deepEqual((await f.runtime.getVersion(owner,real.body.project.id,1)).files,f.files);
});
test('V20.8 drill fails on damaged archive and leaves current release and backup index unchanged',async t=>{
 const f=await fixture(t),backup=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=backup.body.backups[0];
 const file=join(f.directory,'backups',hash(owner),f.id,entry.id+'.json.gz'),raw=await readFile(file);raw[30]^=1;await writeFile(file,raw);
 const result=await f.call('POST','',{action:'verify-recovery',expectedRevision:backup.body.revision,backupId:entry.id,sha256:entry.sha256});assert.equal(result.status,409);
 assert.deepEqual((await f.call('GET')).body,backup.body);assert.equal((await f.runtime.list(owner)).length,1);assert.deepEqual((await f.runtime.getVersion(owner,f.id,1)).files,f.files);
});
test('V20.8 checksum-valid but unrecoverable history is detected by actual rehearsal; no recovery allocation',async t=>{
 const f=await fixture(t),backup=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=backup.body.backups[0],file=await f.runtime.downloadBackup(owner,f.id,entry.id);
 const pkg=await verifyProjectBackup(file.archive,{owner,id:f.id,entry});
 // This is a disposable fixture, not a way of editing a live backup: make a
 // correctly packaged archive with an invalid internal history journal seal.
 pkg.sections.history.journalSha256='0'.repeat(64);
 const {createProjectBackups}=await import('../project-backups.mjs');
 const store=createProjectBackups({directory:join(f.directory,'backups'),diskFreeBytes:async()=>1000000000n});
 const next=await store.create(owner,f.id,{expectedRevision:backup.body.revision,kind:'manual',sections:pkg.sections,summary:entry.summary});
 const bad=next.backups.find(x=>x.id!==entry.id);
 assert.equal((await f.call('POST','',{action:'verify',backupId:bad.id,sha256:bad.sha256})).status,200); // byte integrity only
 const index=(await f.call('GET')).body;
 const result=await f.call('POST','',{action:'verify-recovery',expectedRevision:index.revision,backupId:bad.id,sha256:bad.sha256});assert.equal(result.status,409);assert.equal(result.body.error,'Backup integrity failure');
 assert.deepEqual((await f.call('GET')).body,index);assert.equal((await f.runtime.list(owner)).length,1);assert.deepEqual((await f.runtime.getVersion(owner,f.id,1)).files,f.files);
});
test('V20.8 multilingual isolated rehearsals preserve active managed hosting, distinct owners, and published release',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v208-multilingual-'));let server,r;
 t.after(async()=>{try{if(server?.listening)await closeLoopback(server);if(r)await r.flushTraffic()}finally{await rm(directory,{force:true,recursive:true})}});
 let probes=0;const {generateFromPrompt}=await import('../intelligence.mjs'),{transport}=await import('./fixtures/v9-typed-program-fixtures.mjs');
 const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),subdomainAdapters:{probe:async()=>{probes++;return {status:'verified'}}}};
 r=await createPersistentRuntime(config);
 ({server}=createPersistentGateway({runtime:r,primaryHost:mainHost,allowedOrigins:['https://xsusstudio.com']}));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;
 const prompts={en:'Create a restaurant website with contact and reservations. No online payments.',sq:'Krijo një website për restorant me kontakt dhe rezervime. Pa pagesa online.',fr:'Crée un site web pour un restaurant avec contact et réservations. Sans paiement en ligne.'};
 for(const [language,prompt] of Object.entries(prompts)){
  const who=language==='fr'?'other':'owner',job=(await r.generate(who,{name:'V20.8 QA '+language,prompt,language})).job,files=importArchive((await r.download(who,job.id)).archive).files;await r.saveVersion(who,job.id,files,0);
  const domain='qa-v208-'+language+'.sites.xsusstudio.com',p='/projects/'+job.id+'/backups';
  const reserved=(await r.mutateDomain(who,job.id,{action:'reserve-subdomain',label:'qa-v208-'+language,expectedRevision:0})).managedSubdomain;
  const bound=(await r.mutateDomain(who,job.id,{action:'activate-subdomain',approved:true,expectedRevision:reserved.revision})).managedSubdomain;assert.equal(bound.stage,'active');
  await r.mutatePublication(who,job.id,{action:'publish',approved:true,sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
  const before=await r.getDomain(who,job.id),list=await r.list(who),count=probes;
  const backup=await r.mutateBackups(who,job.id,{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=backup.backups[0];
  const result=await loopbackCall(port,p,{method:'POST',headers:{Authorization:'Bearer '+who,Host:mainHost},body:{action:'verify-recovery',expectedRevision:backup.revision,backupId:entry.id,sha256:entry.sha256}});assert.equal(result.status,200);
  const receipt=JSON.parse(result.body);assert.equal(receipt.publication.status,'passed');assert.equal(receipt.publication.pages,Object.keys(files).filter(p=>p.endsWith('.html')).length);assert.equal(receipt.publication.rendered,receipt.publication.pages);
  assert.equal(probes,count);assert.deepEqual(await r.list(who),list);assert.deepEqual(await r.getDomain(who,job.id),before);
  const actual=await loopbackCall(port,'/',{headers:{Host:domain}});assert.equal(actual.status,200);assert.equal(actual.headers.get('x-xsus-release'),before.publication.release);
  assert.equal((await loopbackCall(port,p,{method:'POST',headers:{Authorization:'Bearer '+(who==='owner'?'other':'owner'),Host:mainHost},body:{action:'verify-recovery',expectedRevision:backup.revision,backupId:entry.id,sha256:entry.sha256}})).status,404);
 }
});
test('V20.8 recoverable draft with unsupported publication is reported separately, not advertised as publish-ready',async t=>{
 const f=await fixture(t);const files={...f.files,'index.html':f.files['index.html'].replace('</body>','<script src="https://untrusted.example.invalid/unsupported.js"></script></body>')};
 await f.runtime.saveVersion(owner,f.id,files,1);
 const backup=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:2}),entry=backup.body.backups[0];
 const result=await f.call('POST','',{action:'verify-recovery',expectedRevision:backup.body.revision,backupId:entry.id,sha256:entry.sha256});assert.equal(result.status,200,JSON.stringify(result.body));
 assert.equal(result.body.status,'passed');assert.deepEqual(result.body.publication,{status:'blocked',pages:0,rendered:0});assert.equal(result.body.externalRequests,false);
 assert.equal((await f.runtime.getPublication(owner,f.id)).published,false);assert.equal((await f.runtime.list(owner)).length,1);assert.deepEqual((await f.runtime.getVersion(owner,f.id,2)).files,files);
});
test('V20.8 disposable rehearsal cleans staging after success, failed semantic validation and refuses insufficient temporary disk',async t=>{
 const f=await fixture(t),backup=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=backup.body.backups[0],file=await f.runtime.downloadBackup(owner,f.id,entry.id);
 const pkg=await verifyProjectBackup(file.archive,{owner,id:f.id,entry}),tmpRoot=await mkdtemp(join(tmpdir(),'xsus-v208-stage-'));t.after(()=>rm(tmpRoot,{recursive:true,force:true}));
 const {readdir}=await import('node:fs/promises'),{drillBackupRecovery}=await import('../backup-recovery.mjs');
 const args={owner,sourceId:f.id,entry,sections:pkg.sections,tmpRoot,diskFreeBytes:async()=>1000000000n};
 assert.equal((await drillBackupRecovery(args)).status,'passed');assert.deepEqual(await readdir(tmpRoot),[]);
 await assert.rejects(drillBackupRecovery({...args,sections:{...pkg.sections,history:{...pkg.sections.history,journalSha256:'0'.repeat(64)}}}),/Backup integrity failure/);assert.deepEqual(await readdir(tmpRoot),[]);
 await assert.rejects(drillBackupRecovery({...args,diskFreeBytes:async()=>1n}),/Insufficient disk space/);assert.deepEqual(await readdir(tmpRoot),[]);
});
