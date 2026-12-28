import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {importArchive} from '../archive-import.mjs';
import {createArtifactStorage} from '../artifacts.mjs';
import {openJobRegistry} from '../job-registry.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const generate=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Recovery QA',language:'en',pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]},{path:'contact.html',title:'Contact',sections:[{kind:'hero',title:'Contact us'}]}]})}});
const input={name:'Recovery QA',prompt:'website with Home and Contact pages',language:'en'};
async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'xsus-crash-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const config={directory,generate,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,maxJobs:4};
 const runtime=await createPersistentRuntime(config),saved=await runtime.generate('owner',input),other=await runtime.generate('other',input);
 const files=importArchive((await runtime.download('owner',saved.job.id)).archive).files;
 await runtime.saveVersion('owner',saved.job.id,files,0);
 return {directory,config,runtime,saved,other,files};
}
test('real process SIGKILL recovers abandoned queue, staged artifact and edit lock; saved projects survive', {timeout:30000}, async t=>{
 const f=await fixture(t),id=f.saved.job.id;
 const release=await f.runtime.mutatePublication('owner',id,{action:'publish',approved:true,sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
 assert.equal(release.published,true);
 const child=fork(fileURLToPath(new URL('./fixtures/crash-recovery-child.mjs',import.meta.url)),[f.directory,id],{stdio:['ignore','ignore','pipe','ipc']});
 let stderr='';child.stderr.on('data',x=>stderr+=x);
 t.after(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')});
 const [message]=await Promise.race([once(child,'message'),once(child,'exit').then(()=>{throw Error('Child exited '+stderr)})]);
 const exited=once(child,'exit');child.kill('SIGKILL');assert.equal((await exited)[1],'SIGKILL');
 const r=await createPersistentRuntime(f.config),stats=r.diagnostics().startupRecovery;
 assert.equal(stats.interrupted,2);assert.equal(stats.generationCleaned,2);assert.equal(stats.registryTemps,1);
 assert.equal(stats.locks,1);assert.equal(stats.temps,1);assert.equal(stats.failures,0);
 for(const abandoned of [message.queued,message.running]){
  assert.equal((await r.get('owner',abandoned)).status,'interrupted');await assert.rejects(r.download('owner',abandoned),/Artifact unavailable/);
  const a=createArtifactStorage({directory:join(f.directory,'artifacts'),verifyIdentity:f.config.verifyIdentity});
  await assert.rejects(a.readForOwner('owner',abandoned),/Not found/);
 }
 assert.equal(r.diagnostics().registry.available,2);
 assert.deepEqual((await r.getVersion('owner',id,1)).files,f.files);
 assert.deepEqual(await r.getPublication('owner',id),release);
 assert.equal((await r.download('other',f.other.job.id)).sha256,f.other.artifact.sha256);
 await assert.rejects(r.getVersion('other',id,1),/Not found/);
 await r.saveVersion('owner',id,f.files,1);
 assert.equal((await r.listVersions('owner',id)).revision,2);
 const fresh=await r.generate('owner',input);assert.equal(fresh.job.status,'completed');
 const again=await createPersistentRuntime(f.config);
 assert.deepEqual(again.diagnostics().startupRecovery,{interrupted:0,registryTemps:0,generationCleaned:0,backupCleaned:0,locks:0,temps:0,failures:0});
 assert.equal((await again.listVersions('owner',id)).revision,2);
 assert.equal((await again.getPublication('owner',fresh.job.id)).published,false);
});
test('corrupt committed history is never replaced by a temporary file or silently unlocked',async t=>{
 const f=await fixture(t),id=f.saved.job.id,path=join(f.directory,'versions',hash('owner'),id+'.json');
 const original=await readFile(path);await writeFile(path+'.lock','');const temp=path+'.'+randomUUID()+'.tmp';await writeFile(temp,original);await writeFile(path,'{"corrupt":true}');
 const r=await createPersistentRuntime(f.config);assert.equal(r.diagnostics().startupRecovery.failures,1);
 assert.equal(await readFile(path,'utf8'),'{"corrupt":true}');await access(path+'.lock');await access(temp);
 await assert.rejects(r.getVersion('owner',id,1));
 assert.equal((await r.download('other',f.other.job.id)).sha256,f.other.artifact.sha256);
});
test('legacy non-staged failed artifact is not guessed or removed; terminal cleanup remains owner-bound',async t=>{
 const f=await fixture(t),registry=await openJobRegistry({directory:join(f.directory,'registry')});
 const job=await registry.create('owner',input);await registry.transition('owner',job.id,0,'running');
 const a=createArtifactStorage({directory:join(f.directory,'artifacts'),verifyIdentity:f.config.verifyIdentity});
 const legacy=await a.save('owner',(await generate()).result.project,{recoveryId:job.id});
 const r=await createPersistentRuntime(f.config);assert.equal((await r.get('owner',job.id)).status,'interrupted');
 assert.equal((await a.readForOwner('owner',job.id)).sha256,legacy.sha256);assert.equal(r.diagnostics().startupRecovery.generationCleaned,0);
});
