import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createVersionStore} from '../version-store.mjs';
async function setup(t,options={}){const directory=await mkdtemp(join(tmpdir(),'xsus-version-'));t.after(()=>rm(directory,{recursive:true,force:true}));const config={directory,verifyIdentity:async token=>token?{id:token}:null,...options};return {directory,store:createVersionStore(config),config}}
const files={'index.html':'home'};
test('save and reopen',async t=>{const {store,config}=await setup(t);await store.save('a','p',files,0);assert.deepEqual((await createVersionStore(config).get('a','p',1)).files,files)});
test('owner isolation',async t=>{const {store}=await setup(t);await store.save('a','p',files,0);assert.equal((await store.list('b','p')).revision,0);await assert.rejects(store.get('b','p',1))});
test('restore creates revision',async t=>{const {store}=await setup(t);await store.save('a','p',files,0);await store.save('a','p',{'index.html':'new'},1);assert.equal((await store.restore('a','p',1,2)).revision,3);assert.deepEqual((await store.get('a','p',3)).files,files)});
test('stale revision',async t=>{const {store}=await setup(t);await store.save('a','p',files,0);await assert.rejects(store.save('a','p',files,0),/Revision conflict/)});
test('bounded retention',async t=>{const {store}=await setup(t,{maxVersions:1});await store.save('a','p',files,0);await store.save('a','p',files,1);assert.equal((await store.list('a','p')).versions.length,1);await assert.rejects(store.get('a','p',1))});
test('unauthorized',async t=>{const {store}=await setup(t);await assert.rejects(store.list(null,'p'),/Unauthorized/)});
test('unsafe project id',async t=>{const {store}=await setup(t);await assert.rejects(store.save('a','../p',files,0))});
test('tampered source detected',async t=>{const {store,directory}=await setup(t);await store.save('a','p',files,0);const [owner]=await readdir(directory);const path=join(directory,owner,'p.json');const d=JSON.parse(await readFile(path,'utf8'));d.versions[0].files['index.html']='tampered';await writeFile(path,JSON.stringify(d));await assert.rejects(store.get('a','p',1),/Integrity failure/)});
test('concurrent writes cannot both succeed',async t=>{const {store}=await setup(t);const results=await Promise.allSettled([store.save('a','p',files,0),store.save('a','p',files,0)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1)});
test('publication remains disabled',async t=>{const {store}=await setup(t);assert.equal((await store.save('a','p',files,0)).publicationAuthorized,false)});

test('tenant seal rejects a valid history copied to another owner or project; legacy data survives and is sealed on next write',async t=>{
 const {createHash}=await import('node:crypto'),{mkdir}=await import('node:fs/promises');
 const {store,directory}=await setup(t),hash=s=>createHash('sha256').update(s).digest('hex');
 await store.save('a','p',files,0);
 const src=join(directory,hash('a'),'p.json'),raw=await readFile(src,'utf8');
 await mkdir(join(directory,hash('b')),{recursive:true});
 await writeFile(join(directory,hash('b'),'p.json'),raw);
 await writeFile(join(directory,hash('a'),'q.json'),raw);
 await assert.rejects(store.get('b','p',1),/Integrity failure/);
 await assert.rejects(store.get('a','q',1),/Integrity failure/);
 const legacy=JSON.parse(raw);delete legacy.tenantSeal;await writeFile(src,JSON.stringify(legacy));
 assert.deepEqual((await store.get('a','p',1)).files,files);
 await store.save('a','p',files,1);
 assert.match(JSON.parse(await readFile(src,'utf8')).tenantSeal,/^[a-f0-9]{64}$/);
 assert.equal((await store.list('a','p')).revision,2);
});

test('warm history cache never trusts stale bytes, callers or authorization',async t=>{
 let allowed=true;
 const {store,directory,config}=await setup(t,{verifyIdentity:async token=>allowed&&token?{id:token}:null});
 await store.save('a','p',files,0);
 const warm=await store.get('a','p',1);
 warm.files['index.html']='evil';
 assert.deepEqual((await store.get('a','p',1)).files,files);
 allowed=false;await assert.rejects(store.get('a','p',1),/Unauthorized/);allowed=true;
 const [owner]=await readdir(directory);const path=join(directory,owner,'p.json');
 const bytes=await readFile(path,'utf8');
 await writeFile(path,bytes.replace('"home"','"evil"'));
 assert.equal((await readFile(path)).length,Buffer.byteLength(bytes));
 await assert.rejects(store.get('a','p',1),/Integrity failure/);
 await writeFile(path,bytes);assert.deepEqual((await store.get('a','p',1)).files,files);
 const writer=createVersionStore(config);
 await writer.save('a','p',{'index.html':'new'},1);
 assert.equal((await store.list('a','p')).revision,2);
 assert.equal((await store.currentForOwner('a','p')).files['index.html'],'new');
 await writer.discardRecovery('a','p');
 assert.deepEqual(await store.list('a','p'),{revision:0,versions:[]});
});

test('small and disabled cache preserve identical history and recovery contracts',async t=>{
 const {store,config}=await setup(t,{maxCacheBytes:512});
 const uncached=createVersionStore({...config,maxCacheBytes:0});
 for(let i=0;i<10;i++){
  const id='p'+i;await store.save('a',id,{'index.html':'page '+i},0);
  assert.deepEqual(await store.get('a',id,1),await uncached.get('a',id,1));
 }
 assert.deepEqual(await store.snapshotForOwner('a','p0'),await uncached.snapshotForOwner('a','p0'));
});
