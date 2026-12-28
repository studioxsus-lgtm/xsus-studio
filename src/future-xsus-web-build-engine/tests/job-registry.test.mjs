import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {openJobRegistry} from '../job-registry.mjs';
async function fixture(t,opts={}){const directory=await mkdtemp(join(tmpdir(),'xsus-registry-'));t.after(()=>rm(directory,{recursive:true,force:true}));const config={directory,...opts};return {config,r:await openJobRegistry(config)}}
test('create queued job',async t=>{const {r}=await fixture(t);assert.equal((await r.create('a')).status,'queued')});
test('persist queued state',async t=>{const {r,config}=await fixture(t);const j=await r.create('a');assert.equal((await (await openJobRegistry(config)).get('a',j.id)).status,'queued')});
test('running recovery',async t=>{const {r,config}=await fixture(t);const j=await r.create('a');await r.transition('a',j.id,0,'running');const x=await (await openJobRegistry(config)).get('a',j.id);assert.equal(x.status,'interrupted');assert.equal(x.revision,2)});
test('completed artifact persists',async t=>{const {r,config}=await fixture(t);const j=await r.create('a'),id=randomUUID();await r.transition('a',j.id,0,'running');await r.transition('a',j.id,1,'completed',id);assert.equal((await (await openJobRegistry(config)).get('a',j.id)).artifactId,id)});
test('owner isolation',async t=>{const {r}=await fixture(t);const j=await r.create('a');await assert.rejects(r.get('b',j.id));assert.deepEqual(await r.list('b'),[])});
test('revision conflict',async t=>{const {r}=await fixture(t);const j=await r.create('a');await assert.rejects(r.transition('a',j.id,1,'running'),/conflict/)});
test('invalid transition',async t=>{const {r}=await fixture(t);const j=await r.create('a');await assert.rejects(r.transition('a',j.id,0,'completed',randomUUID()))});
test('artifact required',async t=>{const {r}=await fixture(t);const j=await r.create('a');await r.transition('a',j.id,0,'running');await assert.rejects(r.transition('a',j.id,1,'completed'))});
test('capacity',async t=>{const {r}=await fixture(t,{maxJobs:1});await r.create('a');await assert.rejects(r.create('a'),/capacity/)});
test('concurrent writes serialized',async t=>{const {r}=await fixture(t);await Promise.all([r.create('a'),r.create('a'),r.create('a')]);assert.equal((await r.list('a')).length,3)});
test('cancel queued',async t=>{const {r}=await fixture(t);const j=await r.create('a');assert.equal((await r.transition('a',j.id,0,'cancelled')).status,'cancelled')});
test('terminal state immutable',async t=>{const {r}=await fixture(t);const j=await r.create('a');await r.transition('a',j.id,0,'cancelled');await assert.rejects(r.transition('a',j.id,1,'running'))});
test('snapshot isolated',async t=>{const {r}=await fixture(t);const j=await r.create('a');j.status='completed';assert.equal((await r.get('a',j.id)).status,'queued')});
test('failed attempts retain audit metadata without blocking saved projects',async t=>{
 const {r,config}=await fixture(t,{maxJobs:1});const failed=await r.create('a');await r.transition('a',failed.id,0,'running');await r.transition('a',failed.id,1,'failed');
 const saved=await r.create('a');await r.transition('a',saved.id,0,'running');const project=await r.transition('a',saved.id,1,'completed',randomUUID());
 const before=r.diagnostics();assert.equal(before.total,2);assert.equal(before.reserved,1);assert.equal(before.statuses.failed,1);assert.equal(before.available,0);
 await assert.rejects(r.create('a'),/Registry capacity exceeded/);
 const restored=await openJobRegistry({...config,maxJobs:500});assert.deepEqual(await restored.get('a',saved.id),project);assert.equal((await restored.get('a',failed.id)).status,'failed');assert.equal(restored.diagnostics().available,499);
});
test('trashed sites retain reserved capacity and can be restored',async t=>{
 const {r}=await fixture(t,{maxJobs:1});const j=await r.create('a');await r.transition('a',j.id,0,'running');const z=await r.transition('a',j.id,1,'completed',randomUUID());const trash=await r.manage('a',j.id,{action:'trash',expectedRevision:z.revision,approved:true});
 assert.equal(r.diagnostics().reserved,1);await assert.rejects(r.create('a'),/Registry capacity exceeded/);
 const restored=await r.manage('a',j.id,{action:'restore',expectedRevision:trash.revision,approved:true});assert.equal(restored.artifactId,z.artifactId);assert.equal(restored.status,'completed');
});
test('over-limit existing registry opens read-only for capacity rather than losing websites',async t=>{
 const {r,config}=await fixture(t,{maxJobs:2});const a=await r.create('a'),b=await r.create('b');
 const lower=await openJobRegistry({...config,maxJobs:1});assert.equal(lower.diagnostics().available,0);assert.deepEqual(await lower.get('a',a.id),a);assert.deepEqual(await lower.get('b',b.id),b);await assert.rejects(lower.create('a'),/Registry capacity exceeded/);
});

test('indexed reads remain owner-scoped and synchronized across committed and rejected changes',async t=>{
 const {r,config}=await fixture(t,{maxJobs:3});
 const [a,b]=await Promise.all([r.create('a'),r.create('b')]);
 await r.transition('a',a.id,0,'running');
 await r.transition('a',a.id,1,'completed',randomUUID());
 assert.equal(await r.completedOwner(a.id),'a');
 assert.equal(await r.isCompleted(b.id),false);
 await assert.rejects(r.get('b',a.id),/Not found/);
 const stats=r.diagnostics();stats.statuses.completed=99;
 assert.equal(r.diagnostics().statuses.completed,1);
 await assert.rejects(r.manage('a',a.id,{action:'trash',expectedRevision:1,approved:true}),/conflict/);
 assert.equal(await r.completedOwner(a.id),'a');
 await r.manage('a',a.id,{action:'trash',expectedRevision:2,approved:true});
 assert.equal(await r.completedOwner(a.id),null);
 assert.equal(r.diagnostics().statuses.trashed,1);
 await r.manage('a',a.id,{action:'restore',expectedRevision:3,approved:true});
 assert.equal(await r.completedOwner(a.id),'a');
 const restarted=await openJobRegistry(config);
 assert.deepEqual(await restarted.list('a'),await r.list('a'));
 assert.deepEqual(await restarted.list('b'),await r.list('b'));
 assert.deepEqual(restarted.diagnostics(),r.diagnostics());
});
