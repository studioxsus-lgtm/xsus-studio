import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {createApplicationFileStorage} from "../../build-worker/unified-app-file-storage.js";
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),"xsus-storage-"));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const storage=createApplicationFileStorage(root);
 const snapshot={artifactId:randomUUID(),revision:1,fields:[{id:"name",type:"text"}],rows:[["Ada"]]};
 return {root,storage,snapshot};
}
test("initialization and restart preserve snapshot",async t=>{
 const {root,storage,snapshot}=await fixture(t);
 assert.equal(await storage.initialize(snapshot),true);
 assert.equal(await storage.initialize(snapshot),false);
 assert.deepEqual((await createApplicationFileStorage(root).read(snapshot.artifactId,1)).snapshot,snapshot);
});
test("concurrent writers cannot overwrite the same revision",async t=>{
 const {storage,snapshot}=await fixture(t);await storage.initialize(snapshot);
 const results=await Promise.all(Array.from({length:12},(_,i)=>storage.compareAndSwap({artifactId:snapshot.artifactId,expectedRevision:1,previous:snapshot,next:{...snapshot,revision:2,rows:[[String(i)]]},archived:[]})));
 assert.equal(results.filter(Boolean).length,1);
 assert.deepEqual((await storage.read(snapshot.artifactId,1)).snapshot,snapshot);
 assert.equal((await storage.read(snapshot.artifactId,2)).snapshot.revision,2);
});
test("rejects stale snapshot contents",async t=>{
 const {storage,snapshot}=await fixture(t);await storage.initialize(snapshot);
 assert.equal(await storage.compareAndSwap({artifactId:snapshot.artifactId,expectedRevision:1,previous:{...snapshot,rows:[]},next:{...snapshot,revision:2},archived:[]}),false);
});
test("rejects traversal and invalid revision",async t=>{
 const {storage,snapshot}=await fixture(t);
 await assert.rejects(storage.read("../escape",1));
 await assert.rejects(storage.read(snapshot.artifactId,-1));
});
test("missing revision returns null",async t=>{
 const {storage,snapshot}=await fixture(t);assert.equal(await storage.read(snapshot.artifactId,1),null);
});
