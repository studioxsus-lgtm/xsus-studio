import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {ARTIFACT_LIMITS,createArtifactStorage} from '../artifacts.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
const draft=()=>generateUnifiedProject({name:'Demo',pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]}]});
async function fixture(t,opts={}){const directory=await mkdtemp(join(tmpdir(),'xsus-artifact-'));t.after(()=>rm(directory,{recursive:true,force:true}));const config={directory,verifyIdentity:async token=>token?{id:token}:null,...opts};return {store:createArtifactStorage(config),config,directory}}
test('save ZIP',async t=>{const {store}=await fixture(t);const a=await store.save('a',draft());assert.ok(a.bytes>0);assert.equal(a.publicationAuthorized,false)});
test('read ZIP',async t=>{const {store}=await fixture(t);const a=await store.save('a',draft());const r=await store.read('a',a.id);assert.equal(r.archive.readUInt32LE(0),0x04034b50);assert.equal(r.sha256,a.sha256)});
test('restart persistence',async t=>{const {store,config}=await fixture(t);const a=await store.save('a',draft());assert.equal((await createArtifactStorage(config).read('a',a.id)).bytes,a.bytes)});
test('owner isolation',async t=>{const {store}=await fixture(t);const a=await store.save('a',draft());await assert.rejects(store.read('b',a.id),/Not found/);assert.equal(await store.remove('b',a.id),false)});
test('authentication required',async t=>{const {store}=await fixture(t);await assert.rejects(store.save(null,draft()),/Unauthorized/)});
test('traversal rejected',async t=>{const {store}=await fixture(t);await assert.rejects(store.read('a','../secret'))});
test('size limit',async t=>{const {store}=await fixture(t,{maxBytes:1});await assert.rejects(store.save('a',draft()),/too large/)});
test('remove',async t=>{const {store}=await fixture(t);const a=await store.save('a',draft());assert.equal(await store.remove('a',a.id),true);await assert.rejects(store.read('a',a.id),/Not found/)});
test('tampered artifact rejected',async t=>{const {store,directory}=await fixture(t);const a=await store.save('a',draft());const p=join(directory,createHash('sha256').update('a').digest('hex'),a.id+'.json');const r=JSON.parse(await readFile(p,'utf8'));r.sha256='bad';await writeFile(p,JSON.stringify(r));await assert.rejects(store.read('a',a.id),/integrity/)});
test('non-draft rejected',async t=>{const {store}=await fixture(t);await assert.rejects(store.save('a',{...draft(),status:'published'}))});
test('invalid config',()=>assert.throws(()=>createArtifactStorage({directory:''})));

test('physical quota rejects oversized record',async t=>{const {store}=await fixture(t,{maxOwnerBytes:1,maxTotalBytes:1});await assert.rejects(store.save('a',draft()),/Quota exceeded/)});
test('quota survives restart',async t=>{const {store,config}=await fixture(t);const a=await store.save('a',draft());const limit=Math.ceil(a.bytes*4/3)+512;const restarted=createArtifactStorage({...config,maxOwnerBytes:limit,maxTotalBytes:limit});await assert.rejects(restarted.save('a',draft()),/Quota exceeded/);await restarted.remove('a',a.id);assert.ok((await restarted.save('a',draft())).id)});
test('concurrent saves respect quota',async t=>{const {store,config}=await fixture(t);const a=await store.save('a',draft());await store.remove('a',a.id);const limit=Math.ceil(a.bytes*4/3)+512;const bounded=createArtifactStorage({...config,maxOwnerBytes:limit,maxTotalBytes:limit});const results=await Promise.allSettled([bounded.save('a',draft()),bounded.save('b',draft())]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1)});

