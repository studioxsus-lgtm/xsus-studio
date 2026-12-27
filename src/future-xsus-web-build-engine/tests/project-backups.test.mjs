import {test} from 'node:test';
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
 const runtime=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'Backup QA',prompt:'restaurant'}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const path='/projects/'+id+'/backups';
 const call=async(method,suffix='',body,token='owner')=>{const r=await fetch(origin+path+suffix,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const binary=(r.headers.get('content-type')??'').startsWith('application/gzip');return {status:r.status,headers:r.headers,body:binary?Buffer.from(await r.arrayBuffer()):await r.json()}};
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
 const snapshot=await runtime.mutateBackups(owner,id,{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=snapshot.backups[0],file=await runtime.downloadBackup(owner,id,entry.id),pkg=await verifyProjectBackup(file.archive,{owner,id,entry});assert.equal(pkg.sections.collections.collections[0].records.length,1);assert.equal(pkg.sections.collections.receipts.length,1);assert.equal(entry.summary.records,1);assert.deepEqual(pkg.sections.collections.collections[0].records[0].values,values)
});
test('free-disk reserve protects active project and refuses new backup',async t=>{
 const f=await fixture(t,{diskFreeBytes:async()=>BigInt(BACKUP_LIMITS.minFreeBytes)});const result=await f.call('POST','',{action:'create',expectedRevision:0,expectedSourceRevision:1});assert.equal(result.status,507);assert.equal(result.body.error,'Insufficient disk space');assert.equal((await f.call('GET')).body.backups.length,0);assert.equal((await f.runtime.listVersions(owner,f.id)).revision,1)
});