test('cleanup empty storage',async t=>{const {store}=await fixture(t);assert.deepEqual(await store.cleanupTemporary(),{removed:0,bytes:0})});
test('cleanup preserves completed artifacts and removes only stale temporary files',async t=>{const {store,directory}=await fixture(t);const a=await store.save('a',draft());const p=join(directory,createHash('sha256').update('a').digest('hex'),a.id+'.json.tmp');await writeFile(p,'stale');assert.deepEqual(await store.cleanupTemporary({now:Date.now()+90000000}),{removed:1,bytes:5});assert.equal((await store.read('a',a.id)).sha256,a.sha256)});
test('fresh temporary file preserved',async t=>{const {store,directory}=await fixture(t);const a=await store.save('a',draft());const p=join(directory,createHash('sha256').update('a').digest('hex'),a.id+'.json.tmp');await writeFile(p,'fresh');assert.equal((await store.cleanupTemporary()).removed,0);assert.equal(await readFile(p,'utf8'),'fresh')});
test('unsafe cleanup interval rejected',async t=>{const {store}=await fixture(t);await assert.rejects(store.cleanupTemporary({olderThanMs:0}))});

test('tenant seal rejects valid archive copied across tenants, legacy archive remains readable',async t=>{
 const {mkdir}=await import('node:fs/promises'),{store,directory}=await fixture(t),hash=s=>createHash('sha256').update(s).digest('hex');
 const a=await store.save('a',draft()),src=join(directory,hash('a'),a.id+'.json'),raw=await readFile(src,'utf8');
 await mkdir(join(directory,hash('b')),{recursive:true});await writeFile(join(directory,hash('b'),a.id+'.json'),raw);
 await assert.rejects(store.read('b',a.id),/integrity/);
 const legacy=JSON.parse(raw);delete legacy.tenantSeal;await writeFile(src,JSON.stringify(legacy));
 assert.equal((await store.read('a',a.id)).sha256,a.sha256);
});

test('quota scans count all physical files over multiple batches, including temporary files',async t=>{
 const {mkdir}=await import('node:fs/promises');
 const {store,config,directory}=await fixture(t);
 const saved=await store.save('a',draft());
 const owner=createHash('sha256').update('b').digest('hex'),dir=join(directory,owner);
 await mkdir(dir);
 for(let i=0;i<35;i++)await writeFile(join(dir,'leftover-'+i+'.tmp'),Buffer.alloc(1000));
 const limit=Math.ceil(saved.bytes*4/3)+35000;
 const quota=createArtifactStorage({...config,maxTotalBytes:limit,maxOwnerBytes:limit});
 await assert.rejects(quota.save('a',draft()),/Quota exceeded/);
 await rm(dir,{recursive:true});
 await store.remove('a',saved.id);
 assert.ok((await quota.save('a',draft())).id);
});

test('V18.3 owner quota increases without changing per-artifact or global caps',async t=>{
 assert.deepEqual(ARTIFACT_LIMITS,{maxBytes:20000000,maxTotalBytes:100000000,maxOwnerBytes:60000000});
 const {mkdir,truncate}=await import('node:fs/promises');
 const {store,directory}=await fixture(t);
 const ownerA=join(directory,createHash('sha256').update('a').digest('hex'));
 const ownerB=join(directory,createHash('sha256').update('b').digest('hex'));
 await mkdir(ownerA);await mkdir(ownerB);
 // Sparse disposable quota markers emulate existing physical file lengths.
 // The legitimate archive still goes through the normal build and integrity checks.
 const aMarker=join(ownerA,'legacy.json');await writeFile(aMarker,'');await truncate(aMarker,50000000);
 const a=await store.save('a',draft());assert.equal((await store.read('a',a.id)).sha256,a.sha256);
 await truncate(aMarker,60000000);await assert.rejects(store.save('a',draft()),/Quota exceeded/);
 const bMarker=join(ownerB,'legacy.json');await writeFile(bMarker,'');await truncate(aMarker,50000000);await truncate(bMarker,39000000);
 const other=await store.save('b',draft());assert.equal((await store.read('b',other.id)).sha256,other.sha256);
 await truncate(aMarker,58000000);await truncate(bMarker,42500000);await assert.rejects(store.save('b',draft()),/Quota exceeded/);
 await assert.rejects(store.read('b',a.id),/Not found/);
});
